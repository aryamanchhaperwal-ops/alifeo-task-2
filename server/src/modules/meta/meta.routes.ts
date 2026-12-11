import { NextFunction, Request, Response, Router } from 'express';
import { CANONICAL_FACILITIES, DEFAULT_EVENT_TYPES } from '../../constants/facilities';
import { CityModel } from '../../models/City';
import { PlatformSettingModel } from '../../models/PlatformSetting';
import { VenueCategoryModel } from '../../models/VenueCategory';

const router = Router();

router.get('/cities', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const cities = await CityModel.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
    res.json({ success: true, data: cities });
  } catch (err) {
    next(err);
  }
});

router.get('/categories', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const categories = await VenueCategoryModel.find({ isActive: true })
      .sort({ sortOrder: 1, name: 1 })
      .lean();
    res.json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
});

router.get('/facilities', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      facilities: CANONICAL_FACILITIES,
      eventTypes: DEFAULT_EVENT_TYPES
    }
  });
});

router.get('/support', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await PlatformSettingModel.findOne({ key: 'global' }).lean();
    const settings = existing ?? (await PlatformSettingModel.create({ key: 'global' })).toObject();
    res.json({
      success: true,
      data: {
        supportEmail: settings.supportEmail,
        supportPhone: settings.supportPhone,
        supportHours: settings.supportHours,
        defaultCurrency: settings.defaultCurrency,
        defaultTimezone: settings.defaultTimezone,
        bookingPolicyNotice: settings.bookingPolicyNotice
      }
    });
  } catch (err) {
    next(err);
  }
});

export const metaRouter = router;
