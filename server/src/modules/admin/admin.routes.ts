import { NextFunction, Request, Response, Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth';
import { validateBody, validateObjectIdParam, validateQuery } from '../../middleware/validate';
import {
  adminManagePartnerSchema,
  adminManageVenueSchema,
  createCategorySchema,
  createCitySchema,
  listAdminBookingsQuerySchema,
  listAdminPartnersQuerySchema,
  listAdminVenuesQuerySchema,
  updateCategorySchema,
  updateCitySchema,
  updateSettingsSchema
} from './admin.schema';
import {
  AdminRequestContext,
  createCategory,
  createCity,
  getAdminOverviewStats,
  getAdminSettings,
  listAdminBookingRequests,
  listAdminPartners,
  listAdminVenues,
  listAllCategories,
  listAllCities,
  listAuditLogs,
  manageAdminPartner,
  manageAdminVenue,
  updateAdminSettings,
  updateCategory,
  updateCity
} from './admin.service';

const router = Router();

router.use(authenticate, requireRole('admin'));

function getCtx(req: Request): AdminRequestContext {
  return {
    actorId: req.user!.id,
    ipAddress: req.ip,
    userAgent: req.get('user-agent')
  };
}

router.get('/stats', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const stats = await getAdminOverviewStats();
    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/partners',
  validateQuery(listAdminPartnersQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await listAdminPartners(req.query as never);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/partners/:partnerId',
  validateObjectIdParam('partnerId'),
  validateBody(adminManagePartnerSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await manageAdminPartner(getCtx(req), req.params.partnerId, req.body);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/venues',
  validateQuery(listAdminVenuesQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await listAdminVenues(req.query as never);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/venues/:venueId',
  validateObjectIdParam('venueId'),
  validateBody(adminManageVenueSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await manageAdminVenue(getCtx(req), req.params.venueId, req.body);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/venue-booking-requests',
  validateQuery(listAdminBookingsQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await listAdminBookingRequests(req.query as never);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/categories', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const categories = await listAllCategories();
    res.json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/categories',
  validateBody(createCategorySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cat = await createCategory(getCtx(req), req.body);
      res.status(201).json({ success: true, data: cat });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/categories/:categoryId',
  validateObjectIdParam('categoryId'),
  validateBody(updateCategorySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cat = await updateCategory(getCtx(req), req.params.categoryId, req.body);
      res.json({ success: true, data: cat });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/cities', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const cities = await listAllCities();
    res.json({ success: true, data: cities });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/cities',
  validateBody(createCitySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const city = await createCity(getCtx(req), req.body);
      res.status(201).json({ success: true, data: city });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/cities/:cityId',
  validateObjectIdParam('cityId'),
  validateBody(updateCitySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const city = await updateCity(getCtx(req), req.params.cityId, req.body);
      res.json({ success: true, data: city });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/settings', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const settings = await getAdminSettings();
    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/settings',
  validateBody(updateSettingsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const settings = await updateAdminSettings(getCtx(req), req.body);
      res.json({ success: true, data: settings });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/audit-logs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await listAuditLogs(req.query as never);
    res.json({ success: true, data: result.items, meta: result.meta });
  } catch (err) {
    next(err);
  }
});

export const adminRouter = router;
