import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
import { env } from '../config/env';
import { DEFAULT_SLOTS } from '../constants/enums';
import { AuditLogModel } from '../models/AuditLog';
import { CityModel } from '../models/City';
import { PlatformSettingModel } from '../models/PlatformSetting';
import { UserModel } from '../models/User';
import { VenueModel } from '../models/Venue';
import { VenueAvailabilityModel } from '../models/VenueAvailability';
import { VenueBookingRequestModel } from '../models/VenueBookingRequest';
import { VenueCategoryModel } from '../models/VenueCategory';
import { VenueOfflineBlockModel } from '../models/VenueOfflineBlock';
import { VenuePartnerModel } from '../models/VenuePartner';
import { VenueSpaceModel } from '../models/VenueSpace';

function futureDateStr(daysFromNow: number): string {
  const dt = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  return dt.toISOString().slice(0, 10);
}

export async function seedDatabaseIfEmpty(): Promise<boolean> {
  const existingUsers = await UserModel.countDocuments();
  if (existingUsers > 0) {
    return false;
  }

  const demoPassword = env.SEED_DEMO_PASSWORD || 'AlifeoDemo#2026';
  const passwordHash = await bcrypt.hash(demoPassword, 10);

  await PlatformSettingModel.create({
    key: 'global',
    supportEmail: 'concierge@alifeo.example',
    supportPhone: '+91-80-4000-2026',
    supportHours: 'Mon–Sat, 09:00–20:00 IST',
    defaultCurrency: 'INR',
    defaultTimezone: 'Asia/Kolkata',
    maxAdvanceDays: 540,
    bookingPolicyNotice:
      'Submitting a booking request sends an inquiry to the venue partner. Your reservation is confirmed only after the partner accepts it.'
  });

  const cities = await CityModel.insertMany([
    {
      name: 'Bengaluru',
      slug: 'bengaluru',
      state: 'Karnataka',
      country: 'India',
      centerLocation: { type: 'Point', coordinates: [77.5946, 12.9716] },
      isActive: true,
      sortOrder: 1
    },
    {
      name: 'Mumbai',
      slug: 'mumbai',
      state: 'Maharashtra',
      country: 'India',
      centerLocation: { type: 'Point', coordinates: [72.8777, 19.076] },
      isActive: true,
      sortOrder: 2
    },
    {
      name: 'New Delhi',
      slug: 'new-delhi',
      state: 'Delhi',
      country: 'India',
      centerLocation: { type: 'Point', coordinates: [77.209, 28.6139] },
      isActive: true,
      sortOrder: 3
    },
    {
      name: 'Hyderabad',
      slug: 'hyderabad',
      state: 'Telangana',
      country: 'India',
      centerLocation: { type: 'Point', coordinates: [78.4867, 17.385] },
      isActive: true,
      sortOrder: 4
    }
  ]);

  const categories = await VenueCategoryModel.insertMany([
    {
      name: 'Banquet Hall',
      slug: 'banquet-hall',
      description: 'Architectural indoor halls tailored for weddings, galas, and formal receptions.',
      isActive: true,
      sortOrder: 1
    },
    {
      name: 'Rooftop Terrace',
      slug: 'rooftop-terrace',
      description: 'Open-air skyline terraces for evening cocktails, launches, and private dinners.',
      isActive: true,
      sortOrder: 2
    },
    {
      name: 'Garden Courtyard',
      slug: 'garden-courtyard',
      description: 'Landscaped lawns and heritage courtyards for daytime ceremonies and celebrations.',
      isActive: true,
      sortOrder: 3
    },
    {
      name: 'Conference Studio',
      slug: 'conference-studio',
      description: 'Acoustic-treated executive spaces equipped for summits, workshops, and offsites.',
      isActive: true,
      sortOrder: 4
    }
  ]);

  const [adminUser, customerUser, partnerUser, pendingPartnerUser] = await UserModel.insertMany([
    {
      name: 'Kavya Menon',
      email: 'admin@alifeo.demo',
      phone: '+919800000001',
      passwordHash,
      role: 'admin',
      status: 'Active'
    },
    {
      name: 'Rohan Kulkarni',
      email: 'customer@alifeo.demo',
      phone: '+919800000002',
      passwordHash,
      role: 'customer',
      status: 'Active'
    },
    {
      name: 'Ananya Deshmukh',
      email: 'partner@alifeo.demo',
      phone: '+919800000003',
      passwordHash,
      role: 'partner',
      status: 'Active'
    },
    {
      name: 'Vikramaditya Rao',
      email: 'pending.partner@alifeo.demo',
      phone: '+919800000004',
      passwordHash,
      role: 'partner',
      status: 'Active'
    }
  ]);

  const [blr, bom, del, hyd] = cities;
  const [catBanquet, catRooftop, catGarden, catConference] = categories;

  const approvedPartner = await VenuePartnerModel.create({
    userId: partnerUser._id,
    businessName: 'Aura Atelier Hospitality',
    contactName: 'Ananya Deshmukh',
    contactEmail: 'partner@alifeo.demo',
    contactPhone: '+919800000003',
    description: 'Curated architectural event venues and hospitality spaces across major Indian metros.',
    address: {
      line1: '18 Lavelle Road',
      cityId: blr._id,
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560001',
      country: 'India'
    },
    location: { type: 'Point', coordinates: [77.5965, 12.9718] },
    verificationStatus: 'Approved',
    verifiedAt: new Date(),
    verifiedBy: adminUser._id
  });

  const pendingPartner = await VenuePartnerModel.create({
    userId: pendingPartnerUser._id,
    businessName: 'Deccan Heritage Estates',
    contactName: 'Vikramaditya Rao',
    contactEmail: 'pending.partner@alifeo.demo',
    contactPhone: '+919800000004',
    description: 'Restored heritage manor venues awaiting onboarding review.',
    address: {
      line1: '9 Jubilee Hills Road',
      cityId: hyd._id,
      city: 'Hyderabad',
      state: 'Telangana',
      postalCode: '500033',
      country: 'India'
    },
    location: { type: 'Point', coordinates: [78.4071, 17.4326] },
    verificationStatus: 'Pending'
  });

  const venueDefinitions = [
    {
      name: 'The Glasshouse Pavilion',
      slug: 'the-glasshouse-pavilion',
      description:
        'A light-filled botanical glasshouse surrounded by mature rain trees in central Bengaluru. Designed for architectural weddings, brand showcases, and intimate leadership dinners with customizable floral rigging and acoustic draping.',
      venueType: catBanquet._id,
      venueTypeSlug: catBanquet.slug,
      eventTypes: ['Wedding', 'Reception', 'Product Launch', 'Exhibition & Gala'],
      address: {
        line1: '24 Sankey Tank Road, Sadashivanagar',
        cityId: blr._id,
        cityName: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560080',
        country: 'India'
      },
      location: { type: 'Point' as const, coordinates: [77.5753, 13.0068] as [number, number] },
      capacity: { minGuests: 60, maxGuests: 420 },
      pricingGuidance: {
        currency: 'INR',
        startingPrice: 95000,
        maxPrice: 240000,
        pricingModel: 'per_slot' as const,
        priceNote: 'Includes baseline architectural lighting, valet marshals, and green room.'
      },
      facilities: ['parking', 'ac', 'wifi', 'catering', 'av_equipment', 'valet', 'bridal_suite', 'power_backup'],
      photos: [
        {
          _id: new Types.ObjectId(),
          url: 'https://picsum.photos/seed/alifeo-glasshouse-1/1200/800',
          storageKey: 'external/glasshouse-1',
          caption: 'Main sunlit glass pavilion',
          order: 0
        },
        {
          _id: new Types.ObjectId(),
          url: 'https://picsum.photos/seed/alifeo-glasshouse-2/1200/800',
          storageKey: 'external/glasshouse-2',
          caption: 'Evening banquet dining arrangement',
          order: 1
        },
        {
          _id: new Types.ObjectId(),
          url: 'https://picsum.photos/seed/alifeo-glasshouse-3/1200/800',
          storageKey: 'external/glasshouse-3',
          caption: 'Pre-function courtyard lounge',
          order: 2
        }
      ],
      spaces: [
        {
          name: 'Grand Atrium Hall',
          spaceType: 'Indoor' as const,
          capacity: { minGuests: 100, maxGuests: 420 },
          pricing: { basePrice: 145000, currency: 'INR', pricingModel: 'per_slot' as const }
        },
        {
          name: 'Botanical Veranda',
          spaceType: 'Hybrid' as const,
          capacity: { minGuests: 60, maxGuests: 160 },
          pricing: { basePrice: 95000, currency: 'INR', pricingModel: 'per_slot' as const }
        }
      ]
    },
    {
      name: 'Indiranagar Loft & Terrace',
      slug: 'indiranagar-loft-terrace',
      description:
        'A minimal concrete-and-teak rooftop studio overlooking Indiranagar’s tree canopy. Tailored for creative launches, cocktail receptions, and executive townhalls with integrated line-array audio and private bar service.',
      venueType: catRooftop._id,
      venueTypeSlug: catRooftop.slug,
      eventTypes: ['Product Launch', 'Corporate Offsite', 'Birthday & Private Party'],
      address: {
        line1: '100 Feet Road, HAL 2nd Stage',
        cityId: blr._id,
        cityName: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
        country: 'India'
      },
      location: { type: 'Point' as const, coordinates: [77.6408, 12.9784] as [number, number] },
      capacity: { minGuests: 25, maxGuests: 180 },
      pricingGuidance: {
        currency: 'INR',
        startingPrice: 55000,
        maxPrice: 125000,
        pricingModel: 'per_slot' as const,
        priceNote: 'Acoustic PA system and cocktail bar counter included.'
      },
      facilities: ['wifi', 'av_equipment', 'outdoor_lawn', 'alcohol_permitted', 'valet', 'power_backup'],
      photos: [
        {
          _id: new Types.ObjectId(),
          url: 'https://picsum.photos/seed/alifeo-loft-1/1200/800',
          storageKey: 'external/loft-1',
          caption: 'Skyline terrace deck at dusk',
          order: 0
        },
        {
          _id: new Types.ObjectId(),
          url: 'https://picsum.photos/seed/alifeo-loft-2/1200/800',
          storageKey: 'external/loft-2',
          caption: 'Indoor studio lounge',
          order: 1
        }
      ],
      spaces: [
        {
          name: 'Skyline Deck',
          spaceType: 'Outdoor' as const,
          capacity: { minGuests: 25, maxGuests: 180 },
          pricing: { basePrice: 55000, currency: 'INR', pricingModel: 'per_slot' as const }
        }
      ]
    },
    {
      name: 'Colaba Seafront Conservatory',
      slug: 'colaba-seafront-conservatory',
      description:
        'Heritage limestone hall steps from the Arabian Sea promenade in South Mumbai. High arched windows, terrazzo floors, and full climate control make it ideal for black-tie receptions and art exhibitions.',
      venueType: catBanquet._id,
      venueTypeSlug: catBanquet.slug,
      eventTypes: ['Wedding', 'Reception', 'Exhibition & Gala', 'Conference'],
      address: {
        line1: '14 Apollo Bunder, Colaba',
        cityId: bom._id,
        cityName: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400001',
        country: 'India'
      },
      location: { type: 'Point' as const, coordinates: [72.8331, 18.9217] as [number, number] },
      capacity: { minGuests: 80, maxGuests: 350 },
      pricingGuidance: {
        currency: 'INR',
        startingPrice: 160000,
        maxPrice: 340000,
        pricingModel: 'per_slot' as const,
        priceNote: 'Curated hospitality concierge and bridal suite included.'
      },
      facilities: ['ac', 'wifi', 'catering', 'av_equipment', 'stage', 'wheelchair_accessible', 'valet', 'bridal_suite'],
      photos: [
        {
          _id: new Types.ObjectId(),
          url: 'https://picsum.photos/seed/alifeo-colaba-1/1200/800',
          storageKey: 'external/colaba-1',
          caption: 'Arched limestone main hall',
          order: 0
        },
        {
          _id: new Types.ObjectId(),
          url: 'https://picsum.photos/seed/alifeo-colaba-2/1200/800',
          storageKey: 'external/colaba-2',
          caption: 'Evening reception tablescape',
          order: 1
        }
      ],
      spaces: [
        {
          name: 'Heritage Ballroom',
          spaceType: 'Indoor' as const,
          capacity: { minGuests: 80, maxGuests: 350 },
          pricing: { basePrice: 160000, currency: 'INR', pricingModel: 'per_slot' as const }
        }
      ]
    },
    {
      name: 'Bandra Studio Commons',
      slug: 'bandra-studio-commons',
      description:
        'Purpose-built executive conference and workshop house in Bandra West featuring dual 4K LED walls, breakout salons, and specialty coffee service.',
      venueType: catConference._id,
      venueTypeSlug: catConference.slug,
      eventTypes: ['Conference', 'Workshop & Seminar', 'Corporate Offsite', 'Product Launch'],
      address: {
        line1: 'Pali Hill Road, Bandra West',
        cityId: bom._id,
        cityName: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400050',
        country: 'India'
      },
      location: { type: 'Point' as const, coordinates: [72.8265, 19.0607] as [number, number] },
      capacity: { minGuests: 20, maxGuests: 140 },
      pricingGuidance: {
        currency: 'INR',
        startingPrice: 48000,
        maxPrice: 98000,
        pricingModel: 'per_slot' as const,
        priceNote: 'Dual projection, wireless mics, and barista counter included.'
      },
      facilities: ['parking', 'ac', 'wifi', 'av_equipment', 'wheelchair_accessible', 'power_backup'],
      photos: [
        {
          _id: new Types.ObjectId(),
          url: 'https://picsum.photos/seed/alifeo-bandra-1/1200/800',
          storageKey: 'external/bandra-1',
          caption: 'Auditorium & keynote floor',
          order: 0
        }
      ],
      spaces: [
        {
          name: 'Keynote Auditorium',
          spaceType: 'Indoor' as const,
          capacity: { minGuests: 20, maxGuests: 140 },
          pricing: { basePrice: 48000, currency: 'INR', pricingModel: 'per_slot' as const }
        }
      ]
    },
    {
      name: 'Mehrauli Courtyard & Lawns',
      slug: 'mehrauli-courtyard-lawns',
      description:
        'Expansive sandstone courtyard and manicured manicured lawns in South Delhi overlooking heritage arches. Built for multi-hundred guest weddings, cultural performances, and sunlit winter luncheons.',
      venueType: catGarden._id,
      venueTypeSlug: catGarden.slug,
      eventTypes: ['Wedding', 'Reception', 'Exhibition & Gala', 'Birthday & Private Party'],
      address: {
        line1: 'Ambawatta One Lane, Mehrauli',
        cityId: del._id,
        cityName: 'New Delhi',
        state: 'Delhi',
        postalCode: '110030',
        country: 'India'
      },
      location: { type: 'Point' as const, coordinates: [77.1855, 28.5245] as [number, number] },
      capacity: { minGuests: 120, maxGuests: 650 },
      pricingGuidance: {
        currency: 'INR',
        startingPrice: 185000,
        maxPrice: 420000,
        pricingModel: 'per_slot' as const,
        priceNote: 'Dedicated bridal pavilion and perimeter parking for 180 vehicles.'
      },
      facilities: ['parking', 'outdoor_lawn', 'catering', 'stage', 'valet', 'bridal_suite', 'power_backup'],
      photos: [
        {
          _id: new Types.ObjectId(),
          url: 'https://picsum.photos/seed/alifeo-mehrauli-1/1200/800',
          storageKey: 'external/mehrauli-1',
          caption: 'Sandstone courtyard and manicured lawn',
          order: 0
        },
        {
          _id: new Types.ObjectId(),
          url: 'https://picsum.photos/seed/alifeo-mehrauli-2/1200/800',
          storageKey: 'external/mehrauli-2',
          caption: 'Outdoor evening mandap & dinner setup',
          order: 1
        }
      ],
      spaces: [
        {
          name: 'Sandstone Grand Lawn',
          spaceType: 'Outdoor' as const,
          capacity: { minGuests: 150, maxGuests: 650 },
          pricing: { basePrice: 210000, currency: 'INR', pricingModel: 'per_slot' as const }
        },
        {
          name: 'Lotus Pavilion',
          spaceType: 'Hybrid' as const,
          capacity: { minGuests: 120, maxGuests: 240 },
          pricing: { basePrice: 185000, currency: 'INR', pricingModel: 'per_slot' as const }
        }
      ]
    }
  ];

  const createdVenues = [];
  const createdSpaces = [];

  for (const def of venueDefinitions) {
    const venue = await VenueModel.create({
      partnerId: approvedPartner._id,
      name: def.name,
      slug: def.slug,
      description: def.description,
      venueType: def.venueType,
      venueTypeSlug: def.venueTypeSlug,
      eventTypes: def.eventTypes,
      address: def.address,
      location: def.location,
      capacity: def.capacity,
      pricingGuidance: def.pricingGuidance,
      facilities: def.facilities,
      photos: def.photos,
      approvalStatus: 'Approved',
      isPublished: true,
      reviewedBy: adminUser._id,
      reviewedAt: new Date(),
      timezone: 'Asia/Kolkata'
    });
    createdVenues.push(venue);

    for (const sp of def.spaces) {
      const space = await VenueSpaceModel.create({
        venueId: venue._id,
        partnerId: approvedPartner._id,
        name: sp.name,
        spaceType: sp.spaceType,
        capacity: sp.capacity,
        pricing: sp.pricing,
        facilities: def.facilities,
        defaultSlots: DEFAULT_SLOTS.map((s) => ({ ...s })),
        isActive: true
      });
      createdSpaces.push(space);
    }
  }

  // Create one PendingReview venue for admin queue demonstration
  const pendingReviewVenue = await VenueModel.create({
    partnerId: approvedPartner._id,
    name: 'Whitefield Timber Conservatory',
    slug: 'whitefield-timber-conservatory',
    description:
      'Newly completed timber-truss event space in Whitefield awaiting final ALIFEO editorial approval.',
    venueType: catConference._id,
    venueTypeSlug: catConference.slug,
    eventTypes: ['Conference', 'Workshop & Seminar'],
    address: {
      line1: 'ITPL Main Road, Whitefield',
      cityId: blr._id,
      cityName: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560066',
      country: 'India'
    },
    location: { type: 'Point', coordinates: [77.7499, 12.9698] },
    capacity: { minGuests: 30, maxGuests: 200 },
    pricingGuidance: {
      currency: 'INR',
      startingPrice: 65000,
      pricingModel: 'per_slot'
    },
    facilities: ['parking', 'ac', 'wifi', 'av_equipment'],
    photos: [
      {
        _id: new Types.ObjectId(),
        url: 'https://picsum.photos/seed/alifeo-whitefield-1/1200/800',
        storageKey: 'external/whitefield-1',
        caption: 'Timber ceiling conference hall',
        order: 0
      }
    ],
    approvalStatus: 'PendingReview',
    isPublished: false,
    timezone: 'Asia/Kolkata'
  });

  await VenueSpaceModel.create({
    venueId: pendingReviewVenue._id,
    partnerId: approvedPartner._id,
    name: 'Timber Hall',
    spaceType: 'Indoor',
    capacity: { minGuests: 30, maxGuests: 200 },
    pricing: { basePrice: 65000, currency: 'INR', pricingModel: 'per_slot' },
    facilities: ['parking', 'ac', 'wifi', 'av_equipment'],
    defaultSlots: DEFAULT_SLOTS.map((s) => ({ ...s })),
    isActive: true
  });

  // Seed realistic bookings + offline block on the first venue's main space
  const glasshouse = createdVenues[0];
  const glasshouseMainSpace = createdSpaces[0];
  const acceptedDate = futureDateStr(7);
  const pendingDate = futureDateStr(10);
  const offlineDate = futureDateStr(5);

  const acceptedBooking = await VenueBookingRequestModel.create({
    requestNumber: 'ALF-DEMO-1001',
    customerId: customerUser._id,
    partnerId: approvedPartner._id,
    venueId: glasshouse._id,
    spaceId: glasshouseMainSpace._id,
    eventDate: acceptedDate,
    slotCode: 'EVENING',
    slotTimeRange: { startTime: '18:00', endTime: '23:00' },
    eventType: 'Product Launch',
    estimatedGuestCount: 220,
    customerContact: {
      name: customerUser.name,
      email: customerUser.email,
      phone: customerUser.phone || '+919800000002'
    },
    customerMessage: 'Need stage lighting test at 16:00 prior to guest arrival.',
    status: 'Accepted',
    partnerResponseNote: 'Confirmed. Our operations lead will share the load-in schedule.',
    statusHistory: [
      {
        fromStatus: null,
        toStatus: 'Pending',
        changedBy: customerUser._id,
        changedByRole: 'customer',
        reason: 'Booking request submitted by customer.',
        timestamp: new Date(Date.now() - 86400000)
      },
      {
        fromStatus: 'Pending',
        toStatus: 'Accepted',
        changedBy: partnerUser._id,
        changedByRole: 'partner',
        reason: 'Confirmed. Our operations lead will share the load-in schedule.',
        timestamp: new Date()
      }
    ]
  });

  await VenueAvailabilityModel.create({
    venueId: glasshouse._id,
    spaceId: glasshouseMainSpace._id,
    partnerId: approvedPartner._id,
    date: acceptedDate,
    slots: [
      {
        slotCode: 'EVENING',
        startTime: '18:00',
        endTime: '23:00',
        status: 'Booked',
        bookingRequestId: acceptedBooking._id,
        offlineBlockId: null,
        note: 'Booked (ALF-DEMO-1001)',
        updatedAt: new Date()
      }
    ]
  });

  await VenueBookingRequestModel.create({
    requestNumber: 'ALF-DEMO-1002',
    customerId: customerUser._id,
    partnerId: approvedPartner._id,
    venueId: createdVenues[1]._id,
    spaceId: createdSpaces[2]._id,
    eventDate: pendingDate,
    slotCode: 'EVENING',
    slotTimeRange: { startTime: '18:00', endTime: '23:00' },
    eventType: 'Corporate Offsite',
    estimatedGuestCount: 85,
    customerContact: {
      name: customerUser.name,
      email: customerUser.email,
      phone: customerUser.phone || '+919800000002'
    },
    customerMessage: 'Quarterly leadership mixer with cocktail finger food.',
    status: 'Pending',
    statusHistory: [
      {
        fromStatus: null,
        toStatus: 'Pending',
        changedBy: customerUser._id,
        changedByRole: 'customer',
        reason: 'Booking request submitted by customer.',
        timestamp: new Date()
      }
    ]
  });

  const offlineBlock = await VenueOfflineBlockModel.create({
    partnerId: approvedPartner._id,
    venueId: glasshouse._id,
    spaceId: glasshouseMainSpace._id,
    date: offlineDate,
    slotCodes: ['MORNING'],
    blockType: 'TelephoneBooking',
    referenceName: 'Nikhil Malhotra',
    referencePhone: '+919845001122',
    notes: 'Confirmed over telephone; token advance received.',
    status: 'Active',
    createdBy: partnerUser._id
  });

  await VenueAvailabilityModel.create({
    venueId: glasshouse._id,
    spaceId: glasshouseMainSpace._id,
    partnerId: approvedPartner._id,
    date: offlineDate,
    slots: [
      {
        slotCode: 'MORNING',
        startTime: '08:00',
        endTime: '13:00',
        status: 'OfflineBlocked',
        bookingRequestId: null,
        offlineBlockId: offlineBlock._id,
        note: 'TelephoneBooking (Nikhil Malhotra)',
        updatedAt: new Date()
      }
    ]
  });

  await AuditLogModel.create({
    actorId: adminUser._id,
    actorRole: 'admin',
    action: 'PARTNER_APPROVED',
    targetEntityType: 'VenuePartner',
    targetEntityId: approvedPartner._id,
    reason: 'Initial platform onboarding verification.',
    beforeSnapshot: { verificationStatus: 'Pending' },
    afterSnapshot: { verificationStatus: 'Approved' }
  });

  console.info('[Seed] Demo database seeded successfully.');
  console.info(
    '[Seed] Demo accounts created (admin@alifeo.demo, partner@alifeo.demo, pending.partner@alifeo.demo, customer@alifeo.demo).'
  );
  return true;
}
