import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AuditLogModel } from '../../src/models/AuditLog';
import { CityModel } from '../../src/models/City';
import { UserModel } from '../../src/models/User';
import { VenueModel } from '../../src/models/Venue';
import { VenueCategoryModel } from '../../src/models/VenueCategory';
import { VenuePartnerModel } from '../../src/models/VenuePartner';
import { clearTestDb, getTestAgent, setupTestDb, teardownTestDb } from '../helpers/testApp';

describe('Integration: Admin Workflows & Immutable Audit Trail', () => {
  const api = getTestAgent();

  beforeAll(async () => {
    await setupTestDb();
  });

  afterAll(async () => {
    await teardownTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  it('enforces admin moderation, city/category management, and immutable audit logs', async () => {
    const passwordHash = await bcrypt.hash('Password123', 10);
    const [adminUser, partnerUser] = await UserModel.insertMany([
      { name: 'Admin', email: 'admin@test.com', passwordHash, role: 'admin' },
      { name: 'Partner', email: 'partner@test.com', passwordHash, role: 'partner' }
    ]);

    const loginRes = await api.post('/api/auth/login').send({
      email: 'admin@test.com',
      password: 'Password123'
    });
    const adminToken = loginRes.body.data.accessToken as string;

    // Create City & Category as Admin
    const cityRes = await api
      .post('/api/admin/cities')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Pune',
        state: 'Maharashtra',
        country: 'India',
        centerLocation: { type: 'Point', coordinates: [73.8567, 18.5204] }
      });
    expect(cityRes.status).toBe(201);

    const catRes = await api
      .post('/api/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Heritage Villa', description: 'Restored heritage properties' });
    expect(catRes.status).toBe(201);

    const partner = await VenuePartnerModel.create({
      userId: partnerUser._id,
      businessName: 'Deccan Venues',
      contactName: 'Partner',
      contactEmail: 'partner@test.com',
      contactPhone: '+919876500000',
      address: { line1: '5 Koregaon Park', cityId: cityRes.body.data._id, city: 'Pune', state: 'Maharashtra', country: 'India' },
      location: { type: 'Point', coordinates: [73.89, 18.53] },
      verificationStatus: 'Pending'
    });

    const venue = await VenueModel.create({
      partnerId: partner._id,
      name: 'Koregaon Heritage House',
      slug: 'koregaon-heritage-house',
      description: 'Restored 1930s bungalow with manicured courtyard gardens.',
      venueType: catRes.body.data._id,
      venueTypeSlug: catRes.body.data.slug,
      eventTypes: ['Wedding'],
      address: { line1: '5 Koregaon Park', cityId: cityRes.body.data._id, cityName: 'Pune', state: 'Maharashtra', country: 'India' },
      location: { type: 'Point', coordinates: [73.89, 18.53] },
      capacity: { minGuests: 40, maxGuests: 200 },
      pricingGuidance: { currency: 'INR', startingPrice: 90000, pricingModel: 'per_slot' },
      approvalStatus: 'PendingReview',
      isPublished: false
    });

    // Public discovery should return 0 venues before approval
    const beforeApprove = await api.get('/api/venues');
    expect(beforeApprove.body.data).toHaveLength(0);

    // Approve partner & venue
    await api
      .patch(`/api/admin/partners/${partner._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'approve' });

    const approveVenueRes = await api
      .patch(`/api/admin/venues/${venue._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'approve', isPublished: true });
    expect(approveVenueRes.status).toBe(200);

    // Now visible publicly
    const afterApprove = await api.get('/api/venues');
    expect(afterApprove.body.data).toHaveLength(1);

    // Pause partner -> venue immediately disappears from public discovery
    await api
      .patch(`/api/admin/partners/${partner._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'pause', reason: 'Compliance review' });

    const afterPause = await api.get('/api/venues');
    expect(afterPause.body.data).toHaveLength(0);

    // Verify audit logs recorded
    const logsRes = await api
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.data.length).toBeGreaterThanOrEqual(5);
    expect(adminUser._id).toBeTruthy();

    // Verify AuditLog immutability
    await expect(
      AuditLogModel.updateMany({}, { $set: { action: 'TAMPERED' } })
    ).rejects.toThrow(/immutable/i);
  });
});
