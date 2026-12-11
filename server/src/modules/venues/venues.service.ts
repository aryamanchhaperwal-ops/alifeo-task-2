import mongoose, { PipelineStage, Types } from 'mongoose';
import { CityModel } from '../../models/City';
import { VenueModel } from '../../models/Venue';
import { VenueAvailabilityModel } from '../../models/VenueAvailability';
import { VenueCategoryModel } from '../../models/VenueCategory';
import { VenuePartnerModel } from '../../models/VenuePartner';
import { VenueSpaceModel } from '../../models/VenueSpace';
import { AppError } from '../../utils/errors';
import { validateCoordinates } from '../../utils/geo';
import { parsePagination } from '../../utils/serializers';
import {
  computeEffectiveSlots,
  expandDateRange,
  isDateOnOrAfterToday,
  isValidDateString
} from '../../utils/slots';

export interface ListVenuesInput {
  city?: string;
  cityId?: string;
  lat?: number;
  lng?: number;
  radiusKm: number;
  eventDate?: string;
  minGuests?: number;
  venueType?: string;
  priceMin?: number;
  priceMax?: number;
  facilities?: string[];
  q?: string;
  sort: 'relevance' | 'distance' | 'price_asc' | 'price_desc' | 'capacity_desc';
  page: number;
  limit: number;
}

async function resolveApprovedPartnerIds(): Promise<Types.ObjectId[]> {
  const approvedPartners = await VenuePartnerModel.find({ verificationStatus: 'Approved' })
    .select('_id')
    .lean();
  return approvedPartners.map((p) => p._id);
}

export async function discoverVenues(input: ListVenuesInput) {
  if (input.eventDate) {
    if (!isValidDateString(input.eventDate)) {
      throw new AppError(400, 'INVALID_DATE', 'eventDate must be a valid YYYY-MM-DD date.');
    }
    if (!isDateOnOrAfterToday(input.eventDate)) {
      throw new AppError(422, 'PAST_DATE', 'eventDate cannot be in the past.');
    }
  }

  const approvedPartnerIds = await resolveApprovedPartnerIds();
  if (approvedPartnerIds.length === 0) {
    return {
      items: [],
      meta: { page: input.page, limit: input.limit, total: 0, totalPages: 0 }
    };
  }

  const matchFilter: Record<string, unknown> = {
    approvalStatus: 'Approved',
    isPublished: true,
    partnerId: { $in: approvedPartnerIds }
  };

  if (input.cityId) {
    if (!mongoose.Types.ObjectId.isValid(input.cityId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid cityId.');
    }
    matchFilter['address.cityId'] = new Types.ObjectId(input.cityId);
  } else if (input.city) {
    const cityDoc = await CityModel.findOne({
      $or: [
        { slug: input.city.toLowerCase() },
        { name: new RegExp(`^${input.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
      ]
    })
      .select('_id')
      .lean();

    if (cityDoc) {
      matchFilter['address.cityId'] = cityDoc._id;
    } else {
      matchFilter['address.cityName'] = new RegExp(
        input.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i'
      );
    }
  }

  if (input.venueType) {
    if (mongoose.Types.ObjectId.isValid(input.venueType)) {
      matchFilter.venueType = new Types.ObjectId(input.venueType);
    } else {
      matchFilter.venueTypeSlug = input.venueType.toLowerCase();
    }
  }

  if (input.minGuests !== undefined) {
    matchFilter['capacity.maxGuests'] = { $gte: input.minGuests };
  }

  if (input.priceMin !== undefined || input.priceMax !== undefined) {
    const priceQuery: Record<string, number> = {};
    if (input.priceMin !== undefined) priceQuery.$gte = input.priceMin;
    if (input.priceMax !== undefined) priceQuery.$lte = input.priceMax;
    matchFilter['pricingGuidance.startingPrice'] = priceQuery;
  }

  if (input.facilities && input.facilities.length > 0) {
    matchFilter.facilities = { $all: input.facilities };
  }

  if (input.q) {
    const escaped = input.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    matchFilter.$or = [
      { name: new RegExp(escaped, 'i') },
      { description: new RegExp(escaped, 'i') },
      { 'address.cityName': new RegExp(escaped, 'i') },
      { eventTypes: new RegExp(escaped, 'i') }
    ];
  }

  // If eventDate is supplied, determine which venues have at least one active space with >= 1 available slot
  if (input.eventDate) {
    const activeSpaces = await VenueSpaceModel.find({
      isActive: true,
      partnerId: { $in: approvedPartnerIds },
      ...(input.minGuests ? { 'capacity.maxGuests': { $gte: input.minGuests } } : {})
    })
      .select('_id venueId defaultSlots')
      .lean();

    const spaceIds = activeSpaces.map((s) => s._id);
    const availDocs = await VenueAvailabilityModel.find({
      spaceId: { $in: spaceIds },
      date: input.eventDate
    })
      .select('spaceId slots')
      .lean();

    const availMap = new Map<string, (typeof availDocs)[number]['slots']>();
    for (const doc of availDocs) {
      availMap.set(doc.spaceId.toString(), doc.slots);
    }

    const availableVenueIds = new Set<string>();
    for (const space of activeSpaces) {
      const stored = availMap.get(space._id.toString()) ?? [];
      const effective = computeEffectiveSlots(space.defaultSlots, stored);
      if (effective.some((slot) => slot.available)) {
        availableVenueIds.add(space.venueId.toString());
      }
    }

    matchFilter._id = {
      $in: Array.from(availableVenueIds).map((id) => new Types.ObjectId(id))
    };
  }

  const { page, limit, skip } = parsePagination(input, 50);

  const pipeline: PipelineStage[] = [];
  const hasCoords = input.lat !== undefined && input.lng !== undefined;

  if (hasCoords) {
    const [lng, lat] = validateCoordinates(input.lng!, input.lat!);
    pipeline.push({
      $geoNear: {
        near: { type: 'Point', coordinates: [lng, lat] },
        distanceField: 'distanceMeters',
        maxDistance: input.radiusKm * 1000,
        spherical: true,
        query: matchFilter
      }
    });
  } else {
    pipeline.push({ $match: matchFilter });
  }

  // Sort stage
  let sortStage: Record<string, 1 | -1> = { createdAt: -1 };
  if (input.sort === 'distance' && hasCoords) {
    sortStage = { distanceMeters: 1 };
  } else if (input.sort === 'price_asc') {
    sortStage = { 'pricingGuidance.startingPrice': 1, createdAt: -1 };
  } else if (input.sort === 'price_desc') {
    sortStage = { 'pricingGuidance.startingPrice': -1, createdAt: -1 };
  } else if (input.sort === 'capacity_desc') {
    sortStage = { 'capacity.maxGuests': -1, createdAt: -1 };
  } else if (hasCoords) {
    sortStage = { distanceMeters: 1, createdAt: -1 };
  }

  pipeline.push({ $sort: sortStage });

  pipeline.push({
    $facet: {
      items: [{ $skip: skip }, { $limit: limit }],
      totalCount: [{ $count: 'count' }]
    }
  });

  const [aggResult] = await VenueModel.aggregate(pipeline);
  const rawItems = aggResult?.items ?? [];
  const total: number = aggResult?.totalCount?.[0]?.count ?? 0;

  // Populate venueType category names cleanly
  const categoryIds = Array.from(new Set(rawItems.map((v: { venueType: Types.ObjectId }) => v.venueType?.toString()).filter(Boolean)));
  const categories = await VenueCategoryModel.find({ _id: { $in: categoryIds } })
    .select('name slug')
    .lean();
  const catMap = new Map(categories.map((c) => [c._id.toString(), { id: c._id.toString(), name: c.name, slug: c.slug }]));

  const items = rawItems.map((v: Record<string, unknown> & { _id: Types.ObjectId; venueType?: Types.ObjectId; photos?: Array<{ url: string; caption?: string; order: number }>; distanceMeters?: number }) => {
    const sortedPhotos = [...(v.photos ?? [])].sort((a, b) => a.order - b.order);
    return {
      id: v._id.toString(),
      name: v.name,
      slug: v.slug,
      venueType: v.venueType ? catMap.get(v.venueType.toString()) ?? null : null,
      eventTypes: v.eventTypes,
      address: v.address,
      location: v.location,
      distanceKm:
        typeof v.distanceMeters === 'number'
          ? Math.round((v.distanceMeters / 1000) * 10) / 10
          : null,
      capacity: v.capacity,
      pricingGuidance: v.pricingGuidance,
      facilities: v.facilities,
      coverPhoto: sortedPhotos[0]
        ? { url: sortedPhotos[0].url, caption: sortedPhotos[0].caption }
        : null,
      photosCount: sortedPhotos.length,
      hasAvailabilityOnDate: input.eventDate ? true : undefined
    };
  });

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  };
}

export async function getPublicVenueDetails(venueIdOrSlug: string) {
  const query = mongoose.Types.ObjectId.isValid(venueIdOrSlug)
    ? { _id: venueIdOrSlug }
    : { slug: venueIdOrSlug.toLowerCase() };

  const venue = await VenueModel.findOne({
    ...query,
    approvalStatus: 'Approved',
    isPublished: true
  })
    .populate('venueType', 'name slug')
    .lean();

  if (!venue) {
    throw new AppError(404, 'VENUE_NOT_FOUND', 'Venue not found or currently unavailable.');
  }

  const partner = await VenuePartnerModel.findById(venue.partnerId)
    .select('businessName verificationStatus')
    .lean();

  if (!partner || partner.verificationStatus !== 'Approved') {
    throw new AppError(404, 'VENUE_NOT_FOUND', 'Venue not found or currently unavailable.');
  }

  const spaces = await VenueSpaceModel.find({
    venueId: venue._id,
    isActive: true
  })
    .sort({ createdAt: 1 })
    .lean();

  const sortedPhotos = [...(venue.photos ?? [])]
    .sort((a, b) => a.order - b.order)
    .map((p) => ({
      id: p._id.toString(),
      url: p.url,
      caption: p.caption,
      order: p.order
    }));

  return {
    id: venue._id.toString(),
    name: venue.name,
    slug: venue.slug,
    description: venue.description,
    partner: {
      id: partner._id.toString(),
      businessName: partner.businessName
    },
    venueType: venue.venueType,
    eventTypes: venue.eventTypes,
    address: venue.address,
    location: venue.location,
    capacity: venue.capacity,
    pricingGuidance: venue.pricingGuidance,
    facilities: venue.facilities,
    photos: sortedPhotos,
    timezone: venue.timezone,
    spaces: spaces.map((s) => ({
      id: s._id.toString(),
      name: s.name,
      description: s.description,
      spaceType: s.spaceType,
      capacity: s.capacity,
      pricing: s.pricing,
      facilities: s.facilities,
      defaultSlots: s.defaultSlots.filter((sl) => sl.isEnabled)
    }))
  };
}

export async function getPublicVenueAvailability(
  venueIdOrSlug: string,
  params: { startDate: string; endDate?: string; spaceId?: string }
) {
  const venueQuery = mongoose.Types.ObjectId.isValid(venueIdOrSlug)
    ? { _id: venueIdOrSlug }
    : { slug: venueIdOrSlug.toLowerCase() };

  const venue = await VenueModel.findOne({
    ...venueQuery,
    approvalStatus: 'Approved',
    isPublished: true
  }).lean();

  if (!venue) {
    throw new AppError(404, 'VENUE_NOT_FOUND', 'Venue not found or unavailable.');
  }

  const startDate = params.startDate;
  const endDate = params.endDate ?? params.startDate;

  if (!isDateOnOrAfterToday(startDate, venue.timezone)) {
    throw new AppError(422, 'PAST_DATE', 'Cannot query availability for past dates.');
  }

  const dates = expandDateRange(startDate, endDate, 31);

  const spaceFilter: Record<string, unknown> = { venueId: venue._id, isActive: true };
  if (params.spaceId) {
    if (!mongoose.Types.ObjectId.isValid(params.spaceId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid spaceId.');
    }
    spaceFilter._id = new Types.ObjectId(params.spaceId);
  }

  const spaces = await VenueSpaceModel.find(spaceFilter).sort({ createdAt: 1 }).lean();
  if (spaces.length === 0) {
    throw new AppError(404, 'SPACE_NOT_FOUND', 'No active venue spaces found.');
  }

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
    endDate,
    spaces: spaces.map((space) => ({
      spaceId: space._id.toString(),
      spaceName: space.name,
      capacity: space.capacity,
      dates: dates.map((date) => {
        const stored = availLookup.get(`${space._id.toString()}::${date}`) ?? [];
        const effective = computeEffectiveSlots(space.defaultSlots, stored);
        return {
          date,
          slots: effective.map((slot) => ({
            slotCode: slot.slotCode,
            label: slot.label,
            startTime: slot.startTime,
            endTime: slot.endTime,
            priceOverride: slot.priceOverride,
            available: slot.available,
            status: slot.available ? 'Available' : 'Unavailable'
          }))
        };
      })
    }))
  };
}
