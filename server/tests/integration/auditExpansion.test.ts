import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SLOTS } from '../../src/constants/enums';
import { CityModel } from '../../src/models/City';
import { UserModel } from '../../src/models/User';
import { VenueModel } from '../../src/models/Venue';
import { VenueBookingRequestModel } from '../../src/models/VenueBookingRequest';
import { VenueCategoryModel } from '../../src/models/VenueCategory';
import { VenuePartnerModel } from '../../src/models/VenuePartner';
import { VenueSpaceModel } from '../../src/models/VenueSpace';
import { clearTestDb, getTestAgent, setupTestDb, teardownTestDb } from '../helpers/testApp';

function futureDate(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

describe('Integration: Extended QA Audit Scenarios', () => {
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

  it('enforces same-customer duplicate pending race guard, space editing, venue delete protection, and eventDate discovery exclusion', async () => {
    const passwordHash = await bcrypt.hash('Password123', 10);
    const [, custUser, partnerUser] = await UserModel.insertMany([
      { name: 'Admin', email: 'admin@qa.test', passwordHash, role: 'admin' },
      { name: 'Customer', email: 'cust@qa.test', passwordHash, role: 'customer' },
      { name: 'Partner', email: 'partner@qa.test', passwordHash, role: 'partner' }
    ]);

    const city = await CityModel.create({
      name: 'Mumbai',
      slug: 'mumbai',
      state: 'Maharashtra',
      country: 'India',
      centerLocation: { type: 'Point', coordinates: [72.8777, 19.076] }
    });
    const cat = await VenueCategoryModel.create({
      name: 'Rooftop Terrace',
      slug: 'rooftop-terrace'
    });

    const partner = await VenuePartnerModel.create({
      userId: partnerUser._id,
      businessName: 'Skyline Events',
      contactName: 'Partner',
      contactEmail: 'partner@qa.test',
      contactPhone: '+919800112233',
      address: { line1: '10 Marine Drive', cityId: city._id, city: 'Mumbai', state: 'Maharashtra', country: 'India' },
      location: { type: 'Point', coordinates: [72.823, 18.943] },
      verificationStatus: 'Approved'
    });

    const venue = await VenueModel.create({
      partnerId: partner._id,
      name: 'Marine Drive Deck',
      slug: 'marine-drive-deck',
      description: 'Open-air seafront rooftop terrace in South Mumbai for evening events.',
      venueType: cat._id,
      venueTypeSlug: cat.slug,
      eventTypes: ['Product Launch', 'Corporate Offsite'],
      address: { line1: '10 Marine Drive', cityId: city._id, cityName: 'Mumbai', state: 'Maharashtra', country: 'India' },
      location: { type: 'Point', coordinates: [72.823, 18.943] },
      capacity: { minGuests: 20, maxGuests: 150 },
      pricingGuidance: { currency: 'INR', startingPrice: 70000, pricingModel: 'per_slot' },
      facilities: ['wifi', 'outdoor_lawn'],
      approvalStatus: 'Approved',
      isPublished: true
    });

    const space = await VenueSpaceModel.create({
      venueId: venue._id,
      partnerId: partner._id,
      name: 'Terrace Floor',
      spaceType: 'Outdoor',
      capacity: { minGuests: 20, maxGuests: 150 },
      pricing: { basePrice: 70000, currency: 'INR', pricingModel: 'per_slot' },
      facilities: ['wifi'],
      defaultSlots: DEFAULT_SLOTS.map((s) => ({ ...s }))
    });

    const custToken = (
      await api.post('/api/auth/login').send({ email: 'cust@qa.test', password: 'Password123' })
    ).body.data.accessToken as string;
    const partnerToken = (
      await api.post('/api/auth/login').send({ email: 'partner@qa.test', password: 'Password123' })
    ).body.data.accessToken as string;
    const adminToken = (
      await api.post('/api/auth/login').send({ email: 'admin@qa.test', password: 'Password123' })
    ).body.data.accessToken as string;

    const targetDate = futureDate(12);

    // 1. Concurrent same-customer double-click submit -> 201 and 409
    const bookingPayload = {
      venueId: venue._id.toString(),
      spaceId: space._id.toString(),
      eventDate: targetDate,
      slotCode: 'FULL_DAY',
      eventType: 'Product Launch',
      estimatedGuestCount: 80,
      customerContact: { name: custUser.name, email: custUser.email, phone: '+919811112222' }
    };

    const [sub1, sub2] = await Promise.all([
      api
        .post('/api/venue-booking-requests')
        .set('Authorization', `Bearer ${custToken}`)
        .send(bookingPayload),
      api
        .post('/api/venue-booking-requests')
        .set('Authorization', `Bearer ${custToken}`)
        .send(bookingPayload)
    ]);
    expect([sub1.status, sub2.status].sort((a, b) => a - b)).toEqual([201, 409]);
    const createdReqId = (sub1.status === 201 ? sub1 : sub2).body.data.id as string;

    // 2. Partner marks follow-up flag with note
    const followUpRes = await api
      .patch(`/api/partner/venue-booking-requests/${createdReqId}`)
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({ action: 'follow_up', followUpRequired: true, followUpNote: 'Call client at 17:00' });
    expect(followUpRes.status).toBe(200);
    expect(followUpRes.body.data.followUpRequired).toBe(true);

    // 3. Partner edits space details
    const editSpaceRes = await api
      .patch(`/api/partner/venues/${venue._id}/spaces/${space._id}`)
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({ name: 'Terrace Panorama Floor', capacity: { minGuests: 25, maxGuests: 160 } });
    expect(editSpaceRes.status).toBe(200);
    expect(editSpaceRes.body.data.name).toBe('Terrace Panorama Floor');

    // 4. Partner accepts FULL_DAY booking -> venue should be excluded when filtering discovery by eventDate = targetDate
    const acceptRes = await api
      .patch(`/api/partner/venue-booking-requests/${createdReqId}`)
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({ action: 'accept', partnerResponseNote: 'Confirmed full day.' });
    expect(acceptRes.status).toBe(200);

    const availFilterRes = await api.get('/api/venues').query({ eventDate: targetDate });
    expect(availFilterRes.status).toBe(200);
    expect(availFilterRes.body.data).toHaveLength(0);

    // 5. Partner cannot delete venue while upcoming Accepted booking exists -> 409
    const blockedDelete = await api
      .delete(`/api/partner/venues/${venue._id}`)
      .set('Authorization', `Bearer ${partnerToken}`);
    expect(blockedDelete.status).toBe(409);
    expect(blockedDelete.body.error.code).toBe('VENUE_HAS_ACTIVE_BOOKINGS');

    // 6. Admin filters bookings by venueId + status and updates settings
    const adminBookingFilter = await api
      .get('/api/admin/venue-booking-requests')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ venueId: venue._id.toString(), status: 'Accepted' });
    expect(adminBookingFilter.status).toBe(200);
    expect(adminBookingFilter.body.data).toHaveLength(1);

    const settingsRes = await api
      .patch('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ supportEmail: 'help@alifeo.example', maxAdvanceDays: 365 });
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.data.maxAdvanceDays).toBe(365);

    // 7. Partner cancels Accepted booking -> frees slot -> venue reappears in discovery & can be deleted
    const partnerCancel = await api
      .patch(`/api/partner/venue-booking-requests/${createdReqId}`)
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({ action: 'cancel', reason: 'Weather maintenance' });
    expect(partnerCancel.status).toBe(200);

    const reopenedRes = await api.get('/api/venues').query({ eventDate: targetDate });
    expect(reopenedRes.body.data).toHaveLength(1);

    // Create a Pending request and verify deleting venue rejects it cleanly
    const pendingRes = await api
      .post('/api/venue-booking-requests')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        venueId: venue._id.toString(),
        spaceId: space._id.toString(),
        eventDate: futureDate(15),
        slotCode: 'MORNING',
        eventType: 'Corporate Offsite',
        estimatedGuestCount: 60,
        customerContact: { name: custUser.name, email: custUser.email, phone: '+919811112222' }
      });
    expect(pendingRes.status).toBe(201);

    const deleteOk = await api
      .delete(`/api/partner/venues/${venue._id}`)
      .set('Authorization', `Bearer ${partnerToken}`);
    expect(deleteOk.status).toBe(200);

    const orphanedPending = await VenueBookingRequestModel.findById(pendingRes.body.data.id);
    expect(orphanedPending?.status).toBe('Rejected');
  });
});
