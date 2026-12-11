import { z } from 'zod';
import { BOOKING_STATUSES, SLOT_CODES } from '../../constants/enums';

export const createBookingRequestSchema = z.object({
  venueId: z.string().trim().min(1),
  spaceId: z.string().trim().min(1),
  eventDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'eventDate must be YYYY-MM-DD'),
  slotCode: z.enum(SLOT_CODES),
  eventType: z.string().trim().min(2).max(100),
  estimatedGuestCount: z.coerce.number().int().min(1).max(100000),
  customerContact: z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().toLowerCase(),
    phone: z.string().trim().min(7).max(25)
  }),
  customerMessage: z.string().trim().max(2000).optional()
});

export const listCustomerBookingsQuerySchema = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const cancelBookingSchema = z.object({
  reason: z.string().trim().max(500).optional()
});
