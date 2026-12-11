import crypto from 'crypto';
import mongoose, { Types } from 'mongoose';
import { BookingStatus, SlotCode } from '../../constants/enums';
import { PlatformSettingModel } from '../../models/PlatformSetting';
import { VenueModel } from '../../models/Venue';
import { VenueAvailabilityModel } from '../../models/VenueAvailability';
import { VenueBookingRequestModel } from '../../models/VenueBookingRequest';
import { VenuePartnerModel } from '../../models/VenuePartner';
import { VenueSpaceModel } from '../../models/VenueSpace';
import { AppError, isMongoDuplicateKeyError } from '../../utils/errors';
import { parsePagination } from '../../utils/serializers';
import {
  computeEffectiveSlots,
  getTodayInTimezone,
  isDateOnOrAfterToday,
  isValidDateString
} from '../../utils/slots';
import { runInTransaction } from '../../utils/transactions';

function generateRequestNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `ALF-${datePart}-${randomPart}`;
}

function getNextStepGuidance(status: BookingStatus): string {
  switch (status) {
    case 'Pending':
      return 'Awaiting venue partner review. Your slot is not confirmed until the partner accepts this request.';
    case 'Accepted':
      return 'Confirmed by the venue partner. Coordinate event arrangements and deposit terms directly with the venue contact.';
    case 'Rejected':
      return 'This request was declined by the venue partner. You can explore other available spaces or dates.';
    case 'Cancelled':
      return 'This booking request was cancelled and is no longer active.';
  }
}

export async function createBookingRequest(
  customerId: string,
  input: {
    venueId: string;
    spaceId: string;
    eventDate: string;
    slotCode: SlotCode;
    eventType: string;
    estimatedGuestCount: number;
    customerContact: { name: string; email: string; phone: string };
    customerMessage?: string;
  }
) {
  if (!mongoose.Types.ObjectId.isValid(input.venueId) || !mongoose.Types.ObjectId.isValid(input.spaceId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid venueId or spaceId.');
  }

  if (!isValidDateString(input.eventDate)) {
    throw new AppError(400, 'INVALID_DATE', 'eventDate must be a valid YYYY-MM-DD date.');
  }

  const venue = await VenueModel.findOne({
    _id: input.venueId,
    approvalStatus: 'Approved',
    isPublished: true
  }).lean();

  if (!venue) {
    throw new AppError(404, 'VENUE_NOT_FOUND', 'Venue not found or not currently accepting requests.');
  }

  const partner = await VenuePartnerModel.findById(venue.partnerId).lean();
  if (!partner || partner.verificationStatus !== 'Approved') {
    throw new AppError(404, 'VENUE_NOT_FOUND', 'Venue partner is not currently active.');
  }

  const space = await VenueSpaceModel.findOne({
    _id: input.spaceId,
    venueId: venue._id,
    isActive: true
  }).lean();

  if (!space) {
    throw new AppError(404, 'SPACE_NOT_FOUND', 'Selected venue space was not found or is inactive.');
  }

  if (!isDateOnOrAfterToday(input.eventDate, venue.timezone)) {
    throw new AppError(422, 'PAST_DATE', 'Event date cannot be in the past.');
  }

  const settings = await PlatformSettingModel.findOne({ key: 'global' }).lean();
  const maxAdvanceDays = settings?.maxAdvanceDays ?? 540;
  const todayStr = getTodayInTimezone(venue.timezone);
  const diffDays = Math.round(
    (new Date(`${input.eventDate}T00:00:00Z`).getTime() - new Date(`${todayStr}T00:00:00Z`).getTime()) /
      (24 * 60 * 60 * 1000)
  );
  if (diffDays > maxAdvanceDays) {
    throw new AppError(
      422,
      'DATE_TOO_FAR',
      `Booking requests can only be submitted up to ${maxAdvanceDays} days in advance.`
    );
  }

  const slotConfig = space.defaultSlots.find((s) => s.slotCode === input.slotCode && s.isEnabled);
  if (!slotConfig) {
    throw new AppError(
      422,
      'SLOT_NOT_ENABLED',
      `Time slot '${input.slotCode}' is not offered for this venue space.`
    );
  }

  if (
    input.estimatedGuestCount < space.capacity.minGuests ||
    input.estimatedGuestCount > space.capacity.maxGuests
  ) {
    throw new AppError(
      422,
      'CAPACITY_OUT_OF_RANGE',
      `Estimated guest count must be between ${space.capacity.minGuests} and ${space.capacity.maxGuests} for ${space.name}.`
    );
  }

  // Server-side live availability recheck
  const availDoc = await VenueAvailabilityModel.findOne({
    spaceId: space._id,
    date: input.eventDate
  }).lean();

  const effectiveSlots = computeEffectiveSlots(space.defaultSlots, availDoc?.slots ?? []);
  const targetSlot = effectiveSlots.find((s) => s.slotCode === input.slotCode);

  if (!targetSlot || !targetSlot.available) {
    throw new AppError(
      409,
      'SLOT_UNAVAILABLE',
      `The ${slotConfig.label} slot on ${input.eventDate} for ${space.name} is currently unavailable (${targetSlot?.blockingReason ?? 'Blocked'}). Please choose another slot or date.`
    );
  }

  // Prevent duplicate pending request by the same customer for the exact same space/date/slot
  const existingDuplicate = await VenueBookingRequestModel.findOne({
    customerId: new Types.ObjectId(customerId),
    spaceId: space._id,
    eventDate: input.eventDate,
    slotCode: input.slotCode,
    status: 'Pending'
  }).lean();

  if (existingDuplicate) {
    throw new AppError(
      409,
      'DUPLICATE_PENDING_REQUEST',
      'You already have an active Pending booking request for this space, date, and time slot.'
    );
  }

  let created;
  try {
    created = await VenueBookingRequestModel.create({
      requestNumber: generateRequestNumber(),
      customerId: new Types.ObjectId(customerId),
      partnerId: venue.partnerId,
      venueId: venue._id,
      spaceId: space._id,
      eventDate: input.eventDate,
      slotCode: input.slotCode,
      slotTimeRange: {
        startTime: slotConfig.startTime,
        endTime: slotConfig.endTime
      },
      eventType: input.eventType,
      estimatedGuestCount: input.estimatedGuestCount,
      customerContact: input.customerContact,
      customerMessage: input.customerMessage,
      status: 'Pending',
      statusHistory: [
        {
          fromStatus: null,
          toStatus: 'Pending',
          changedBy: new Types.ObjectId(customerId),
          changedByRole: 'customer',
          reason: 'Booking request submitted by customer.',
          timestamp: new Date()
        }
      ]
    });
  } catch (err) {
    if (isMongoDuplicateKeyError(err)) {
      throw new AppError(
        409,
        'DUPLICATE_PENDING_REQUEST',
        'You already have an active Pending booking request for this space, date, and time slot.'
      );
    }
    throw err;
  }

  return {
    id: created._id.toString(),
    requestNumber: created.requestNumber,
    status: created.status,
    isConfirmedBooking: false,
    nextStepMessage: getNextStepGuidance('Pending'),
    venueId: venue._id.toString(),
    venueName: venue.name,
    spaceId: space._id.toString(),
    spaceName: space.name,
    eventDate: created.eventDate,
    slotCode: created.slotCode,
    slotTimeRange: created.slotTimeRange,
    eventType: created.eventType,
    estimatedGuestCount: created.estimatedGuestCount,
    createdAt: created.createdAt
  };
}

export async function listCustomerBookingRequests(
  customerId: string,
  query: { status?: BookingStatus; page?: number; limit?: number }
) {
  const filter: Record<string, unknown> = {
    customerId: new Types.ObjectId(customerId)
  };
  if (query.status) {
    filter.status = query.status;
  }

  const { page, limit, skip } = parsePagination(query, 50);

  const [docs, total] = await Promise.all([
    VenueBookingRequestModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('venueId', 'name slug address photos')
      .populate('spaceId', 'name spaceType pricing')
      .populate('partnerId', 'businessName contactName contactEmail contactPhone')
      .lean(),
    VenueBookingRequestModel.countDocuments(filter)
  ]);

  const items = docs.map((doc) => {
    const venue = doc.venueId as unknown as {
      _id: Types.ObjectId;
      name: string;
      slug: string;
      address: { line1: string; cityName: string; state: string };
      photos?: Array<{ url: string; order: number }>;
    } | null;
    const space = doc.spaceId as unknown as {
      _id: Types.ObjectId;
      name: string;
      spaceType: string;
      pricing: { basePrice: number; currency: string; pricingModel: string };
    } | null;
    const partner = doc.partnerId as unknown as {
      businessName: string;
      contactName: string;
      contactEmail: string;
      contactPhone: string;
    } | null;

    const sortedPhotos = [...(venue?.photos ?? [])].sort((a, b) => a.order - b.order);

    return {
      id: doc._id.toString(),
      requestNumber: doc.requestNumber,
      status: doc.status,
      isConfirmedBooking: doc.status === 'Accepted',
      nextStepGuidance: getNextStepGuidance(doc.status),
      eventDate: doc.eventDate,
      slotCode: doc.slotCode,
      slotTimeRange: doc.slotTimeRange,
      eventType: doc.eventType,
      estimatedGuestCount: doc.estimatedGuestCount,
      customerContact: doc.customerContact,
      customerMessage: doc.customerMessage,
      partnerResponseNote: doc.partnerResponseNote,
      rejectionReason: doc.rejectionReason,
      cancellationReason: doc.cancellationReason,
      statusHistory: doc.statusHistory,
      venue: venue
        ? {
            id: venue._id.toString(),
            name: venue.name,
            slug: venue.slug,
            address: venue.address,
            coverPhotoUrl: sortedPhotos[0]?.url ?? null
          }
        : null,
      space: space
        ? {
            id: space._id.toString(),
            name: space.name,
            spaceType: space.spaceType,
            pricing: space.pricing
          }
        : null,
      venueContact: partner
        ? {
            businessName: partner.businessName,
            contactName: partner.contactName,
            contactEmail: partner.contactEmail,
            contactPhone: partner.contactPhone
          }
        : null,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt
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

export async function cancelCustomerBookingRequest(
  customerId: string,
  requestId: string,
  reason?: string
) {
  if (!mongoose.Types.ObjectId.isValid(requestId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid requestId.');
  }

  return runInTransaction(async (session) => {
    const request = await VenueBookingRequestModel.findById(requestId).session(session);
    if (!request) {
      throw new AppError(404, 'REQUEST_NOT_FOUND', 'Booking request not found.');
    }

    if (request.customerId.toString() !== customerId) {
      throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own booking requests.');
    }

    if (request.status === 'Rejected' || request.status === 'Cancelled') {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Cannot cancel a booking request that is already '${request.status}'.`
      );
    }

    const previousStatus = request.status;
    request.status = 'Cancelled';
    request.cancellationReason = reason || 'Cancelled by customer.';
    request.statusHistory.push({
      fromStatus: previousStatus,
      toStatus: 'Cancelled',
      changedBy: new Types.ObjectId(customerId),
      changedByRole: 'customer',
      reason: request.cancellationReason,
      timestamp: new Date()
    });
    await request.save({ session });

    // If the booking was previously Accepted, atomically release its slot in VenueAvailability
    if (previousStatus === 'Accepted') {
      const avail = await VenueAvailabilityModel.findOne({
        spaceId: request.spaceId,
        date: request.eventDate
      }).session(session);

      if (avail) {
        let modified = false;
        for (const slot of avail.slots) {
          if (
            slot.slotCode === request.slotCode &&
            slot.bookingRequestId?.toString() === request._id.toString()
          ) {
            slot.status = 'Available';
            slot.bookingRequestId = null;
            slot.note = 'Released upon customer cancellation.';
            slot.updatedAt = new Date();
            modified = true;
          }
        }
        if (modified) {
          await avail.save({ session });
        }
      }
    }

    return {
      id: request._id.toString(),
      requestNumber: request.requestNumber,
      status: request.status,
      cancellationReason: request.cancellationReason,
      statusHistory: request.statusHistory
    };
  });
}
