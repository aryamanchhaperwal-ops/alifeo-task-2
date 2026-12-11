import { Types } from 'mongoose';
import { AvailabilityStatus, SlotCode } from '../constants/enums';
import { AppError } from './errors';

export interface SpaceSlotConfig {
  slotCode: SlotCode;
  label: string;
  startTime: string;
  endTime: string;
  priceOverride?: number;
  isEnabled: boolean;
}

export interface StoredSlotState {
  slotCode: SlotCode;
  startTime: string;
  endTime: string;
  status: AvailabilityStatus;
  bookingRequestId?: Types.ObjectId | string | null;
  offlineBlockId?: Types.ObjectId | string | null;
  note?: string;
}

export interface EffectiveSlotView {
  slotCode: SlotCode;
  label: string;
  startTime: string;
  endTime: string;
  priceOverride?: number;
  status: AvailabilityStatus;
  available: boolean;
  blockingReason?: 'Booked' | 'OfflineBlocked' | 'Unavailable' | 'Overlap';
  bookingRequestId?: string | null;
  offlineBlockId?: string | null;
  note?: string;
}

export function getOverlappingSlotCodes(slotCode: SlotCode): SlotCode[] {
  if (slotCode === 'FULL_DAY') {
    return ['MORNING', 'AFTERNOON', 'EVENING', 'FULL_DAY'];
  }
  return [slotCode, 'FULL_DAY'];
}

export function slotsOverlap(a: SlotCode, b: SlotCode): boolean {
  return getOverlappingSlotCodes(a).includes(b);
}

export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function getTodayInTimezone(timezone = 'Asia/Kolkata'): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function isDateOnOrAfterToday(dateStr: string, timezone = 'Asia/Kolkata'): boolean {
  const today = getTodayInTimezone(timezone);
  return dateStr >= today;
}

export function expandDateRange(startDate: string, endDate: string, maxDays = 31): string[] {
  if (!isValidDateString(startDate) || !isValidDateString(endDate)) {
    throw new AppError(400, 'INVALID_DATE', 'Dates must follow valid YYYY-MM-DD format.');
  }
  if (endDate < startDate) {
    throw new AppError(422, 'INVALID_DATE_RANGE', 'endDate must be on or after startDate.');
  }

  const start = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);
  const diffDays = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;

  if (diffDays > maxDays) {
    throw new AppError(422, 'DATE_RANGE_TOO_LARGE', `Date range cannot exceed ${maxDays} days.`);
  }

  const dates: string[] = [];
  for (let i = 0; i < diffDays; i++) {
    const curr = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
    dates.push(curr.toISOString().slice(0, 10));
  }
  return dates;
}

/**
 * Computes effective availability for every enabled slot on a space/date,
 * propagating overlaps between FULL_DAY and partial slots.
 */
export function computeEffectiveSlots(
  defaultSlots: SpaceSlotConfig[],
  storedSlots: StoredSlotState[] = []
): EffectiveSlotView[] {
  const enabledConfigs = defaultSlots.filter((s) => s.isEnabled);
  const storedMap = new Map<SlotCode, StoredSlotState>();
  for (const st of storedSlots) {
    storedMap.set(st.slotCode, st);
  }

  // First pass: direct status of each slot
  const directStates = enabledConfigs.map((cfg) => {
    const stored = storedMap.get(cfg.slotCode);
    const directStatus: AvailabilityStatus = stored?.status ?? 'Available';
    return {
      cfg,
      stored,
      directStatus
    };
  });

  // Second pass: propagate overlaps (e.g., if EVENING is Booked, FULL_DAY is unavailable; if FULL_DAY is Booked, MORNING/AFTERNOON/EVENING are unavailable)
  return directStates.map(({ cfg, stored, directStatus }) => {
    if (directStatus !== 'Available') {
      return {
        slotCode: cfg.slotCode,
        label: cfg.label,
        startTime: stored?.startTime ?? cfg.startTime,
        endTime: stored?.endTime ?? cfg.endTime,
        priceOverride: cfg.priceOverride,
        status: directStatus,
        available: false,
        blockingReason: directStatus,
        bookingRequestId: stored?.bookingRequestId ? stored.bookingRequestId.toString() : null,
        offlineBlockId: stored?.offlineBlockId ? stored.offlineBlockId.toString() : null,
        note: stored?.note
      };
    }

    const overlappingBlocker = directStates.find(
      (other) =>
        other.cfg.slotCode !== cfg.slotCode &&
        other.directStatus !== 'Available' &&
        slotsOverlap(cfg.slotCode, other.cfg.slotCode)
    );

    if (overlappingBlocker) {
      return {
        slotCode: cfg.slotCode,
        label: cfg.label,
        startTime: cfg.startTime,
        endTime: cfg.endTime,
        priceOverride: cfg.priceOverride,
        status: 'Unavailable',
        available: false,
        blockingReason: 'Overlap',
        note: `Blocked due to ${overlappingBlocker.cfg.label} (${overlappingBlocker.directStatus})`
      };
    }

    return {
      slotCode: cfg.slotCode,
      label: cfg.label,
      startTime: cfg.startTime,
      endTime: cfg.endTime,
      priceOverride: cfg.priceOverride,
      status: 'Available',
      available: true
    };
  });
}
