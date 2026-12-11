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

describe('Integration: Booking Engine, Offline Blocks & Concurrency', () => {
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

  async function seedMarketplaceFixture() {
    const passwordHash = await bcrypt.hash('Password123', 10);
    const [cust1, cust2, partnerUser] = await UserModel.insertMany([
      { name: 'Customer One', email: 'c1@test.com', passwordHash, role: 'customer' },
      { name: 'Customer Two', email: 'c2@test.com', passwordHash, role: 'customer' },
      { name: 'Partner One', email: 'p1@test.com', passwordHash, role: 'partner' }
    ]);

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

    const partner = await VenuePartnerModel.create({
      userId: partnerUser._id,
      businessName: 'Lavelle Events',
      contactName: 'Partner One',
      contactEmail: 'p1@test.com',
      contactPhone: '+919900112233',
      address: { line1: '10 Lavelle Rd', cityId: city._id, city: 'Bengaluru', state: 'Karnataka', country: 'India' },
      location: { type: 'Point', coordinates: [77.596, 12.971] },
      verificationStatus: 'Approved'
    });

    const venue = await VenueModel.create({
      partnerId: partner._id,
      name: 'Lavelle Courtyard',
      slug: 'lavelle-courtyard',
      description: 'Premium indoor and garden venue for curated corporate and private gatherings.',
      venueType: cat._id,
      venueTypeSlug: cat.slug,
      eventTypes: ['Corporate Offsite', 'Wedding'],
      address: { line1: '10 Lavelle Rd', cityId: city._id, cityName: 'Bengaluru', state: 'Karnataka', country: 'India' },
      location: { type: 'Point', coordinates: [77.596, 12.971] },
      capacity: { minGuests: 20, maxGuests: 300 },
      pricingGuidance: { currency: 'INR', startingPrice: 50000, pricingModel: 'per_slot' },
      facilities: ['parking', 'ac', 'wifi'],
      approvalStatus: 'Approved',
      isPublished: true
    });

    const space = await VenueSpaceModel.create({
      venueId: venue._id,
      partnerId: partner._id,
      name: 'Main Pavilion',
      spaceType: 'Indoor',
      capacity: { minGuests: 20, maxGuests: 250 },
      pricing: { basePrice: 60000, currency: 'INR', pricingModel: 'per_slot' },
      facilities: ['parking', 'ac'],
      defaultSlots: DEFAULT_SLOTS.map((s) => ({ ...s }))
    });

    const login = async (email: string) => {
      const res = await api.post('/api/auth/login').send({ email, password: 'Password123' });
      return res.body.data.accessToken as string;
    };

    return {
      cust1Token: await login('c1@test.com'),
      cust2Token: await login('c2@test.com'),
      partnerToken: await login('p1@test.com'),
      venueId: venue._id.toString(),
      spaceId: space._id.toString(),
      cust1,
      cust2
    };
  }

  it('handles discovery geo-search, pending non-blocking requests, concurrent accept race, and overlap rules', async () => {
    const fx = await seedMarketplaceFixture();
    const targetDate = futureDate(14);

    // Geo discovery
    const geoSearch = await api.get('/api/venues').query({
      lat: 12.9716,
      lng: 77.5946,
      radiusKm: 10,
      facilities: 'parking,ac',
      minGuests: 100
    });
    expect(geoSearch.status).toBe(200);
    expect(geoSearch.body.data).toHaveLength(1);
    expect(geoSearch.body.data[0].distanceKm).toBeTypeOf('number');

    // Customer 1 submits Pending request
    const req1 = await api
      .post('/api/venue-booking-requests')
      .set('Authorization', `Bearer ${fx.cust1Token}`)
      .send({
        venueId: fx.venueId,
        spaceId: fx.spaceId,
        eventDate: targetDate,
        slotCode: 'EVENING',
        eventType: 'Corporate Offsite',
        estimatedGuestCount: 120,
        customerContact: { name: 'Customer One', email: 'c1@test.com', phone: '+919800000011' }
      });
    expect(req1.status).toBe(201);
    expect(req1.body.data.status).toBe('Pending');
    expect(req1.body.data.isConfirmedBooking).toBe(false);

    // Duplicate Pending by same customer -> 409
    const dupReq1 = await api
      .post('/api/venue-booking-requests')
      .set('Authorization', `Bearer ${fx.cust1Token}`)
      .send({
        venueId: fx.venueId,
        spaceId: fx.spaceId,
        eventDate: targetDate,
        slotCode: 'EVENING',
        eventType: 'Corporate Offsite',
        estimatedGuestCount: 120,
        customerContact: { name: 'Customer One', email: 'c1@test.com', phone: '+919800000011' }
      });
    expect(dupReq1.status).toBe(409);

    // Slot must STILL be Available because Pending != Confirmed
    const availCheck = await api
      .get(`/api/venues/${fx.venueId}/availability`)
      .query({ startDate: targetDate });
    const eveningSlot = availCheck.body.data.spaces[0].dates[0].slots.find(
      (s: { slotCode: string }) => s.slotCode === 'EVENING'
    );
    expect(eveningSlot.available).toBe(true);

    // Customer 2 also submits Pending request for same slot
    const req2 = await api
      .post('/api/venue-booking-requests')
      .set('Authorization', `Bearer ${fx.cust2Token}`)
      .send({
        venueId: fx.venueId,
        spaceId: fx.spaceId,
        eventDate: targetDate,
        slotCode: 'EVENING',
        eventType: 'Wedding',
        estimatedGuestCount: 150,
        customerContact: { name: 'Customer Two', email: 'c2@test.com', phone: '+919800000022' }
      });
    expect(req2.status).toBe(201);

    // Partner concurrently accepts BOTH requests -> exactly 1 Accepted, 1 rejected/conflicted
    const [acc1, acc2] = await Promise.all([
      api
        .patch(`/api/partner/venue-booking-requests/${req1.body.data.id}`)
        .set('Authorization', `Bearer ${fx.partnerToken}`)
        .send({ action: 'accept', partnerResponseNote: 'Welcome!' }),
      api
        .patch(`/api/partner/venue-booking-requests/${req2.body.data.id}`)
        .set('Authorization', `Bearer ${fx.partnerToken}`)
        .send({ action: 'accept', partnerResponseNote: 'Welcome!' })
    ]);

    const statuses = [acc1.status, acc2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const acceptedDocs = await VenueBookingRequestModel.find({
      spaceId: fx.spaceId,
      eventDate: targetDate,
      status: 'Accepted'
    });
    expect(acceptedDocs).toHaveLength(1);

    // FULL_DAY request on same date must now fail with 409 due to EVENING overlap
    const fullDayAttempt = await api
      .post('/api/venue-booking-requests')
      .set('Authorization', `Bearer ${fx.cust2Token}`)
      .send({
        venueId: fx.venueId,
        spaceId: fx.spaceId,
        eventDate: targetDate,
        slotCode: 'FULL_DAY',
        eventType: 'Wedding',
        estimatedGuestCount: 150,
        customerContact: { name: 'Customer Two', email: 'c2@test.com', phone: '+919800000022' }
      });
    expect(fullDayAttempt.status).toBe(409);

    // Partner cannot place an offline block over the Accepted EVENING slot
    const conflictingOffline = await api
      .post(`/api/partner/venues/${fx.venueId}/offline-blocks`)
      .set('Authorization', `Bearer ${fx.partnerToken}`)
      .send({
        spaceId: fx.spaceId,
        date: targetDate,
        slotCodes: ['EVENING'],
        blockType: 'TelephoneBooking'
      });
    expect(conflictingOffline.status).toBe(409);
  });

  it('immediately blocks and releases availability with offline blocks and customer cancellations', async () => {
    const fx = await seedMarketplaceFixture();
    const dateA = futureDate(20);
    const dateB = futureDate(22);

    // Create offline block on MORNING of dateA
    const blockRes = await api
      .post(`/api/partner/venues/${fx.venueId}/offline-blocks`)
      .set('Authorization', `Bearer ${fx.partnerToken}`)
      .send({
        spaceId: fx.spaceId,
        date: dateA,
        slotCodes: ['MORNING'],
        blockType: 'TelephoneBooking',
        referenceName: 'Phone Client',
        notes: 'Booked via desk line'
      });
    expect(blockRes.status).toBe(201);
    const blockId = blockRes.body.data.id;

    // Customer availability immediately shows MORNING & FULL_DAY unavailable
    const availA = await api
      .get(`/api/venues/${fx.venueId}/availability`)
      .query({ startDate: dateA });
    const slotsA = availA.body.data.spaces[0].dates[0].slots;
    expect(slotsA.find((s: { slotCode: string }) => s.slotCode === 'MORNING').available).toBe(false);
    expect(slotsA.find((s: { slotCode: string }) => s.slotCode === 'FULL_DAY').available).toBe(false);
    expect(slotsA.find((s: { slotCode: string }) => s.slotCode === 'EVENING').available).toBe(true);

    // Customer booking on MORNING fails with 409
    const staleAttempt = await api
      .post('/api/venue-booking-requests')
      .set('Authorization', `Bearer ${fx.cust1Token}`)
      .send({
        venueId: fx.venueId,
        spaceId: fx.spaceId,
        eventDate: dateA,
        slotCode: 'MORNING',
        eventType: 'Corporate Offsite',
        estimatedGuestCount: 50,
        customerContact: { name: 'Customer One', email: 'c1@test.com', phone: '+919800000011' }
      });
    expect(staleAttempt.status).toBe(409);

    // Release offline block -> MORNING becomes available again
    const releaseRes = await api
      .patch(`/api/partner/venues/${fx.venueId}/offline-blocks/${blockId}/release`)
      .set('Authorization', `Bearer ${fx.partnerToken}`);
    expect(releaseRes.status).toBe(200);

    const availAfterRelease = await api
      .get(`/api/venues/${fx.venueId}/availability`)
      .query({ startDate: dateA });
    expect(
      availAfterRelease.body.data.spaces[0].dates[0].slots.find(
        (s: { slotCode: string }) => s.slotCode === 'MORNING'
      ).available
    ).toBe(true);

    // Accepted booking cancelled by customer frees slot
    const reqRes = await api
      .post('/api/venue-booking-requests')
      .set('Authorization', `Bearer ${fx.cust1Token}`)
      .send({
        venueId: fx.venueId,
        spaceId: fx.spaceId,
        eventDate: dateB,
        slotCode: 'EVENING',
        eventType: 'Corporate Offsite',
        estimatedGuestCount: 80,
        customerContact: { name: 'Customer One', email: 'c1@test.com', phone: '+919800000011' }
      });
    const reqId = reqRes.body.data.id;

    await api
      .patch(`/api/partner/venue-booking-requests/${reqId}`)
      .set('Authorization', `Bearer ${fx.partnerToken}`)
      .send({ action: 'accept' });

    const cancelRes = await api
      .patch(`/api/customer/venue-booking-requests/${reqId}/cancel`)
      .set('Authorization', `Bearer ${fx.cust1Token}`)
      .send({ reason: 'Schedule shifted' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('Cancelled');

    const availDateB = await api
      .get(`/api/venues/${fx.venueId}/availability`)
      .query({ startDate: dateB });
    expect(
      availDateB.body.data.spaces[0].dates[0].slots.find(
        (s: { slotCode: string }) => s.slotCode === 'EVENING'
      ).available
    ).toBe(true);
  });
});
