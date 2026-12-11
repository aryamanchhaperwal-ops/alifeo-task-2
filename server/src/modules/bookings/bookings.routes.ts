import { NextFunction, Request, Response, Router } from 'express';
import { bookingRateLimiter } from '../../config/rateLimits';
import { authenticate, requireRole } from '../../middleware/auth';
import { validateBody, validateObjectIdParam, validateQuery } from '../../middleware/validate';
import {
  cancelBookingSchema,
  createBookingRequestSchema,
  listCustomerBookingsQuerySchema
} from './bookings.schema';
import {
  cancelCustomerBookingRequest,
  createBookingRequest,
  listCustomerBookingRequests
} from './bookings.service';

export const bookingRequestsRouter = Router();

bookingRequestsRouter.post(
  '/',
  authenticate,
  requireRole('customer'),
  bookingRateLimiter,
  validateBody(createBookingRequestSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const created = await createBookingRequest(req.user!.id, req.body);
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      next(err);
    }
  }
);

export const customerBookingsRouter = Router();

customerBookingsRouter.use(authenticate, requireRole('customer'));

customerBookingsRouter.get(
  '/',
  validateQuery(listCustomerBookingsQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await listCustomerBookingRequests(req.user!.id, req.query as never);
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

customerBookingsRouter.patch(
  '/:requestId/cancel',
  validateObjectIdParam('requestId'),
  validateBody(cancelBookingSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await cancelCustomerBookingRequest(
        req.user!.id,
        req.params.requestId,
        req.body.reason
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);
