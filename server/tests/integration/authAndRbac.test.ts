import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CityModel } from '../../src/models/City';
import { UserModel } from '../../src/models/User';
import { VenueCategoryModel } from '../../src/models/VenueCategory';
import { clearTestDb, getTestAgent, setupTestDb, teardownTestDb } from '../helpers/testApp';

describe('Integration: Auth, RBAC & Resource Ownership', () => {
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

  it('registers customer/partner, blocks public admin registration, and enforces role guards', async () => {
    // Reject admin role in public register
    const adminAttempt = await api.post('/api/auth/register').send({
      name: 'Fake Admin',
      email: 'fakeadmin@test.com',
      password: 'Password123',
      role: 'admin'
    });
    expect(adminAttempt.status).toBe(422);

    // Register customer
    const custRes = await api.post('/api/auth/register').send({
      name: 'Priya Nair',
      email: 'priya@test.com',
      phone: '+919876543210',
      password: 'Password123',
      role: 'customer'
    });
    expect(custRes.status).toBe(201);
    const customerToken = custRes.body.data.accessToken;

    // Customer cannot access partner or admin endpoints
    const partnerAccess = await api
      .get('/api/partner/venues')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(partnerAccess.status).toBe(403);

    const adminAccess = await api
      .get('/api/admin/venues')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(adminAccess.status).toBe(403);

    // Register partner
    const partnerRes = await api.post('/api/auth/register').send({
      name: 'Arjun Partner',
      email: 'arjun@test.com',
      password: 'Password123',
      role: 'partner'
    });
    expect(partnerRes.status).toBe(201);
    const partnerToken = partnerRes.body.data.accessToken;

    // Partner cannot access admin endpoints
    const partnerToAdmin = await api
      .get('/api/admin/partners')
      .set('Authorization', `Bearer ${partnerToken}`);
    expect(partnerToAdmin.status).toBe(403);

    // Partner cannot manage venues before onboarding
    const preOnboard = await api
      .get('/api/partner/venues')
      .set('Authorization', `Bearer ${partnerToken}`);
    expect(preOnboard.status).toBe(403);
    expect(preOnboard.body.error.code).toBe('PARTNER_ONBOARDING_REQUIRED');
  });

  it('prevents Partner B from accessing or modifying Partner A venues and blocks invalid uploads', async () => {
    const passwordHash = await bcrypt.hash('Password123', 10);
    const admin = await UserModel.create({
      name: 'Admin',
      email: 'admin@test.com',
      passwordHash,
      role: 'admin'
    });

    const city = await CityModel.create({
      name: 'Bengaluru',
      slug: 'bengaluru',
      state: 'Karnataka',
      country: 'India',
      centerLocation: { type: 'Point', coordinates: [77.5946, 12.9716] }
    });
    const cat = await VenueCategoryModel.create({
      name: 'Banquet Hall',
      slug: 'banquet-hall'
    });

    // Register & onboard Partner A and Partner B
    const pARes = await api.post('/api/auth/register').send({
      name: 'Partner A',
      email: 'pa@test.com',
      password: 'Password123',
      role: 'partner'
    });
    const pAToken = pARes.body.data.accessToken;

    const pBRes = await api.post('/api/auth/register').send({
      name: 'Partner B',
      email: 'pb@test.com',
      password: 'Password123',
      role: 'partner'
    });
    const pBToken = pBRes.body.data.accessToken;

    const onboardA = await api
      .post('/api/partner/onboarding')
      .set('Authorization', `Bearer ${pAToken}`)
      .send({
        businessName: 'Alpha Venues',
        contactName: 'Partner A',
        contactEmail: 'pa@test.com',
        contactPhone: '+919900112233',
        address: { line1: '1 MG Road', cityId: city._id.toString(), state: 'Karnataka', country: 'India' },
        location: { type: 'Point', coordinates: [77.6, 12.97] }
      });
    expect(onboardA.status).toBe(201);

    await api
      .post('/api/partner/onboarding')
      .set('Authorization', `Bearer ${pBToken}`)
      .send({
        businessName: 'Beta Venues',
        contactName: 'Partner B',
        contactEmail: 'pb@test.com',
        contactPhone: '+919900112244',
        address: { line1: '2 Church St', cityId: city._id.toString(), state: 'Karnataka', country: 'India' },
        location: { type: 'Point', coordinates: [77.61, 12.98] }
      });

    // Login admin and approve Partner A
    const adminLogin = await api.post('/api/auth/login').send({
      email: 'admin@test.com',
      password: 'Password123'
    });
    const adminToken = adminLogin.body.data.accessToken;
    expect(admin._id).toBeTruthy();

    await api
      .patch(`/api/admin/partners/${onboardA.body.data._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'approve' });

    // Partner A creates a venue
    const createVenue = await api
      .post('/api/partner/venues')
      .set('Authorization', `Bearer ${pAToken}`)
      .send({
        name: 'Alpha Grand Hall',
        description: 'Architectural banquet hall in central Bengaluru for grand events.',
        venueType: cat._id.toString(),
        eventTypes: ['Wedding', 'Corporate Offsite'],
        address: { line1: '10 Lavelle Rd', cityId: city._id.toString(), state: 'Karnataka', country: 'India' },
        location: { type: 'Point', coordinates: [77.595, 12.971] },
        capacity: { minGuests: 50, maxGuests: 300 },
        pricingGuidance: { currency: 'INR', startingPrice: 80000, pricingModel: 'per_slot' },
        facilities: ['parking', 'ac'],
        submitForReview: true
      });
    expect(createVenue.status).toBe(201);
    const venueId = createVenue.body.data.id;

    // Partner B attempts to modify Partner A's venue -> 403
    const crossEdit = await api
      .patch(`/api/partner/venues/${venueId}`)
      .set('Authorization', `Bearer ${pBToken}`)
      .send({ name: 'Hijacked Name' });
    expect(crossEdit.status).toBe(403);

    // Partner A uploads invalid spoofed image -> rejected
    const fakeImg = Buffer.from('not-a-real-image-file');
    const badUpload = await api
      .post(`/api/partner/venues/${venueId}/photos`)
      .set('Authorization', `Bearer ${pAToken}`)
      .attach('photos', fakeImg, { filename: 'evil.jpg', contentType: 'image/jpeg' });
    expect(badUpload.status).toBe(400);

    // Partner A uploads valid minimal PNG -> 201
    const validPng = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52
    ]);
    const goodUpload = await api
      .post(`/api/partner/venues/${venueId}/photos`)
      .set('Authorization', `Bearer ${pAToken}`)
      .attach('photos', validPng, { filename: 'hall.png', contentType: 'image/png' });
    expect(goodUpload.status).toBe(201);
    expect(goodUpload.body.data).toHaveLength(1);
  });
});
