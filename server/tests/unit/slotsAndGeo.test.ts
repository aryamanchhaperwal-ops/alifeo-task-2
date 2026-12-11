import { describe, expect, it } from 'vitest';
import { DEFAULT_SLOTS } from '../../src/constants/enums';
import { validateCoordinates } from '../../src/utils/geo';
import {
  computeEffectiveSlots,
  expandDateRange,
  getOverlappingSlotCodes,
  isValidDateString,
  slotsOverlap
} from '../../src/utils/slots';

describe('Unit: Slots & Geospatial Utilities', () => {
  it('computes slot overlaps symmetrically between FULL_DAY and partial slots', () => {
    expect(getOverlappingSlotCodes('FULL_DAY')).toEqual([
      'MORNING',
      'AFTERNOON',
      'EVENING',
      'FULL_DAY'
    ]);
    expect(getOverlappingSlotCodes('MORNING')).toEqual(['MORNING', 'FULL_DAY']);
    expect(slotsOverlap('MORNING', 'EVENING')).toBe(false);
    expect(slotsOverlap('EVENING', 'FULL_DAY')).toBe(true);
  });

  it('propagates FULL_DAY vs partial slot conflicts in computeEffectiveSlots', () => {
    const slotsWithEveningBooked = computeEffectiveSlots([...DEFAULT_SLOTS], [
      {
        slotCode: 'EVENING',
        startTime: '18:00',
        endTime: '23:00',
        status: 'Booked'
      }
    ]);

    const morning = slotsWithEveningBooked.find((s) => s.slotCode === 'MORNING');
    const evening = slotsWithEveningBooked.find((s) => s.slotCode === 'EVENING');
    const fullDay = slotsWithEveningBooked.find((s) => s.slotCode === 'FULL_DAY');

    expect(morning?.available).toBe(true);
    expect(evening?.available).toBe(false);
    expect(fullDay?.available).toBe(false);
    expect(fullDay?.blockingReason).toBe('Overlap');

    const slotsWithFullDayBlocked = computeEffectiveSlots([...DEFAULT_SLOTS], [
      {
        slotCode: 'FULL_DAY',
        startTime: '08:00',
        endTime: '23:00',
        status: 'OfflineBlocked'
      }
    ]);
    expect(slotsWithFullDayBlocked.every((s) => s.available === false)).toBe(true);
  });

  it('validates calendar dates and expands ranges within max limit', () => {
    expect(isValidDateString('2026-12-20')).toBe(true);
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(expandDateRange('2026-12-20', '2026-12-22')).toEqual([
      '2026-12-20',
      '2026-12-21',
      '2026-12-22'
    ]);
    expect(() => expandDateRange('2026-12-01', '2027-01-15', 31)).toThrow();
  });

  it('validates GeoJSON [lng, lat] bounds and rejects [0, 0]', () => {
    expect(validateCoordinates(77.5946, 12.9716)).toEqual([77.5946, 12.9716]);
    expect(() => validateCoordinates(190, 12)).toThrow();
    expect(() => validateCoordinates(77, -95)).toThrow();
    expect(() => validateCoordinates(0, 0)).toThrow();
  });
});
