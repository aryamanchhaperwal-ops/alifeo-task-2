export type UserRole = 'customer' | 'partner' | 'admin';

export type BookingStatus = 'Pending' | 'Accepted' | 'Rejected' | 'Cancelled';
export type PartnerVerificationStatus = 'Pending' | 'Approved' | 'Rejected' | 'Paused';
export type VenueApprovalStatus = 'Draft' | 'PendingReview' | 'Approved' | 'Rejected' | 'Paused';
export type SlotCode = 'MORNING' | 'AFTERNOON' | 'EVENING' | 'FULL_DAY';
export type SpaceType = 'Indoor' | 'Outdoor' | 'Hybrid';
export type PricingModel = 'per_slot' | 'per_day' | 'per_guest' | 'custom';
export type OfflineBlockType = 'TelephoneBooking' | 'WalkInBooking' | 'Maintenance' | 'PrivateHold';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  status?: string;
}

export interface City {
  _id: string;
  name: string;
  slug: string;
  state: string;
  country: string;
  centerLocation: {
    type: 'Point';
    coordinates: [number, number];
  };
  isActive: boolean;
  sortOrder: number;
}

export interface VenueCategory {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  isActive: boolean;
  sortOrder: number;
}

export interface FacilityOption {
  slug: string;
  label: string;
}

export interface SupportSettings {
  supportEmail: string;
  supportPhone: string;
  supportHours: string;
  defaultCurrency: string;
  defaultTimezone: string;
  maxAdvanceDays?: number;
  bookingPolicyNotice: string;
}

export interface VenuePartner {
  _id: string;
  id?: string;
  userId: string | { _id: string; name: string; email: string; status: string };
  businessName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  description?: string;
  address: {
    line1: string;
    line2?: string;
    cityId?: string;
    city: string;
    state: string;
    postalCode?: string;
    country: string;
  };
  location: {
    type: 'Point';
    coordinates: [number, number];
  };
  verificationStatus: PartnerVerificationStatus;
  rejectionReason?: string;
  pauseReason?: string;
  createdAt: string;
}

export interface VenuePhoto {
  _id?: string;
  id?: string;
  url: string;
  storageKey?: string;
  caption?: string;
  order: number;
}

export interface SpaceSlotConfig {
  slotCode: SlotCode;
  label: string;
  startTime: string;
  endTime: string;
  priceOverride?: number;
  isEnabled: boolean;
}

export interface VenueSpace {
  id: string;
  _id?: string;
  venueId: string;
  name: string;
  description?: string;
  spaceType: SpaceType;
  capacity: {
    minGuests: number;
    maxGuests: number;
  };
  pricing: {
    basePrice: number;
    currency: string;
    pricingModel: PricingModel;
  };
  facilities: string[];
  defaultSlots: SpaceSlotConfig[];
  isActive?: boolean;
}

export interface VenueSummary {
  id: string;
  name: string;
  slug: string;
  venueType: { id?: string; _id?: string; name: string; slug: string } | null;
  eventTypes: string[];
  address: {
    line1: string;
    line2?: string;
    cityId?: string;
    cityName: string;
    state: string;
    postalCode?: string;
    country: string;
  };
  location: {
    type: 'Point';
    coordinates: [number, number];
  };
  distanceKm?: number | null;
  capacity: {
    minGuests: number;
    maxGuests: number;
  };
  pricingGuidance: {
    currency: string;
    startingPrice: number;
    maxPrice?: number;
    pricingModel: PricingModel;
    priceNote?: string;
  };
  facilities: string[];
  coverPhoto: { url: string; caption?: string } | null;
  photosCount?: number;
}

export interface VenueDetail extends VenueSummary {
  description: string;
  partner: {
    id: string;
    businessName: string;
  };
  photos: VenuePhoto[];
  timezone: string;
  spaces: VenueSpace[];
}

export interface PartnerVenue extends VenueSummary {
  _id: string;
  description: string;
  approvalStatus: VenueApprovalStatus;
  isPublished: boolean;
  rejectionReason?: string;
  pauseReason?: string;
  photos: VenuePhoto[];
  spaces: VenueSpace[];
  timezone: string;
}

export interface SlotAvailabilityItem {
  slotCode: SlotCode;
  label: string;
  startTime: string;
  endTime: string;
  priceOverride?: number;
  available: boolean;
  status: 'Available' | 'Unavailable' | 'Booked' | 'OfflineBlocked';
  blockingReason?: string;
  note?: string;
}

export interface VenueAvailabilityResponse {
  venueId: string;
  timezone: string;
  startDate: string;
  endDate: string;
  spaces: Array<{
    spaceId: string;
    spaceName: string;
    isActive?: boolean;
    capacity?: { minGuests: number; maxGuests: number };
    dates: Array<{
      date: string;
      slots: SlotAvailabilityItem[];
    }>;
  }>;
}

export interface BookingStatusHistoryItem {
  fromStatus: BookingStatus | null;
  toStatus: BookingStatus;
  changedByRole: string;
  reason?: string;
  timestamp: string;
}

export interface CustomerBookingRequest {
  id: string;
  requestNumber: string;
  status: BookingStatus;
  isConfirmedBooking: boolean;
  nextStepGuidance: string;
  eventDate: string;
  slotCode: SlotCode;
  slotTimeRange: { startTime: string; endTime: string };
  eventType: string;
  estimatedGuestCount: number;
  customerContact: { name: string; email: string; phone: string };
  customerMessage?: string;
  partnerResponseNote?: string;
  rejectionReason?: string;
  cancellationReason?: string;
  statusHistory: BookingStatusHistoryItem[];
  venue: {
    id: string;
    name: string;
    slug: string;
    address: { line1: string; cityName: string; state: string };
    coverPhotoUrl?: string | null;
  } | null;
  space: {
    id: string;
    name: string;
    spaceType: SpaceType;
    pricing: { basePrice: number; currency: string; pricingModel: PricingModel };
  } | null;
  venueContact: {
    businessName: string;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
  } | null;
  createdAt: string;
}

export interface PartnerBookingRequest {
  id: string;
  _id: string;
  requestNumber: string;
  status: BookingStatus;
  eventDate: string;
  slotCode: SlotCode;
  slotTimeRange: { startTime: string; endTime: string };
  eventType: string;
  estimatedGuestCount: number;
  customerContact: { name: string; email: string; phone: string };
  customerMessage?: string;
  followUpRequired: boolean;
  followUpNote?: string;
  partnerResponseNote?: string;
  rejectionReason?: string;
  cancellationReason?: string;
  statusHistory: BookingStatusHistoryItem[];
  venueId: { _id: string; name: string; address: { cityName: string } } | null;
  spaceId: { _id: string; name: string; spaceType: SpaceType } | null;
  partnerId?: { _id: string; businessName: string } | null;
  createdAt: string;
}

export interface OfflineBlock {
  id: string;
  _id: string;
  venueId: string;
  spaceId: { _id: string; name: string } | string;
  date: string;
  slotCodes: SlotCode[];
  blockType: OfflineBlockType;
  referenceName?: string;
  referencePhone?: string;
  notes?: string;
  status: 'Active' | 'Released';
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: { name: string; email: string; role: string } | null;
  actorRole: string;
  action: string;
  targetEntityType: string;
  targetEntityId: string;
  reason?: string;
  beforeSnapshot?: Record<string, unknown>;
  afterSnapshot?: Record<string, unknown>;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
