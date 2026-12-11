import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { apiRateLimiter } from './config/rateLimits';
import { getUploadRootPath } from './config/storage';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { adminRouter } from './modules/admin/admin.routes';
import { authRouter } from './modules/auth/auth.routes';
import { bookingRequestsRouter, customerBookingsRouter } from './modules/bookings/bookings.routes';
import { metaRouter } from './modules/meta/meta.routes';
import { partnerRouter } from './modules/partner/partner.routes';
import { venuesRouter } from './modules/venues/venues.routes';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );

  const allowedOrigins = env.CLIENT_ORIGIN.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes(origin)) {
          cb(null, true);
        } else {
          cb(new Error('CORS origin not allowed'));
        }
      },
      credentials: true
    })
  );

  if (env.NODE_ENV !== 'test') {
    app.use(morgan('dev'));
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use('/uploads', express.static(getUploadRootPath()));

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        service: 'alifeo-venue-platform',
        timestamp: new Date().toISOString()
      }
    });
  });

  app.use('/api', apiRateLimiter);
  app.use('/api/auth', authRouter);
  app.use('/api/meta', metaRouter);
  app.use('/api/venues', venuesRouter);
  app.use('/api/venue-booking-requests', bookingRequestsRouter);
  app.use('/api/customer/venue-booking-requests', customerBookingsRouter);
  app.use('/api/partner', partnerRouter);
  app.use('/api/admin', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
