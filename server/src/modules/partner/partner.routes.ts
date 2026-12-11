import { NextFunction, Request, Response, Router } from 'express';
import {
  attachPartnerProfile,
  authenticate,
  requireRole
} from '../../middleware/auth';
import { uploadVenuePhotos } from '../../middleware/upload';
import { validateBody, validateObjectIdParam } from '../../middleware/validate';
import { AppError } from '../../utils/errors';
import {
  createOfflineBlockSchema,
  createSpaceSchema,
  createVenueSchema,
  listPartnerBookingsQuerySchema,
  manageBookingRequestSchema,
  partnerOnboardingSchema,
  partnerProfileUpdateSchema,
  reorderPhotosSchema,
  updateAvailabilitySchema,
  updateSpaceSchema,
  updateVenueSchema
} from './partner.schema';
import {
  addPartnerVenuePhotos,
  createPartnerOfflineBlock,
  createPartnerSpace,
  createPartnerVenue,
  deletePartnerVenue,
  deletePartnerVenuePhoto,
  getPartnerDashboardStats,
  getPartnerVenueAvailability,
  getPartnerVenueById,
  listPartnerBookingRequests,
  listPartnerOfflineBlocks,
  listPartnerVenues,
  managePartnerBookingRequest,
  onboardPartner,
  releasePartnerOfflineBlock,
  reorderPartnerVenuePhotos,
  updatePartnerAvailability,
  updatePartnerProfile,
  updatePartnerSpace,
  updatePartnerVenue
} from './partner.service';
import { validateQuery } from '../../middleware/validate';

const router = Router();

router.use(authenticate, requireRole('partner'));

router.post(
  '/onboarding',
  validateBody(partnerOnboardingSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const partner = await onboardPartner(req.user!.id, req.body);
      res.status(201).json({ success: true, data: partner });
    } catch (err) {
      next(err);
    }
  }
);

router.use(attachPartnerProfile);

router.get('/profile', (req: Request, res: Response) => {
  res.json({ success: true, data: req.partner });
});

router.patch(
  '/profile',
  validateBody(partnerProfileUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await updatePartnerProfile(req.partner!, req.body);
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/stats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const stats = await getPartnerDashboardStats(req.partner!._id);
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
});

router.get('/venues', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const venues = await listPartnerVenues(req.partner!._id);
    res.json({ success: true, data: venues });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/venues',
  validateBody(createVenueSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const venue = await createPartnerVenue(req.partner!, req.body);
      res.status(201).json({ success: true, data: venue });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/venues/:venueId',
  validateObjectIdParam('venueId'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const venue = await getPartnerVenueById(req.params.venueId, req.partner!._id);
      res.json({ success: true, data: venue });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/venues/:venueId',
  validateObjectIdParam('venueId'),
  validateBody(updateVenueSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const venue = await updatePartnerVenue(req.partner!, req.params.venueId, req.body);
      res.json({ success: true, data: venue });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/venues/:venueId',
  validateObjectIdParam('venueId'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await deletePartnerVenue(req.partner!, req.params.venueId);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/venues/:venueId/photos',
  validateObjectIdParam('venueId'),
  uploadVenuePhotos.array('photos', 5),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const files = (req.files as Express.Multer.File[]) ?? [];
      const rawCaptions = req.body?.captions;
      const captions = Array.isArray(rawCaptions)
        ? rawCaptions
        : typeof rawCaptions === 'string'
        ? [rawCaptions]
        : [];
      const photos = await addPartnerVenuePhotos(req.partner!, req.params.venueId, files, captions);
      res.status(201).json({ success: true, data: photos });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/venues/:venueId/photos/reorder',
  validateObjectIdParam('venueId'),
  validateBody(reorderPhotosSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const photos = await reorderPartnerVenuePhotos(
        req.partner!,
        req.params.venueId,
        req.body.photoIds
      );
      res.json({ success: true, data: photos });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/venues/:venueId/photos/:photoId',
  validateObjectIdParam('venueId'),
  validateObjectIdParam('photoId'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const photos = await deletePartnerVenuePhoto(
        req.partner!,
        req.params.venueId,
        req.params.photoId
      );
      res.json({ success: true, data: photos });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/venues/:venueId/spaces',
  validateObjectIdParam('venueId'),
  validateBody(createSpaceSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const space = await createPartnerSpace(req.partner!, req.params.venueId, req.body);
      res.status(201).json({ success: true, data: space });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/venues/:venueId/spaces/:spaceId',
  validateObjectIdParam('venueId'),
  validateObjectIdParam('spaceId'),
  validateBody(updateSpaceSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const space = await updatePartnerSpace(
        req.partner!,
        req.params.venueId,
        req.params.spaceId,
        req.body
      );
      res.json({ success: true, data: space });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/venues/:venueId/availability',
  validateObjectIdParam('venueId'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const startDate = req.query.startDate as string;
      if (!startDate) {
        throw new AppError(400, 'MISSING_START_DATE', 'startDate query parameter is required.');
      }
      const data = await getPartnerVenueAvailability(
        req.partner!,
        req.params.venueId,
        startDate,
        req.query.endDate as string | undefined,
        req.query.spaceId as string | undefined
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/venues/:venueId/availability',
  validateObjectIdParam('venueId'),
  validateBody(updateAvailabilitySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const slots = await updatePartnerAvailability(req.partner!, req.params.venueId, req.body);
      res.json({ success: true, data: slots });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/venues/:venueId/offline-blocks',
  validateObjectIdParam('venueId'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const blocks = await listPartnerOfflineBlocks(req.partner!, req.params.venueId);
      res.json({ success: true, data: blocks });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/venues/:venueId/offline-blocks',
  validateObjectIdParam('venueId'),
  validateBody(createOfflineBlockSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const block = await createPartnerOfflineBlock(
        req.partner!,
        req.user!.id,
        req.params.venueId,
        req.body
      );
      res.status(201).json({ success: true, data: block });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/venues/:venueId/offline-blocks/:blockId/release',
  validateObjectIdParam('venueId'),
  validateObjectIdParam('blockId'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const released = await releasePartnerOfflineBlock(
        req.partner!,
        req.user!.id,
        req.params.venueId,
        req.params.blockId
      );
      res.json({ success: true, data: released });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/venue-booking-requests',
  validateQuery(listPartnerBookingsQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await listPartnerBookingRequests(req.partner!, req.query as never);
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

router.patch(
  '/venue-booking-requests/:requestId',
  validateObjectIdParam('requestId'),
  validateBody(manageBookingRequestSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const updated = await managePartnerBookingRequest(
        req.partner!,
        req.user!.id,
        req.params.requestId,
        req.body
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

export const partnerRouter = router;
