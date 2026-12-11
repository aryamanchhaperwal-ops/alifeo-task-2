import { NextFunction, Request, Response, Router } from 'express';
import { validateQuery } from '../../middleware/validate';
import { listVenuesQuerySchema, venueAvailabilityQuerySchema } from './venues.schema';
import {
  discoverVenues,
  getPublicVenueAvailability,
  getPublicVenueDetails
} from './venues.service';

const router = Router();

router.get(
  '/',
  validateQuery(listVenuesQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await discoverVenues(req.query as never);
      res.json({
        success: true,
        data: result.items,
        meta: result.meta
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:venueId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const venue = await getPublicVenueDetails(req.params.venueId);
    res.json({ success: true, data: venue });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/:venueId/availability',
  validateQuery(venueAvailabilityQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const availability = await getPublicVenueAvailability(
        req.params.venueId,
        req.query as { startDate: string; endDate?: string; spaceId?: string }
      );
      res.json({ success: true, data: availability });
    } catch (err) {
      next(err);
    }
  }
);

export const venuesRouter = router;
