import { z } from 'zod';
import {
  BOOKING_STATUSES,
  PARTNER_VERIFICATION_STATUSES,
  PRICING_MODELS,
  VENUE_APPROVAL_STATUSES
} from '../../constants/enums';
import { FACILITY_SLUGS } from '../../constants/facilities';

export const listAdminPartnersQuerySchema = z.object({
  verificationStatus: z.enum(PARTNER_VERIFICATION_STATUSES).optional(),
  city: z.string().trim().optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export const adminManagePartnerSchema = z
  .object({
    action: z.enum(['approve', 'reject', 'pause', 'edit']),
    reason: z.string().trim().max(500).optional(),
    updates: z
      .object({
        businessName: z.string().trim().min(2).max(150).optional(),
        contactName: z.string().trim().min(2).max(100).optional(),
        contactEmail: z.string().trim().email().toLowerCase().optional(),
        contactPhone: z.string().trim().min(7).max(25).optional(),
        description: z.string().trim().max(2000).optional()
      })
      .optional()
  })
  .superRefine((data, ctx) => {
    if ((data.action === 'reject' || data.action === 'pause') && (!data.reason || data.reason.length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A reason (at least 3 characters) is required when rejecting or pausing a partner.',
        path: ['reason']
      });
    }
  });

export const listAdminVenuesQuerySchema = z.object({
  approvalStatus: z.enum(VENUE_APPROVAL_STATUSES).optional(),
  cityId: z.string().trim().optional(),
  partnerId: z.string().trim().optional(),
  venueType: z.string().trim().optional(),
  isPublished: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export const adminManageVenueSchema = z
  .object({
    action: z.enum(['approve', 'reject', 'pause', 'edit']),
    reason: z.string().trim().max(500).optional(),
    isPublished: z.boolean().optional(),
    updates: z
      .object({
        name: z.string().trim().min(3).max(150).optional(),
        description: z.string().trim().min(20).max(5000).optional(),
        facilities: z.array(z.enum(FACILITY_SLUGS as unknown as [string, ...string[]])).optional(),
        pricingGuidance: z
          .object({
            currency: z.string().trim().min(3).max(5),
            startingPrice: z.coerce.number().min(0),
            maxPrice: z.coerce.number().min(0).optional(),
            pricingModel: z.enum(PRICING_MODELS),
            priceNote: z.string().trim().max(300).optional()
          })
          .optional()
      })
      .optional()
  })
  .superRefine((data, ctx) => {
    if ((data.action === 'reject' || data.action === 'pause') && (!data.reason || data.reason.length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A reason (at least 3 characters) is required when rejecting or pausing a venue.',
        path: ['reason']
      });
    }
  });

export const listAdminBookingsQuerySchema = z.object({
  venueId: z.string().trim().optional(),
  partnerId: z.string().trim().optional(),
  city: z.string().trim().optional(),
  cityId: z.string().trim().optional(),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  eventDateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  eventDateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(BOOKING_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(400).optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().default(0)
});

export const updateCategorySchema = createCategorySchema.partial();

export const createCitySchema = z.object({
  name: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  country: z.string().trim().min(2).max(100).default('India'),
  centerLocation: z.object({
    type: z.literal('Point').default('Point'),
    coordinates: z.tuple([z.coerce.number(), z.coerce.number()])
  }),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().default(0)
});

export const updateCitySchema = createCitySchema.partial();

export const updateSettingsSchema = z.object({
  supportEmail: z.string().trim().email().optional(),
  supportPhone: z.string().trim().min(5).max(30).optional(),
  supportHours: z.string().trim().min(3).max(100).optional(),
  defaultCurrency: z.string().trim().min(3).max(5).optional(),
  defaultTimezone: z.string().trim().min(3).max(60).optional(),
  maxAdvanceDays: z.coerce.number().int().min(30).max(1095).optional(),
  bookingPolicyNotice: z.string().trim().min(10).max(1000).optional()
});
