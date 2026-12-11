import mongoose, { Types } from 'mongoose';
import { AuditTargetType } from '../../constants/enums';
import { AuditLogModel } from '../../models/AuditLog';
import { CityModel } from '../../models/City';
import { PlatformSettingModel } from '../../models/PlatformSetting';
import { VenueModel } from '../../models/Venue';
import { VenueBookingRequestModel } from '../../models/VenueBookingRequest';
import { VenueCategoryModel } from '../../models/VenueCategory';
import { VenuePartnerModel } from '../../models/VenuePartner';
import { AppError } from '../../utils/errors';
import { buildGeoPoint } from '../../utils/geo';
import { parsePagination, slugify } from '../../utils/serializers';

export interface AdminRequestContext {
  actorId: string;
  ipAddress?: string;
  userAgent?: string;
}

async function recordAuditLog(
  ctx: AdminRequestContext,
  params: {
    action: string;
    targetEntityType: AuditTargetType;
    targetEntityId: Types.ObjectId;
    reason?: string;
    beforeSnapshot?: Record<string, unknown>;
    afterSnapshot?: Record<string, unknown>;
  }
) {
  return AuditLogModel.create({
    actorId: new Types.ObjectId(ctx.actorId),
    actorRole: 'admin',
    action: params.action,
    targetEntityType: params.targetEntityType,
    targetEntityId: params.targetEntityId,
    reason: params.reason,
    beforeSnapshot: params.beforeSnapshot,
    afterSnapshot: params.afterSnapshot,
    ipAddress: ctx.ipAddress,
    userAgent: ctx.userAgent
  });
}

export async function getAdminOverviewStats() {
  const [
    totalPartners,
    pendingPartners,
    approvedPartners,
    totalVenues,
    pendingVenues,
    approvedVenues,
    totalBookings,
    pendingBookings,
    acceptedBookings,
    activeCities,
    activeCategories
  ] = await Promise.all([
    VenuePartnerModel.countDocuments(),
    VenuePartnerModel.countDocuments({ verificationStatus: 'Pending' }),
    VenuePartnerModel.countDocuments({ verificationStatus: 'Approved' }),
    VenueModel.countDocuments(),
    VenueModel.countDocuments({ approvalStatus: 'PendingReview' }),
    VenueModel.countDocuments({ approvalStatus: 'Approved' }),
    VenueBookingRequestModel.countDocuments(),
    VenueBookingRequestModel.countDocuments({ status: 'Pending' }),
    VenueBookingRequestModel.countDocuments({ status: 'Accepted' }),
    CityModel.countDocuments({ isActive: true }),
    VenueCategoryModel.countDocuments({ isActive: true })
  ]);

  return {
    partners: { total: totalPartners, pending: pendingPartners, approved: approvedPartners },
    venues: { total: totalVenues, pendingReview: pendingVenues, approved: approvedVenues },
    bookings: { total: totalBookings, pending: pendingBookings, accepted: acceptedBookings },
    taxonomy: { activeCities, activeCategories }
  };
}

export async function listAdminPartners(query: {
  verificationStatus?: string;
  city?: string;
  q?: string;
  page?: number;
  limit?: number;
}) {
  const filter: Record<string, unknown> = {};
  if (query.verificationStatus) filter.verificationStatus = query.verificationStatus;
  if (query.city) {
    filter['address.city'] = new RegExp(query.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { businessName: new RegExp(escaped, 'i') },
      { contactName: new RegExp(escaped, 'i') },
      { contactEmail: new RegExp(escaped, 'i') }
    ];
  }

  const { page, limit, skip } = parsePagination(query, 100);
  const [docs, total] = await Promise.all([
    VenuePartnerModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'name email status')
      .lean(),
    VenuePartnerModel.countDocuments(filter)
  ]);

  return {
    items: docs.map((d) => ({ ...d, id: d._id.toString() })),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) }
  };
}

export async function manageAdminPartner(
  ctx: AdminRequestContext,
  partnerId: string,
  input: {
    action: 'approve' | 'reject' | 'pause' | 'edit';
    reason?: string;
    updates?: Record<string, unknown>;
  }
) {
  if (!mongoose.Types.ObjectId.isValid(partnerId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid partnerId.');
  }

  const partner = await VenuePartnerModel.findById(partnerId);
  if (!partner) {
    throw new AppError(404, 'PARTNER_NOT_FOUND', 'Venue partner not found.');
  }

  const beforeSnapshot = {
    verificationStatus: partner.verificationStatus,
    businessName: partner.businessName,
    contactName: partner.contactName,
    contactEmail: partner.contactEmail,
    contactPhone: partner.contactPhone
  };

  if (input.updates) {
    if (input.updates.businessName !== undefined) partner.businessName = input.updates.businessName as string;
    if (input.updates.contactName !== undefined) partner.contactName = input.updates.contactName as string;
    if (input.updates.contactEmail !== undefined) partner.contactEmail = input.updates.contactEmail as string;
    if (input.updates.contactPhone !== undefined) partner.contactPhone = input.updates.contactPhone as string;
    if (input.updates.description !== undefined) partner.description = input.updates.description as string;
  }

  let auditAction = 'PARTNER_EDITED';
  if (input.action === 'approve') {
    partner.verificationStatus = 'Approved';
    partner.verifiedAt = new Date();
    partner.verifiedBy = new Types.ObjectId(ctx.actorId);
    partner.rejectionReason = undefined;
    partner.pauseReason = undefined;
    auditAction = 'PARTNER_APPROVED';
  } else if (input.action === 'reject') {
    partner.verificationStatus = 'Rejected';
    partner.rejectionReason = input.reason;
    auditAction = 'PARTNER_REJECTED';
  } else if (input.action === 'pause') {
    partner.verificationStatus = 'Paused';
    partner.pauseReason = input.reason;
    auditAction = 'PARTNER_PAUSED';
  }

  await partner.save();

  const auditLog = await recordAuditLog(ctx, {
    action: auditAction,
    targetEntityType: 'VenuePartner',
    targetEntityId: partner._id,
    reason: input.reason,
    beforeSnapshot,
    afterSnapshot: {
      verificationStatus: partner.verificationStatus,
      businessName: partner.businessName,
      contactName: partner.contactName,
      contactEmail: partner.contactEmail,
      contactPhone: partner.contactPhone
    }
  });

  return {
    partner: { ...partner.toObject(), id: partner._id.toString() },
    auditLogId: auditLog._id.toString()
  };
}

export async function listAdminVenues(query: {
  approvalStatus?: string;
  cityId?: string;
  partnerId?: string;
  venueType?: string;
  isPublished?: boolean;
  q?: string;
  page?: number;
  limit?: number;
}) {
  const filter: Record<string, unknown> = {};
  if (query.approvalStatus) filter.approvalStatus = query.approvalStatus;
  if (query.isPublished !== undefined) filter.isPublished = query.isPublished;
  if (query.cityId) {
    if (!mongoose.Types.ObjectId.isValid(query.cityId)) throw new AppError(400, 'INVALID_ID', 'Invalid cityId.');
    filter['address.cityId'] = new Types.ObjectId(query.cityId);
  }
  if (query.partnerId) {
    if (!mongoose.Types.ObjectId.isValid(query.partnerId)) throw new AppError(400, 'INVALID_ID', 'Invalid partnerId.');
    filter.partnerId = new Types.ObjectId(query.partnerId);
  }
  if (query.venueType) {
    if (mongoose.Types.ObjectId.isValid(query.venueType)) {
      filter.venueType = new Types.ObjectId(query.venueType);
    } else {
      filter.venueTypeSlug = query.venueType.toLowerCase();
    }
  }
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: new RegExp(escaped, 'i') },
      { 'address.cityName': new RegExp(escaped, 'i') }
    ];
  }

  const { page, limit, skip } = parsePagination(query, 100);
  const [docs, total] = await Promise.all([
    VenueModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('partnerId', 'businessName verificationStatus contactEmail contactPhone')
      .populate('venueType', 'name slug')
      .lean(),
    VenueModel.countDocuments(filter)
  ]);

  return {
    items: docs.map((d) => ({ ...d, id: d._id.toString() })),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) }
  };
}

export async function manageAdminVenue(
  ctx: AdminRequestContext,
  venueId: string,
  input: {
    action: 'approve' | 'reject' | 'pause' | 'edit';
    reason?: string;
    isPublished?: boolean;
    updates?: Record<string, unknown>;
  }
) {
  if (!mongoose.Types.ObjectId.isValid(venueId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid venueId.');
  }

  const venue = await VenueModel.findById(venueId);
  if (!venue) {
    throw new AppError(404, 'VENUE_NOT_FOUND', 'Venue not found.');
  }

  const beforeSnapshot = {
    approvalStatus: venue.approvalStatus,
    isPublished: venue.isPublished,
    name: venue.name,
    startingPrice: venue.pricingGuidance.startingPrice
  };

  if (input.updates) {
    if (input.updates.name !== undefined) venue.name = input.updates.name as string;
    if (input.updates.description !== undefined) venue.description = input.updates.description as string;
    if (input.updates.facilities !== undefined) venue.facilities = input.updates.facilities as string[];
    if (input.updates.pricingGuidance !== undefined) {
      venue.pricingGuidance = input.updates.pricingGuidance as typeof venue.pricingGuidance;
    }
  }

  let auditAction = 'VENUE_EDITED';
  if (input.action === 'approve') {
    venue.approvalStatus = 'Approved';
    venue.isPublished = input.isPublished ?? true;
    venue.reviewedBy = new Types.ObjectId(ctx.actorId);
    venue.reviewedAt = new Date();
    venue.rejectionReason = undefined;
    venue.pauseReason = undefined;
    auditAction = 'VENUE_APPROVED';
  } else if (input.action === 'reject') {
    venue.approvalStatus = 'Rejected';
    venue.isPublished = false;
    venue.rejectionReason = input.reason;
    venue.reviewedBy = new Types.ObjectId(ctx.actorId);
    venue.reviewedAt = new Date();
    auditAction = 'VENUE_REJECTED';
  } else if (input.action === 'pause') {
    venue.approvalStatus = 'Paused';
    venue.isPublished = false;
    venue.pauseReason = input.reason;
    venue.reviewedBy = new Types.ObjectId(ctx.actorId);
    venue.reviewedAt = new Date();
    auditAction = 'VENUE_PAUSED';
  } else if (input.isPublished !== undefined) {
    venue.isPublished = input.isPublished;
  }

  await venue.save();

  const auditLog = await recordAuditLog(ctx, {
    action: auditAction,
    targetEntityType: 'Venue',
    targetEntityId: venue._id,
    reason: input.reason,
    beforeSnapshot,
    afterSnapshot: {
      approvalStatus: venue.approvalStatus,
      isPublished: venue.isPublished,
      name: venue.name,
      startingPrice: venue.pricingGuidance.startingPrice
    }
  });

  return {
    venue: { ...venue.toObject(), id: venue._id.toString() },
    auditLogId: auditLog._id.toString()
  };
}

export async function listAdminBookingRequests(query: {
  venueId?: string;
  partnerId?: string;
  city?: string;
  cityId?: string;
  eventDate?: string;
  eventDateFrom?: string;
  eventDateTo?: string;
  status?: string;
  q?: string;
  page?: number;
  limit?: number;
}) {
  const filter: Record<string, unknown> = {};

  if (query.venueId) {
    if (!mongoose.Types.ObjectId.isValid(query.venueId)) throw new AppError(400, 'INVALID_ID', 'Invalid venueId.');
    filter.venueId = new Types.ObjectId(query.venueId);
  }
  if (query.partnerId) {
    if (!mongoose.Types.ObjectId.isValid(query.partnerId)) throw new AppError(400, 'INVALID_ID', 'Invalid partnerId.');
    filter.partnerId = new Types.ObjectId(query.partnerId);
  }
  if (query.status) filter.status = query.status;

  if (query.eventDate) {
    filter.eventDate = query.eventDate;
  } else if (query.eventDateFrom || query.eventDateTo) {
    const dateRange: Record<string, string> = {};
    if (query.eventDateFrom) dateRange.$gte = query.eventDateFrom;
    if (query.eventDateTo) dateRange.$lte = query.eventDateTo;
    filter.eventDate = dateRange;
  }

  if (query.cityId || query.city) {
    const venueMatch: Record<string, unknown> = {};
    if (query.cityId) {
      if (!mongoose.Types.ObjectId.isValid(query.cityId)) throw new AppError(400, 'INVALID_ID', 'Invalid cityId.');
      venueMatch['address.cityId'] = new Types.ObjectId(query.cityId);
    } else if (query.city) {
      venueMatch['address.cityName'] = new RegExp(
        query.city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i'
      );
    }
    const matchingVenues = await VenueModel.find(venueMatch).select('_id').lean();
    const venueIds = matchingVenues.map((v) => v._id);
    if (filter.venueId) {
      if (!venueIds.some((id) => id.equals(filter.venueId as Types.ObjectId))) {
        return { items: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } };
      }
    } else {
      filter.venueId = { $in: venueIds };
    }
  }

  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { requestNumber: new RegExp(escaped, 'i') },
      { 'customerContact.name': new RegExp(escaped, 'i') },
      { 'customerContact.email': new RegExp(escaped, 'i') }
    ];
  }

  const { page, limit, skip } = parsePagination(query, 100);
  const [docs, total] = await Promise.all([
    VenueBookingRequestModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('venueId', 'name address')
      .populate('spaceId', 'name spaceType')
      .populate('partnerId', 'businessName')
      .lean(),
    VenueBookingRequestModel.countDocuments(filter)
  ]);

  return {
    items: docs.map((d) => ({ ...d, id: d._id.toString() })),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) }
  };
}

export async function listAllCategories() {
  return VenueCategoryModel.find().sort({ sortOrder: 1, name: 1 }).lean();
}

export async function createCategory(
  ctx: AdminRequestContext,
  input: { name: string; description?: string; isActive: boolean; sortOrder: number }
) {
  const slug = slugify(input.name);
  const category = await VenueCategoryModel.create({
    name: input.name,
    slug,
    description: input.description,
    isActive: input.isActive,
    sortOrder: input.sortOrder
  });
  await recordAuditLog(ctx, {
    action: 'CATEGORY_CREATED',
    targetEntityType: 'VenueCategory',
    targetEntityId: category._id,
    afterSnapshot: { name: category.name, slug: category.slug, isActive: category.isActive }
  });
  return category;
}

export async function updateCategory(
  ctx: AdminRequestContext,
  categoryId: string,
  updates: Record<string, unknown>
) {
  if (!mongoose.Types.ObjectId.isValid(categoryId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid categoryId.');
  }
  const category = await VenueCategoryModel.findById(categoryId);
  if (!category) throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');

  const before = { name: category.name, isActive: category.isActive, sortOrder: category.sortOrder };
  if (updates.name !== undefined) {
    category.name = updates.name as string;
    category.slug = slugify(category.name);
  }
  if (updates.description !== undefined) category.description = updates.description as string;
  if (updates.isActive !== undefined) category.isActive = Boolean(updates.isActive);
  if (updates.sortOrder !== undefined) category.sortOrder = Number(updates.sortOrder);
  await category.save();

  await recordAuditLog(ctx, {
    action: 'CATEGORY_UPDATED',
    targetEntityType: 'VenueCategory',
    targetEntityId: category._id,
    beforeSnapshot: before,
    afterSnapshot: { name: category.name, isActive: category.isActive, sortOrder: category.sortOrder }
  });
  return category;
}

export async function listAllCities() {
  return CityModel.find().sort({ sortOrder: 1, name: 1 }).lean();
}

export async function createCity(
  ctx: AdminRequestContext,
  input: {
    name: string;
    state: string;
    country: string;
    centerLocation: { coordinates: [number, number] };
    isActive: boolean;
    sortOrder: number;
  }
) {
  const slug = slugify(input.name);
  const city = await CityModel.create({
    name: input.name,
    slug,
    state: input.state,
    country: input.country,
    centerLocation: buildGeoPoint(
      input.centerLocation.coordinates[0],
      input.centerLocation.coordinates[1]
    ),
    isActive: input.isActive,
    sortOrder: input.sortOrder
  });

  await recordAuditLog(ctx, {
    action: 'CITY_CREATED',
    targetEntityType: 'City',
    targetEntityId: city._id,
    afterSnapshot: { name: city.name, state: city.state, isActive: city.isActive }
  });
  return city;
}

export async function updateCity(
  ctx: AdminRequestContext,
  cityId: string,
  updates: Record<string, unknown>
) {
  if (!mongoose.Types.ObjectId.isValid(cityId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid cityId.');
  }
  const city = await CityModel.findById(cityId);
  if (!city) throw new AppError(404, 'CITY_NOT_FOUND', 'City not found.');

  const before = { name: city.name, isActive: city.isActive, sortOrder: city.sortOrder };
  if (updates.name !== undefined) {
    city.name = updates.name as string;
    city.slug = slugify(city.name);
  }
  if (updates.state !== undefined) city.state = updates.state as string;
  if (updates.country !== undefined) city.country = updates.country as string;
  if (updates.centerLocation !== undefined) {
    const loc = updates.centerLocation as { coordinates: [number, number] };
    city.centerLocation = buildGeoPoint(loc.coordinates[0], loc.coordinates[1]);
  }
  if (updates.isActive !== undefined) city.isActive = Boolean(updates.isActive);
  if (updates.sortOrder !== undefined) city.sortOrder = Number(updates.sortOrder);
  await city.save();

  await recordAuditLog(ctx, {
    action: 'CITY_UPDATED',
    targetEntityType: 'City',
    targetEntityId: city._id,
    beforeSnapshot: before,
    afterSnapshot: { name: city.name, isActive: city.isActive, sortOrder: city.sortOrder }
  });
  return city;
}

export async function getAdminSettings() {
  const existing = await PlatformSettingModel.findOne({ key: 'global' }).lean();
  if (existing) {
    return existing;
  }
  const created = await PlatformSettingModel.create({ key: 'global' });
  return created.toObject();
}

export async function updateAdminSettings(
  ctx: AdminRequestContext,
  updates: Record<string, unknown>
) {
  let settings = await PlatformSettingModel.findOne({ key: 'global' });
  if (!settings) {
    settings = await PlatformSettingModel.create({ key: 'global' });
  }

  const before = {
    supportEmail: settings.supportEmail,
    supportPhone: settings.supportPhone,
    defaultCurrency: settings.defaultCurrency,
    maxAdvanceDays: settings.maxAdvanceDays
  };

  Object.assign(settings, updates, { updatedBy: new Types.ObjectId(ctx.actorId) });
  await settings.save();

  await recordAuditLog(ctx, {
    action: 'SETTINGS_UPDATED',
    targetEntityType: 'PlatformSetting',
    targetEntityId: settings._id,
    beforeSnapshot: before,
    afterSnapshot: {
      supportEmail: settings.supportEmail,
      supportPhone: settings.supportPhone,
      defaultCurrency: settings.defaultCurrency,
      maxAdvanceDays: settings.maxAdvanceDays
    }
  });

  return settings;
}

export async function listAuditLogs(query: {
  targetEntityType?: string;
  action?: string;
  page?: number;
  limit?: number;
}) {
  const filter: Record<string, unknown> = {};
  if (query.targetEntityType) filter.targetEntityType = query.targetEntityType;
  if (query.action) filter.action = query.action;

  const { page, limit, skip } = parsePagination(query, 100);
  const [docs, total] = await Promise.all([
    AuditLogModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('actorId', 'name email role')
      .lean(),
    AuditLogModel.countDocuments(filter)
  ]);

  return {
    items: docs.map((d) => ({ ...d, id: d._id.toString() })),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) }
  };
}
