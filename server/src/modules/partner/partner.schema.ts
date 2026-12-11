import { z } from 'zod';
import {
  BOOKING_STATUSES,
  OFFLINE_BLOCK_TYPES,
  PRICING_MODELS,
  SLOT_CODES,
  SPACE_TYPES
} from '../../constants/enums';
import { FACILITY_SLUGS } from '../../constants/facilities';

const addressSchema = z.object({
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional(),
  cityId: z.string().trim().optional(),
  city: z.string().trim().min(2).max(100).optional(),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().max(20).optional(),
  country: z.string().trim().min(2).max(100).default('India')
});

const geoPointSchema = z.object({
  type: z.literal('Point').default('Point'),
  coordinates: z.tuple([z.coerce.number(), z.coerce.number()])
});

export const partnerOnboardingSchema = z.object({
  businessName: z.string().trim().min(2).max(150),
  contactName: z.string().trim().min(2).max(100),
  contactEmail: z.string().trim().email().toLowerCase(),
  contactPhone: z.string().trim().min(7).max(25),
  description: z.string().trim().max(2000).optional(),
  address: addressSchema.refine((a) => Boolean(a.city || a.cityId), {
    message: 'Either city or cityId is required.'
  }),
  location: geoPointSchema
});

export const partnerProfileUpdateSchema = partnerOnboardingSchema.partial();

export const createVenueSchema = z
  .object({
    name: z.string().trim().min(3).max(150),
    description: z.string().trim().min(20).max(5000),
    venueType: z.string().trim().min(1),
    eventTypes: z.array(z.string().trim().min(2).max(60)).min(1),
    address: z.object({
      line1: z.string().trim().min(3).max(200),
      line2: z.string().trim().max(200).optional(),
      cityId: z.string().trim().min(1),
      state: z.string().trim().min(2).max(100),
      postalCode: z.string().trim().max(20).optional(),
      country: z.string().trim().min(2).max(100).default('India')
    }),
    location: geoPointSchema,
    capacity: z.object({
      minGuests: z.coerce.number().int().min(1),
      maxGuests: z.coerce.number().int().min(1)
    }),
    pricingGuidance: z.object({
      currency: z.string().trim().min(3).max(5).default('INR'),
      startingPrice: z.coerce.number().min(0),
      maxPrice: z.coerce.number().min(0).optional(),
      pricingModel: z.enum(PRICING_MODELS).default('per_slot'),
      priceNote: z.string().trim().max(300).optional()
    }),
    facilities: z.array(z.enum(FACILITY_SLUGS as unknown as [string, ...string[]])).default([]),
    timezone: z.string().trim().default('Asia/Kolkata'),
    submitForReview: z.boolean().default(true),
    initialSpace: z
      .object({
        name: z.string().trim().min(2).max(120),
        spaceType: z.enum(SPACE_TYPES),
        minGuests: z.coerce.number().int().min(1),
        maxGuests: z.coerce.number().int().min(1),
        basePrice: z.coerce.number().min(0)
      })
      .optional()
  })
  .superRefine((data, ctx) => {
    if (data.capacity.maxGuests < data.capacity.minGuests) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'maxGuests must be greater than or equal to minGuests.',
        path: ['capacity', 'maxGuests']
      });
    }
  });

export const updateVenueSchema = z.object({
  name: z.string().trim().min(3).max(150).optional(),
  description: z.string().trim().min(20).max(5000).optional(),
  venueType: z.string().trim().min(1).optional(),
  eventTypes: z.array(z.string().trim().min(2).max(60)).min(1).optional(),
  address: z
    .object({
      line1: z.string().trim().min(3).max(200),
      line2: z.string().trim().max(200).optional(),
      cityId: z.string().trim().min(1),
      state: z.string().trim().min(2).max(100),
      postalCode: z.string().trim().max(20).optional(),
      country: z.string().trim().min(2).max(100).default('India')
    })
    .optional(),
  location: geoPointSchema.optional(),
  capacity: z
    .object({
      minGuests: z.coerce.number().int().min(1),
      maxGuests: z.coerce.number().int().min(1)
    })
    .optional(),
  pricingGuidance: z
    .object({
      currency: z.string().trim().min(3).max(5).default('INR'),
      startingPrice: z.coerce.number().min(0),
      maxPrice: z.coerce.number().min(0).optional(),
      pricingModel: z.enum(PRICING_MODELS).default('per_slot'),
      priceNote: z.string().trim().max(300).optional()
    })
    .optional(),
  facilities: z.array(z.enum(FACILITY_SLUGS as unknown as [string, ...string[]])).optional(),
  isPublished: z.boolean().optional(),
  submitForReview: z.boolean().optional()
});

export const reorderPhotosSchema = z.object({
  photoIds: z.array(z.string().trim().min(1)).min(1)
});

export const slotDefinitionSchema = z.object({
  slotCode: z.enum(SLOT_CODES),
  label: z.string().trim().min(2).max(60),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  priceOverride: z.coerce.number().min(0).optional(),
  isEnabled: z.boolean().default(true)
});

export const createSpaceSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    description: z.string().trim().max(2000).optional(),
    spaceType: z.enum(SPACE_TYPES),
    capacity: z.object({
      minGuests: z.coerce.number().int().min(1),
      maxGuests: z.coerce.number().int().min(1)
    }),
    pricing: z.object({
      basePrice: z.coerce.number().min(0),
      currency: z.string().trim().min(3).max(5).default('INR'),
      pricingModel: z.enum(PRICING_MODELS).default('per_slot')
    }),
    facilities: z.array(z.enum(FACILITY_SLUGS as unknown as [string, ...string[]])).default([]),
    defaultSlots: z.array(slotDefinitionSchema).min(1).optional()
  })
  .superRefine((data, ctx) => {
    if (data.capacity.maxGuests < data.capacity.minGuests) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'maxGuests must be >= minGuests.',
        path: ['capacity', 'maxGuests']
      });
    }
  });

export const updateSpaceSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(2000).optional(),
  spaceType: z.enum(SPACE_TYPES).optional(),
  capacity: z
    .object({
      minGuests: z.coerce.number().int().min(1),
      maxGuests: z.coerce.number().int().min(1)
    })
    .optional(),
  pricing: z
    .object({
      basePrice: z.coerce.number().min(0),
      currency: z.string().trim().min(3).max(5).default('INR'),
      pricingModel: z.enum(PRICING_MODELS).default('per_slot')
    })
    .optional(),
  facilities: z.array(z.enum(FACILITY_SLUGS as unknown as [string, ...string[]])).optional(),
  defaultSlots: z.array(slotDefinitionSchema).min(1).optional(),
  isActive: z.boolean().optional()
});

export const updateAvailabilitySchema = z.object({
  spaceId: z.string().trim().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slots: z
    .array(
      z.object({
        slotCode: z.enum(SLOT_CODES),
        status: z.enum(['Available', 'Unavailable']),
        note: z.string().trim().max(300).optional()
      })
    )
    .min(1)
});

export const createOfflineBlockSchema = z.object({
  spaceId: z.string().trim().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slotCodes: z.array(z.enum(SLOT_CODES)).min(1),
  blockType: z.enum(OFFLINE_BLOCK_TYPES),
  referenceName: z.string().trim().max(120).optional(),
  referencePhone: z.string().trim().max(25).optional(),
  notes: z.string().trim().max(1000).optional()
});

export const listPartnerBookingsQuerySchema = z.object({
  venueId: z.string().trim().optional(),
  spaceId: z.string().trim().optional(),
  status: z.enum(BOOKING_STATUSES).optional(),
  followUpRequired: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20)
});

export const manageBookingRequestSchema = z
  .object({
    action: z.enum(['accept', 'reject', 'follow_up', 'cancel']),
    reason: z.string().trim().max(500).optional(),
    partnerResponseNote: z.string().trim().max(1000).optional(),
    followUpRequired: z.boolean().optional(),
    followUpNote: z.string().trim().max(1000).optional()
  })
  .superRefine((data, ctx) => {
    if (data.action === 'reject' && (!data.reason || data.reason.trim().length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'A rejection reason (at least 3 characters) is required.',
        path: ['reason']
      });
    }
    if (data.action === 'follow_up' && data.followUpRequired === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'followUpRequired boolean is required for follow_up action.',
        path: ['followUpRequired']
      });
    }
  });
