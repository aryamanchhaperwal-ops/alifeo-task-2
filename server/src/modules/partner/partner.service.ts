import mongoose, { Types } from 'mongoose';
import { deleteImageFile, saveImageFile } from '../../config/storage';
import { DEFAULT_SLOTS, OfflineBlockType, SlotCode } from '../../constants/enums';
import { CityModel } from '../../models/City';
import { IVenue, VenueModel } from '../../models/Venue';
import { VenueAvailabilityModel } from '../../models/VenueAvailability';
import { VenueBookingRequestModel } from '../../models/VenueBookingRequest';
import { VenueCategoryModel } from '../../models/VenueCategory';
import { VenueOfflineBlockModel } from '../../models/VenueOfflineBlock';
import { IVenuePartner, VenuePartnerModel } from '../../models/VenuePartner';
import { VenueSpaceModel } from '../../models/VenueSpace';
import { AppError } from '../../utils/errors';
import { buildGeoPoint } from '../../utils/geo';
import { parsePagination, slugify } from '../../utils/serializers';
import {
  computeEffectiveSlots,
  expandDateRange,
  getOverlappingSlotCodes,
  getTodayInTimezone,
  isDateOnOrAfterToday,
  isValidDateString
} from '../../utils/slots';
import { runInTransaction } from '../../utils/transactions';

async function assertPartnerVenueOwnership(venueId: string, partnerId: Types.ObjectId): Promise<IVenue> {
  if (!mongoose.Types.ObjectId.isValid(venueId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid venueId.');
  }
  const venue = await VenueModel.findById(venueId);
  if (!venue) {
    throw new AppError(404, 'VENUE_NOT_FOUND', 'Venue not found.');
  }
  if (!venue.partnerId.equals(partnerId)) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to access or modify this venue.');
  }
  return venue;
}

export async function onboardPartner(
  userId: string,
  input: {
    businessName: string;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    description?: string;
    address: {
      line1: string;
      line2?: string;
      cityId?: string;
      city?: string;
      state: string;
      postalCode?: string;
      country: string;
    };
    location: { coordinates: [number, number] };
  }
) {
  const existing = await VenuePartnerModel.findOne({ userId });
  if (existing) {
    throw new AppError(409, 'PARTNER_PROFILE_EXISTS', 'Partner onboarding profile already exists.');
  }

  let cityName = input.address.city;
  let cityId: Types.ObjectId | undefined;
  if (input.address.cityId) {
    if (!mongoose.Types.ObjectId.isValid(input.address.cityId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid cityId.');
    }
    const cityDoc = await CityModel.findById(input.address.cityId).lean();
    if (!cityDoc) {
      throw new AppError(404, 'CITY_NOT_FOUND', 'City not found.');
    }
    cityId = cityDoc._id;
    cityName = cityDoc.name;
  }

  const partner = await VenuePartnerModel.create({
    userId: new Types.ObjectId(userId),
    businessName: input.businessName,
    contactName: input.contactName,
    contactEmail: input.contactEmail,
    contactPhone: input.contactPhone,
    description: input.description,
    address: {
      line1: input.address.line1,
      line2: input.address.line2,
      cityId,
      city: cityName!,
      state: input.address.state,
      postalCode: input.address.postalCode,
      country: input.address.country
    },
    location: buildGeoPoint(input.location.coordinates[0], input.location.coordinates[1]),
    verificationStatus: 'Pending'
  });

  return partner;
}

export async function updatePartnerProfile(
  partner: IVenuePartner,
  updates: Record<string, unknown>
) {
  if (updates.businessName !== undefined) partner.businessName = updates.businessName as string;
  if (updates.contactName !== undefined) partner.contactName = updates.contactName as string;
  if (updates.contactEmail !== undefined) partner.contactEmail = updates.contactEmail as string;
  if (updates.contactPhone !== undefined) partner.contactPhone = updates.contactPhone as string;
  if (updates.description !== undefined) partner.description = updates.description as string;
  if (updates.location) {
    const loc = updates.location as { coordinates: [number, number] };
    partner.location = buildGeoPoint(loc.coordinates[0], loc.coordinates[1]);
  }
  if (updates.address) {
    const addr = updates.address as Record<string, string | undefined>;
    if (addr.cityId) {
      if (!mongoose.Types.ObjectId.isValid(addr.cityId)) {
        throw new AppError(400, 'INVALID_ID', 'Invalid cityId.');
      }
      const cityDoc = await CityModel.findById(addr.cityId).lean();
      if (!cityDoc) {
        throw new AppError(404, 'CITY_NOT_FOUND', 'City not found.');
      }
      partner.address.cityId = cityDoc._id;
      partner.address.city = addr.city || cityDoc.name;
    } else if (addr.city !== undefined) {
      partner.address.city = addr.city;
    }
    if (addr.line1 !== undefined) partner.address.line1 = addr.line1;
    if (addr.line2 !== undefined) partner.address.line2 = addr.line2;
    if (addr.state !== undefined) partner.address.state = addr.state;
    if (addr.postalCode !== undefined) partner.address.postalCode = addr.postalCode;
    if (addr.country !== undefined) partner.address.country = addr.country;
  }
  await partner.save();
  return partner;
}

export async function getPartnerDashboardStats(partnerId: Types.ObjectId) {
  const [totalVenues, publishedVenues, totalSpaces, pendingRequests, acceptedBookings, activeOfflineBlocks] =
    await Promise.all([
      VenueModel.countDocuments({ partnerId }),
      VenueModel.countDocuments({ partnerId, approvalStatus: 'Approved', isPublished: true }),
      VenueSpaceModel.countDocuments({ partnerId, isActive: true }),
      VenueBookingRequestModel.countDocuments({ partnerId, status: 'Pending' }),
      VenueBookingRequestModel.countDocuments({ partnerId, status: 'Accepted' }),
      VenueOfflineBlockModel.countDocuments({ partnerId, status: 'Active' })
    ]);

  return {
    totalVenues,
    publishedVenues,
    totalSpaces,
    pendingRequests,
    acceptedBookings,
    activeOfflineBlocks
  };
}

export async function listPartnerVenues(partnerId: Types.ObjectId) {
  const venues = await VenueModel.find({ partnerId })
    .sort({ createdAt: -1 })
    .populate('venueType', 'name slug')
    .lean();

  const venueIds = venues.map((v) => v._id);
  const spaces = await VenueSpaceModel.find({ venueId: { $in: venueIds } })
    .sort({ createdAt: 1 })
    .lean();

  const spaceMap = new Map<string, typeof spaces>();
  for (const space of spaces) {
    const key = space.venueId.toString();
    const list = spaceMap.get(key) ?? [];
    list.push(space);
    spaceMap.set(key, list);
  }

  return venues.map((v) => ({
    ...v,
    id: v._id.toString(),
    spaces: (spaceMap.get(v._id.toString()) ?? []).map((s) => ({
      ...s,
      id: s._id.toString()
    }))
  }));
}

export async function getPartnerVenueById(venueId: string, partnerId: Types.ObjectId) {
  const venue = await assertPartnerVenueOwnership(venueId, partnerId);
  await venue.populate('venueType', 'name slug');
  const spaces = await VenueSpaceModel.find({ venueId: venue._id }).sort({ createdAt: 1 }).lean();

  return {
    ...venue.toObject(),
    id: venue._id.toString(),
    spaces: spaces.map((s) => ({ ...s, id: s._id.toString() }))
  };
}

export async function createPartnerVenue(
  partner: IVenuePartner,
  input: {
    name: string;
    description: string;
    venueType: string;
    eventTypes: string[];
    address: {
      line1: string;
      line2?: string;
      cityId: string;
      state: string;
      postalCode?: string;
      country: string;
    };
    location: { coordinates: [number, number] };
    capacity: { minGuests: number; maxGuests: number };
    pricingGuidance: {
      currency: string;
      startingPrice: number;
      maxPrice?: number;
      pricingModel: 'per_slot' | 'per_day' | 'per_guest' | 'custom';
      priceNote?: string;
    };
    facilities: string[];
    timezone: string;
    submitForReview: boolean;
    initialSpace?: {
      name: string;
      spaceType: 'Indoor' | 'Outdoor' | 'Hybrid';
      minGuests: number;
      maxGuests: number;
      basePrice: number;
    };
  }
) {
  if (!mongoose.Types.ObjectId.isValid(input.venueType)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid venueType category ID.');
  }
  if (!mongoose.Types.ObjectId.isValid(input.address.cityId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid cityId.');
  }

  const [category, city] = await Promise.all([
    VenueCategoryModel.findById(input.venueType).lean(),
    CityModel.findById(input.address.cityId).lean()
  ]);

  if (!category || !category.isActive) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Selected venue category not found or inactive.');
  }
  if (!city || !city.isActive) {
    throw new AppError(404, 'CITY_NOT_FOUND', 'Selected city not found or inactive.');
  }

  const baseSlug = slugify(input.name) || 'venue';
  const uniqueSuffix = new Types.ObjectId().toString().slice(-5);
  const slug = `${baseSlug}-${uniqueSuffix}`;

  const geoPoint = buildGeoPoint(input.location.coordinates[0], input.location.coordinates[1]);

  const venue = await VenueModel.create({
    partnerId: partner._id,
    name: input.name,
    slug,
    description: input.description,
    venueType: category._id,
    venueTypeSlug: category.slug,
    eventTypes: input.eventTypes,
    address: {
      line1: input.address.line1,
      line2: input.address.line2,
      cityId: city._id,
      cityName: city.name,
      state: input.address.state,
      postalCode: input.address.postalCode,
      country: input.address.country
    },
    location: geoPoint,
    capacity: input.capacity,
    pricingGuidance: input.pricingGuidance,
    facilities: input.facilities,
    timezone: input.timezone,
    approvalStatus: input.submitForReview ? 'PendingReview' : 'Draft',
    isPublished: false
  });

  // Create initial bookable space if supplied, or a sensible default main space
  const spacePayload = input.initialSpace ?? {
    name: `${input.name} — Main Hall`,
    spaceType: 'Indoor' as const,
    minGuests: input.capacity.minGuests,
    maxGuests: input.capacity.maxGuests,
    basePrice: input.pricingGuidance.startingPrice
  };

  const space = await VenueSpaceModel.create({
    venueId: venue._id,
    partnerId: partner._id,
    name: spacePayload.name,
    spaceType: spacePayload.spaceType,
    capacity: {
      minGuests: spacePayload.minGuests,
      maxGuests: spacePayload.maxGuests
    },
    pricing: {
      basePrice: spacePayload.basePrice,
      currency: input.pricingGuidance.currency,
      pricingModel: input.pricingGuidance.pricingModel
    },
    facilities: input.facilities,
    defaultSlots: DEFAULT_SLOTS.map((s) => ({ ...s }))
  });

  return {
    ...venue.toObject(),
    id: venue._id.toString(),
    spaces: [{ ...space.toObject(), id: space._id.toString() }]
  };
}

export async function updatePartnerVenue(
  partner: IVenuePartner,
  venueId: string,
  updates: Record<string, unknown>
) {
  const venue = await assertPartnerVenueOwnership(venueId, partner._id);

  if (updates.name !== undefined) venue.name = updates.name as string;
  if (updates.description !== undefined) venue.description = updates.description as string;
  if (updates.eventTypes !== undefined) venue.eventTypes = updates.eventTypes as string[];
  if (updates.facilities !== undefined) venue.facilities = updates.facilities as string[];

  if (updates.venueType !== undefined) {
    if (!mongoose.Types.ObjectId.isValid(updates.venueType as string)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid venueType.');
    }
    const category = await VenueCategoryModel.findById(updates.venueType).lean();
    if (!category || !category.isActive) {
      throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Venue category not found or inactive.');
    }
    venue.venueType = category._id;
    venue.venueTypeSlug = category.slug;
  }

  if (updates.address !== undefined) {
    const addr = updates.address as {
      line1: string;
      line2?: string;
      cityId: string;
      state: string;
      postalCode?: string;
      country: string;
    };
    if (!mongoose.Types.ObjectId.isValid(addr.cityId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid cityId.');
    }
    const city = await CityModel.findById(addr.cityId).lean();
    if (!city || !city.isActive) {
      throw new AppError(404, 'CITY_NOT_FOUND', 'City not found or inactive.');
    }
    venue.address = {
      line1: addr.line1,
      line2: addr.line2,
      cityId: city._id,
      cityName: city.name,
      state: addr.state,
      postalCode: addr.postalCode,
      country: addr.country
    };
  }

  if (updates.location !== undefined) {
    const loc = updates.location as { coordinates: [number, number] };
    venue.location = buildGeoPoint(loc.coordinates[0], loc.coordinates[1]);
  }

  if (updates.capacity !== undefined) {
    const cap = updates.capacity as { minGuests: number; maxGuests: number };
    if (cap.maxGuests < cap.minGuests) {
      throw new AppError(422, 'INVALID_CAPACITY', 'maxGuests must be >= minGuests.');
    }
    venue.capacity = cap;
  }

  if (updates.pricingGuidance !== undefined) {
    venue.pricingGuidance = updates.pricingGuidance as IVenue['pricingGuidance'];
  }

  if (updates.submitForReview === true && (venue.approvalStatus === 'Draft' || venue.approvalStatus === 'Rejected')) {
    venue.approvalStatus = 'PendingReview';
    venue.rejectionReason = undefined;
  }

  if (updates.isPublished !== undefined) {
    if (updates.isPublished === true) {
      if (partner.verificationStatus !== 'Approved') {
        throw new AppError(
          403,
          'PARTNER_NOT_APPROVED',
          'Partner account must be Approved by an administrator before publishing a venue.'
        );
      }
      if (venue.approvalStatus !== 'Approved') {
        throw new AppError(
          403,
          'VENUE_NOT_APPROVED',
          `Venue approvalStatus is '${venue.approvalStatus}'. Only Approved venues can be published.`
        );
      }
    }
    venue.isPublished = Boolean(updates.isPublished);
  }

  await venue.save();
  return { ...venue.toObject(), id: venue._id.toString() };
}

export async function deletePartnerVenue(partner: IVenuePartner, venueId: string) {
  const venue = await assertPartnerVenueOwnership(venueId, partner._id);
  const todayStr = getTodayInTimezone(venue.timezone);

  const activeAcceptedCount = await VenueBookingRequestModel.countDocuments({
    venueId: venue._id,
    status: 'Accepted',
    eventDate: { $gte: todayStr }
  });

  if (activeAcceptedCount > 0) {
    throw new AppError(
      409,
      'VENUE_HAS_ACTIVE_BOOKINGS',
      'Cannot delete a venue with upcoming Accepted bookings. Cancel active bookings or unpublish the listing instead.'
    );
  }

  const photoKeys = venue.photos.map((p) => p.storageKey);

  await runInTransaction(async (session) => {
    const pendingRequests = await VenueBookingRequestModel.find({
      venueId: venue._id,
      status: 'Pending'
    }).session(session);

    for (const reqDoc of pendingRequests) {
      reqDoc.status = 'Rejected';
      reqDoc.rejectionReason = 'Venue listing was removed by the partner.';
      reqDoc.statusHistory.push({
        fromStatus: 'Pending',
        toStatus: 'Rejected',
        changedBy: null,
        changedByRole: 'system',
        reason: reqDoc.rejectionReason,
        timestamp: new Date()
      });
      await reqDoc.save({ session });
    }

    await Promise.all([
      VenueSpaceModel.deleteMany({ venueId: venue._id }).session(session),
      VenueAvailabilityModel.deleteMany({ venueId: venue._id }).session(session),
      VenueOfflineBlockModel.deleteMany({ venueId: venue._id }).session(session),
      VenueModel.deleteOne({ _id: venue._id }).session(session)
    ]);
  });

  await Promise.all(photoKeys.map((key) => deleteImageFile(key)));
  return { deleted: true, venueId };
}

export async function addPartnerVenuePhotos(
  partner: IVenuePartner,
  venueId: string,
  files: Express.Multer.File[],
  captions: string[] = []
) {
  const venue = await assertPartnerVenueOwnership(venueId, partner._id);

  if (!files || files.length === 0) {
    throw new AppError(400, 'NO_FILES', 'At least one image file is required.');
  }

  if (venue.photos.length + files.length > 15) {
    throw new AppError(
      422,
      'PHOTO_LIMIT_EXCEEDED',
      `Maximum 15 photos allowed per venue. Currently ${venue.photos.length} uploaded.`
    );
  }

  let nextOrder =
    venue.photos.length > 0 ? Math.max(...venue.photos.map((p) => p.order)) + 1 : 0;

  const uploadedKeys: string[] = [];
  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const stored = await saveImageFile(file.buffer, file.mimetype, 'venues');
      uploadedKeys.push(stored.storageKey);
      venue.photos.push({
        _id: new Types.ObjectId(),
        url: stored.url,
        storageKey: stored.storageKey,
        caption: captions[i]?.trim() || undefined,
        order: nextOrder++,
        uploadedAt: new Date()
      });
    }

    await venue.save();
    return venue.photos.sort((a, b) => a.order - b.order);
  } catch (err) {
    // Cleanup newly written objects if DB save fails
    await Promise.all(uploadedKeys.map((k) => deleteImageFile(k)));
    throw err;
  }
}

export async function reorderPartnerVenuePhotos(
  partner: IVenuePartner,
  venueId: string,
  photoIds: string[]
) {
  const venue = await assertPartnerVenueOwnership(venueId, partner._id);

  const existingIds = new Set(venue.photos.map((p) => p._id.toString()));
  if (photoIds.length !== existingIds.size || photoIds.some((id) => !existingIds.has(id))) {
    throw new AppError(
      422,
      'INVALID_PHOTO_ORDER',
      'photoIds must contain every existing photo ID for this venue exactly once.'
    );
  }

  const orderMap = new Map(photoIds.map((id, idx) => [id, idx]));
  for (const photo of venue.photos) {
    photo.order = orderMap.get(photo._id.toString()) ?? photo.order;
  }
  venue.photos.sort((a, b) => a.order - b.order);
  await venue.save();

  return venue.photos;
}

export async function deletePartnerVenuePhoto(
  partner: IVenuePartner,
  venueId: string,
  photoId: string
) {
  const venue = await assertPartnerVenueOwnership(venueId, partner._id);
  const idx = venue.photos.findIndex((p) => p._id.toString() === photoId);
  if (idx === -1) {
    throw new AppError(404, 'PHOTO_NOT_FOUND', 'Photo not found on this venue.');
  }

  const [removed] = venue.photos.splice(idx, 1);
  venue.photos.sort((a, b) => a.order - b.order).forEach((p, i) => {
    p.order = i;
  });

  await venue.save();
  await deleteImageFile(removed.storageKey);

  return venue.photos;
}

export async function createPartnerSpace(
  partner: IVenuePartner,
  venueId: string,
  input: Record<string, unknown>
) {
  const venue = await assertPartnerVenueOwnership(venueId, partner._id);
  const space = await VenueSpaceModel.create({
    venueId: venue._id,
    partnerId: partner._id,
    name: input.name,
    description: input.description,
    spaceType: input.spaceType,
    capacity: input.capacity,
    pricing: input.pricing,
    facilities: input.facilities ?? [],
    defaultSlots: input.defaultSlots ?? DEFAULT_SLOTS.map((s) => ({ ...s }))
  });

  return { ...space.toObject(), id: space._id.toString() };
}

export async function updatePartnerSpace(
  partner: IVenuePartner,
  venueId: string,
  spaceId: string,
  updates: Record<string, unknown>
) {
  await assertPartnerVenueOwnership(venueId, partner._id);
  if (!mongoose.Types.ObjectId.isValid(spaceId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid spaceId.');
  }

  const space = await VenueSpaceModel.findOne({
    _id: spaceId,
    venueId,
    partnerId: partner._id
  });
  if (!space) {
    throw new AppError(404, 'SPACE_NOT_FOUND', 'Venue space not found.');
  }

  const allowedFields = [
    'name',
    'description',
    'spaceType',
    'capacity',
    'pricing',
    'facilities',
    'defaultSlots',
    'isActive'
  ] as const;

  for (const field of allowedFields) {
    if (updates[field] !== undefined) {
      (space as unknown as Record<string, unknown>)[field] = updates[field];
    }
  }

  if (space.capacity.maxGuests < space.capacity.minGuests) {
    throw new AppError(422, 'INVALID_CAPACITY', 'maxGuests must be >= minGuests.');
  }

  await space.save();
  return { ...space.toObject(), id: space._id.toString() };
}

export async function getPartnerVenueAvailability(
  partner: IVenuePartner,
  venueId: string,
  startDate: string,
  endDate?: string,
  spaceId?: string
) {
  const venue = await assertPartnerVenueOwnership(venueId, partner._id);
  const end = endDate ?? startDate;
  const dates = expandDateRange(startDate, end, 31);

  const spaceFilter: Record<string, unknown> = { venueId: venue._id };
  if (spaceId) {
    if (!mongoose.Types.ObjectId.isValid(spaceId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid spaceId.');
    }
    spaceFilter._id = new Types.ObjectId(spaceId);
  }

  const spaces = await VenueSpaceModel.find(spaceFilter).sort({ createdAt: 1 }).lean();
  const availDocs = await VenueAvailabilityModel.find({
    spaceId: { $in: spaces.map((s) => s._id) },
    date: { $in: dates }
  }).lean();

  const availLookup = new Map<string, (typeof availDocs)[number]['slots']>();
  for (const doc of availDocs) {
    availLookup.set(`${doc.spaceId.toString()}::${doc.date}`, doc.slots);
  }

  return {
    venueId: venue._id.toString(),
    timezone: venue.timezone,
    startDate,
    endDate: end,
    spaces: spaces.map((space) => ({
      spaceId: space._id.toString(),
      spaceName: space.name,
      isActive: space.isActive,
      dates: dates.map((date) => {
        const stored = availLookup.get(`${space._id.toString()}::${date}`) ?? [];
        return {
          date,
          slots: computeEffectiveSlots(space.defaultSlots, stored)
        };
      })
    }))
  };
}

export async function updatePartnerAvailability(
  partner: IVenuePartner,
  venueId: string,
  input: {
    spaceId: string;
    date: string;
    slots: Array<{ slotCode: SlotCode; status: 'Available' | 'Unavailable'; note?: string }>;
  }
) {
  const venue = await assertPartnerVenueOwnership(venueId, partner._id);
  if (!mongoose.Types.ObjectId.isValid(input.spaceId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid spaceId.');
  }
  if (!isValidDateString(input.date)) {
    throw new AppError(400, 'INVALID_DATE', 'Invalid date string.');
  }

  const space = await VenueSpaceModel.findOne({
    _id: input.spaceId,
    venueId: venue._id,
    partnerId: partner._id
  });
  if (!space) {
    throw new AppError(404, 'SPACE_NOT_FOUND', 'Venue space not found.');
  }

  return runInTransaction(async (session) => {
    let availDoc = await VenueAvailabilityModel.findOne({
      spaceId: space._id,
      date: input.date
    }).session(session);

    if (!availDoc) {
      availDoc = new VenueAvailabilityModel({
        venueId: venue._id,
        spaceId: space._id,
        partnerId: partner._id,
        date: input.date,
        slots: []
      });
    }

    for (const updateItem of input.slots) {
      const slotCfg = space.defaultSlots.find((s) => s.slotCode === updateItem.slotCode);
      if (!slotCfg) {
        throw new AppError(422, 'INVALID_SLOT', `Slot '${updateItem.slotCode}' is not configured on this space.`);
      }

      const existingIdx = availDoc.slots.findIndex((s) => s.slotCode === updateItem.slotCode);
      const current = existingIdx >= 0 ? availDoc.slots[existingIdx] : null;

      if (current && (current.status === 'Booked' || current.status === 'OfflineBlocked')) {
        throw new AppError(
          409,
          'SLOT_LOCKED',
          `Cannot manually toggle '${updateItem.slotCode}' on ${input.date} because it is currently '${current.status}'. Cancel the booking or release the offline block first.`
        );
      }

      const nextEntry = {
        slotCode: updateItem.slotCode,
        startTime: slotCfg.startTime,
        endTime: slotCfg.endTime,
        status: updateItem.status,
        bookingRequestId: null,
        offlineBlockId: null,
        note: updateItem.note,
        updatedAt: new Date()
      };

      if (existingIdx >= 0) {
        availDoc.slots[existingIdx] = nextEntry;
      } else {
        availDoc.slots.push(nextEntry);
      }
    }

    await availDoc.save({ session });
    return computeEffectiveSlots(space.defaultSlots, availDoc.slots);
  });
}

export async function createPartnerOfflineBlock(
  partner: IVenuePartner,
  userId: string,
  venueId: string,
  input: {
    spaceId: string;
    date: string;
    slotCodes: SlotCode[];
    blockType: OfflineBlockType;
    referenceName?: string;
    referencePhone?: string;
    notes?: string;
  }
) {
  const venue = await assertPartnerVenueOwnership(venueId, partner._id);
  if (!mongoose.Types.ObjectId.isValid(input.spaceId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid spaceId.');
  }
  if (!isValidDateString(input.date)) {
    throw new AppError(400, 'INVALID_DATE', 'Invalid date format.');
  }
  if (!isDateOnOrAfterToday(input.date, venue.timezone)) {
    throw new AppError(422, 'PAST_DATE', 'Cannot create offline blocks for past dates.');
  }

  const space = await VenueSpaceModel.findOne({
    _id: input.spaceId,
    venueId: venue._id,
    partnerId: partner._id
  });
  if (!space) {
    throw new AppError(404, 'SPACE_NOT_FOUND', 'Venue space not found.');
  }

  const uniqueSlotCodes = Array.from(new Set(input.slotCodes));
  for (const code of uniqueSlotCodes) {
    const cfg = space.defaultSlots.find((s) => s.slotCode === code && s.isEnabled);
    if (!cfg) {
      throw new AppError(422, 'SLOT_NOT_ENABLED', `Slot '${code}' is not enabled on ${space.name}.`);
    }
  }

  return runInTransaction(async (session) => {
    let availDoc = await VenueAvailabilityModel.findOne({
      spaceId: space._id,
      date: input.date
    }).session(session);

    if (!availDoc) {
      availDoc = new VenueAvailabilityModel({
        venueId: venue._id,
        spaceId: space._id,
        partnerId: partner._id,
        date: input.date,
        slots: []
      });
    }

    // Check against existing Booked or OfflineBlocked slots (including FULL_DAY overlap)
    for (const requestedCode of uniqueSlotCodes) {
      const overlaps = getOverlappingSlotCodes(requestedCode);
      const conflict = availDoc.slots.find(
        (s) =>
          overlaps.includes(s.slotCode) &&
          (s.status === 'Booked' || s.status === 'OfflineBlocked')
      );
      if (conflict) {
        throw new AppError(
          409,
          conflict.status === 'Booked' ? 'SLOT_ALREADY_BOOKED' : 'SLOT_ALREADY_BLOCKED',
          `Cannot block '${requestedCode}' on ${input.date}: overlapping slot '${conflict.slotCode}' is already '${conflict.status}'.`
        );
      }
    }

    const [block] = await VenueOfflineBlockModel.create(
      [
        {
          partnerId: partner._id,
          venueId: venue._id,
          spaceId: space._id,
          date: input.date,
          slotCodes: uniqueSlotCodes,
          blockType: input.blockType,
          referenceName: input.referenceName,
          referencePhone: input.referencePhone,
          notes: input.notes,
          status: 'Active',
          createdBy: new Types.ObjectId(userId)
        }
      ],
      { session }
    );

    for (const code of uniqueSlotCodes) {
      const cfg = space.defaultSlots.find((s) => s.slotCode === code)!;
      const existingIdx = availDoc.slots.findIndex((s) => s.slotCode === code);
      const entry = {
        slotCode: code,
        startTime: cfg.startTime,
        endTime: cfg.endTime,
        status: 'OfflineBlocked' as const,
        bookingRequestId: null,
        offlineBlockId: block._id,
        note: input.notes || `${input.blockType}${input.referenceName ? ` (${input.referenceName})` : ''}`,
        updatedAt: new Date()
      };
      if (existingIdx >= 0) {
        availDoc.slots[existingIdx] = entry;
      } else {
        availDoc.slots.push(entry);
      }
    }

    await availDoc.save({ session });
    return { ...block.toObject(), id: block._id.toString() };
  });
}

export async function listPartnerOfflineBlocks(partner: IVenuePartner, venueId: string) {
  const venue = await assertPartnerVenueOwnership(venueId, partner._id);
  const blocks = await VenueOfflineBlockModel.find({
    venueId: venue._id,
    partnerId: partner._id
  })
    .sort({ date: -1, createdAt: -1 })
    .populate('spaceId', 'name')
    .lean();

  return blocks.map((b) => ({ ...b, id: b._id.toString() }));
}

export async function releasePartnerOfflineBlock(
  partner: IVenuePartner,
  userId: string,
  venueId: string,
  blockId: string
) {
  const venue = await assertPartnerVenueOwnership(venueId, partner._id);
  if (!mongoose.Types.ObjectId.isValid(blockId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid blockId.');
  }

  return runInTransaction(async (session) => {
    const block = await VenueOfflineBlockModel.findOne({
      _id: blockId,
      venueId: venue._id,
      partnerId: partner._id
    }).session(session);

    if (!block) {
      throw new AppError(404, 'OFFLINE_BLOCK_NOT_FOUND', 'Offline block not found.');
    }

    if (block.status === 'Released') {
      throw new AppError(409, 'ALREADY_RELEASED', 'Offline block has already been released.');
    }

    block.status = 'Released';
    block.releasedAt = new Date();
    block.releasedBy = new Types.ObjectId(userId);
    await block.save({ session });

    const availDoc = await VenueAvailabilityModel.findOne({
      spaceId: block.spaceId,
      date: block.date
    }).session(session);

    if (availDoc) {
      for (const slot of availDoc.slots) {
        if (slot.offlineBlockId?.toString() === block._id.toString()) {
          slot.status = 'Available';
          slot.offlineBlockId = null;
          slot.note = 'Offline block released.';
          slot.updatedAt = new Date();
        }
      }
      await availDoc.save({ session });
    }

    return { ...block.toObject(), id: block._id.toString() };
  });
}

export async function listPartnerBookingRequests(
  partner: IVenuePartner,
  query: {
    venueId?: string;
    spaceId?: string;
    status?: string;
    followUpRequired?: boolean;
    page?: number;
    limit?: number;
  }
) {
  const filter: Record<string, unknown> = { partnerId: partner._id };

  if (query.venueId) {
    if (!mongoose.Types.ObjectId.isValid(query.venueId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid venueId.');
    }
    filter.venueId = new Types.ObjectId(query.venueId);
  }
  if (query.spaceId) {
    if (!mongoose.Types.ObjectId.isValid(query.spaceId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid spaceId.');
    }
    filter.spaceId = new Types.ObjectId(query.spaceId);
  }
  if (query.status) filter.status = query.status;
  if (query.followUpRequired !== undefined) filter.followUpRequired = query.followUpRequired;

  const { page, limit, skip } = parsePagination(query, 50);

  const [docs, total] = await Promise.all([
    VenueBookingRequestModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('venueId', 'name address')
      .populate('spaceId', 'name spaceType capacity pricing')
      .lean(),
    VenueBookingRequestModel.countDocuments(filter)
  ]);

  return {
    items: docs.map((d) => ({ ...d, id: d._id.toString() })),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  };
}

export async function managePartnerBookingRequest(
  partner: IVenuePartner,
  userId: string,
  requestId: string,
  input: {
    action: 'accept' | 'reject' | 'follow_up' | 'cancel';
    reason?: string;
    partnerResponseNote?: string;
    followUpRequired?: boolean;
    followUpNote?: string;
  }
) {
  if (!mongoose.Types.ObjectId.isValid(requestId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid requestId.');
  }

  if (input.action === 'accept' && partner.verificationStatus !== 'Approved') {
    throw new AppError(
      403,
      'PARTNER_NOT_APPROVED',
      'Partner account must be Approved before accepting booking requests.'
    );
  }

  return runInTransaction(async (session) => {
    const request = await VenueBookingRequestModel.findById(requestId).session(session);
    if (!request) {
      throw new AppError(404, 'REQUEST_NOT_FOUND', 'Booking request not found.');
    }

    if (!request.partnerId.equals(partner._id)) {
      throw new AppError(
        403,
        'FORBIDDEN',
        'You do not have permission to manage another partner’s booking requests.'
      );
    }

    if (input.action === 'follow_up') {
      request.followUpRequired = Boolean(input.followUpRequired);
      if (input.followUpNote !== undefined) {
        request.followUpNote = input.followUpNote;
      }
      await request.save({ session });
      return { ...request.toObject(), id: request._id.toString() };
    }

    if (input.action === 'reject') {
      if (request.status !== 'Pending') {
        throw new AppError(
          409,
          'INVALID_STATUS_TRANSITION',
          `Only Pending requests can be rejected (current status: '${request.status}').`
        );
      }
      request.status = 'Rejected';
      request.rejectionReason = input.reason;
      if (input.partnerResponseNote) request.partnerResponseNote = input.partnerResponseNote;
      request.followUpRequired = false;
      request.statusHistory.push({
        fromStatus: 'Pending',
        toStatus: 'Rejected',
        changedBy: new Types.ObjectId(userId),
        changedByRole: 'partner',
        reason: input.reason,
        timestamp: new Date()
      });
      await request.save({ session });
      return { ...request.toObject(), id: request._id.toString() };
    }

    if (input.action === 'cancel') {
      if (request.status === 'Rejected' || request.status === 'Cancelled') {
        throw new AppError(
          409,
          'INVALID_STATUS_TRANSITION',
          `Cannot cancel a request with status '${request.status}'.`
        );
      }
      const prevStatus = request.status;
      request.status = 'Cancelled';
      request.cancellationReason = input.reason || 'Cancelled by venue partner.';
      request.statusHistory.push({
        fromStatus: prevStatus,
        toStatus: 'Cancelled',
        changedBy: new Types.ObjectId(userId),
        changedByRole: 'partner',
        reason: request.cancellationReason,
        timestamp: new Date()
      });
      await request.save({ session });

      if (prevStatus === 'Accepted') {
        const availDoc = await VenueAvailabilityModel.findOne({
          spaceId: request.spaceId,
          date: request.eventDate
        }).session(session);
        if (availDoc) {
          for (const slot of availDoc.slots) {
            if (
              slot.slotCode === request.slotCode &&
              slot.bookingRequestId?.toString() === request._id.toString()
            ) {
              slot.status = 'Available';
              slot.bookingRequestId = null;
              slot.note = 'Released after partner cancellation.';
              slot.updatedAt = new Date();
            }
          }
          await availDoc.save({ session });
        }
      }
      return { ...request.toObject(), id: request._id.toString() };
    }

    // action === 'accept'
    if (request.status !== 'Pending') {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Only Pending requests can be accepted (current status: '${request.status}').`
      );
    }

    const space = await VenueSpaceModel.findById(request.spaceId).session(session);
    if (!space || !space.isActive) {
      throw new AppError(409, 'SPACE_INACTIVE', 'This venue space is no longer active.');
    }

    const venue = await VenueModel.findById(request.venueId).session(session);
    if (!venue || venue.approvalStatus !== 'Approved') {
      throw new AppError(
        403,
        'VENUE_NOT_APPROVED',
        'Bookings can only be accepted for Approved venues.'
      );
    }

    let availDoc = await VenueAvailabilityModel.findOne({
      spaceId: request.spaceId,
      date: request.eventDate
    }).session(session);

    if (!availDoc) {
      availDoc = new VenueAvailabilityModel({
        venueId: request.venueId,
        spaceId: request.spaceId,
        partnerId: partner._id,
        date: request.eventDate,
        slots: []
      });
    }

    const overlappingCodes = getOverlappingSlotCodes(request.slotCode);
    const conflict = availDoc.slots.find(
      (s) => overlappingCodes.includes(s.slotCode) && s.status !== 'Available'
    );

    if (conflict) {
      throw new AppError(
        409,
        'SLOT_UNAVAILABLE',
        `Cannot accept request: '${conflict.slotCode}' on ${request.eventDate} is currently '${conflict.status}'.`
      );
    }

    // Also guard against any already-Accepted overlapping booking request in DB
    const acceptedConflict = await VenueBookingRequestModel.findOne({
      _id: { $ne: request._id },
      spaceId: request.spaceId,
      eventDate: request.eventDate,
      slotCode: { $in: overlappingCodes },
      status: 'Accepted'
    }).session(session);

    if (acceptedConflict) {
      throw new AppError(
        409,
        'SLOT_UNAVAILABLE',
        `Cannot accept request: another booking (${acceptedConflict.requestNumber}) is already confirmed for an overlapping slot.`
      );
    }

    const existingSlotIdx = availDoc.slots.findIndex((s) => s.slotCode === request.slotCode);
    const bookedSlotEntry = {
      slotCode: request.slotCode,
      startTime: request.slotTimeRange.startTime,
      endTime: request.slotTimeRange.endTime,
      status: 'Booked' as const,
      bookingRequestId: request._id,
      offlineBlockId: null,
      note: `Booked (${request.requestNumber})`,
      updatedAt: new Date()
    };

    if (existingSlotIdx >= 0) {
      availDoc.slots[existingSlotIdx] = bookedSlotEntry;
    } else {
      availDoc.slots.push(bookedSlotEntry);
    }
    await availDoc.save({ session });

    request.status = 'Accepted';
    request.followUpRequired = false;
    if (input.partnerResponseNote) request.partnerResponseNote = input.partnerResponseNote;
    request.statusHistory.push({
      fromStatus: 'Pending',
      toStatus: 'Accepted',
      changedBy: new Types.ObjectId(userId),
      changedByRole: 'partner',
      reason: input.partnerResponseNote || 'Booking request accepted by venue partner.',
      timestamp: new Date()
    });
    await request.save({ session });

    // Auto-reject competing Pending requests for overlapping slots on the same space & date
    const competingPending = await VenueBookingRequestModel.find({
      _id: { $ne: request._id },
      spaceId: request.spaceId,
      eventDate: request.eventDate,
      slotCode: { $in: overlappingCodes },
      status: 'Pending'
    }).session(session);

    for (const competitor of competingPending) {
      competitor.status = 'Rejected';
      competitor.rejectionReason = 'Another booking was confirmed for this space and time slot.';
      competitor.statusHistory.push({
        fromStatus: 'Pending',
        toStatus: 'Rejected',
        changedBy: null,
        changedByRole: 'system',
        reason: competitor.rejectionReason,
        timestamp: new Date()
      });
      await competitor.save({ session });
    }

    return {
      ...request.toObject(),
      id: request._id.toString(),
      autoRejectedCompetingCount: competingPending.length
    };
  });
}
