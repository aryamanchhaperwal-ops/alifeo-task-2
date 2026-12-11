export const ROLES = ['customer', 'partner', 'admin'] as const;
export type UserRole = (typeof ROLES)[number];

export const USER_STATUSES = ['Active', 'Suspended'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const PARTNER_VERIFICATION_STATUSES = ['Pending', 'Approved', 'Rejected', 'Paused'] as const;
export type PartnerVerificationStatus = (typeof PARTNER_VERIFICATION_STATUSES)[number];

export const VENUE_APPROVAL_STATUSES = ['Draft', 'PendingReview', 'Approved', 'Rejected', 'Paused'] as const;
export type VenueApprovalStatus = (typeof VENUE_APPROVAL_STATUSES)[number];

export const SPACE_TYPES = ['Indoor', 'Outdoor', 'Hybrid'] as const;
export type SpaceType = (typeof SPACE_TYPES)[number];

export const PRICING_MODELS = ['per_slot', 'per_day', 'per_guest', 'custom'] as const;
export type PricingModel = (typeof PRICING_MODELS)[number];

export const SLOT_CODES = ['MORNING', 'AFTERNOON', 'EVENING', 'FULL_DAY'] as const;
export type SlotCode = (typeof SLOT_CODES)[number];

export const AVAILABILITY_STATUSES = ['Available', 'Unavailable', 'Booked', 'OfflineBlocked'] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

export const BOOKING_STATUSES = ['Pending', 'Accepted', 'Rejected', 'Cancelled'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const OFFLINE_BLOCK_TYPES = [
  'TelephoneBooking',
  'WalkInBooking',
  'Maintenance',
  'PrivateHold'
] as const;
export type OfflineBlockType = (typeof OFFLINE_BLOCK_TYPES)[number];

export const OFFLINE_BLOCK_STATUSES = ['Active', 'Released'] as const;
export type OfflineBlockStatus = (typeof OFFLINE_BLOCK_STATUSES)[number];

export const AUDIT_TARGET_TYPES = [
  'VenuePartner',
  'Venue',
  'VenueBookingRequest',
  'VenueCategory',
  'City',
  'PlatformSetting'
] as const;
export type AuditTargetType = (typeof AUDIT_TARGET_TYPES)[number];

export const DEFAULT_SLOTS: ReadonlyArray<{
  slotCode: SlotCode;
  label: string;
  startTime: string;
  endTime: string;
  isEnabled: boolean;
}> = [
  { slotCode: 'MORNING', label: 'Morning', startTime: '08:00', endTime: '13:00', isEnabled: true },
  { slotCode: 'AFTERNOON', label: 'Afternoon', startTime: '13:30', endTime: '17:30', isEnabled: true },
  { slotCode: 'EVENING', label: 'Evening', startTime: '18:00', endTime: '23:00', isEnabled: true },
  { slotCode: 'FULL_DAY', label: 'Full Day', startTime: '08:00', endTime: '23:00', isEnabled: true }
];
