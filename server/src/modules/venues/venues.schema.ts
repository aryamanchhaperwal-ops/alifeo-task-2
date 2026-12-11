import { z } from 'zod';
import { FACILITY_SLUGS } from '../../constants/facilities';

export const listVenuesQuerySchema = z
  .object({
    city: z.string().trim().max(100).optional(),
    cityId: z.string().trim().optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    radiusKm: z.coerce.number().min(1).max(200).default(25),
    eventDate: z.string().trim().optional(),
    minGuests: z.coerce.number().int().min(1).optional(),
    venueType: z.string().trim().optional(),
    priceMin: z.coerce.number().min(0).optional(),
    priceMax: z.coerce.number().min(0).optional(),
    facilities: z
      .union([z.string(), z.array(z.string())])
      .optional()
      .transform((val) => {
        if (!val) return undefined;
        const arr = Array.isArray(val) ? val : val.split(',');
        return arr.map((s) => s.trim()).filter(Boolean);
      }),
    q: z.string().trim().max(100).optional(),
    sort: z.enum(['relevance', 'distance', 'price_asc', 'price_desc', 'capacity_desc']).default('relevance'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
  })
  .superRefine((data, ctx) => {
    if ((data.lat !== undefined) !== (data.lng !== undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Both lat and lng must be provided together.',
        path: ['lat']
      });
    }
    if (
      data.priceMin !== undefined &&
      data.priceMax !== undefined &&
      data.priceMax < data.priceMin
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'priceMax must be greater than or equal to priceMin.',
        path: ['priceMax']
      });
    }
    if (data.facilities) {
      const invalid = data.facilities.filter(
        (f) => !(FACILITY_SLUGS as readonly string[]).includes(f)
      );
      if (invalid.length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Unknown facility filter(s): ${invalid.join(', ')}`,
          path: ['facilities']
        });
      }
    }
  });

export const venueAvailabilityQuerySchema = z.object({
  startDate: z.string().trim(),
  endDate: z.string().trim().optional(),
  spaceId: z.string().trim().optional()
});
