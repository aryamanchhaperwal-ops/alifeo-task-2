import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { UserRole } from '../constants/enums';
import { UserModel } from '../models/User';
import { IVenuePartner, VenuePartnerModel } from '../models/VenuePartner';
import { AppError } from '../utils/errors';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      partner?: IVenuePartner;
    }
  }
}

interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
  name: string;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.'));
    }

    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;

    if (!decoded?.sub || !mongoose.Types.ObjectId.isValid(decoded.sub)) {
      return next(new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token.'));
    }

    const user = await UserModel.findById(decoded.sub).select('name email role status').lean();
    if (!user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'User account no longer exists.'));
    }
    if (user.status !== 'Active') {
      return next(new AppError(403, 'ACCOUNT_SUSPENDED', 'Your account has been suspended.'));
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role
    };

    next();
  } catch {
    next(new AppError(401, 'INVALID_TOKEN', 'Invalid or expired authentication token.'));
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          'FORBIDDEN',
          `Access denied. Required role: ${allowedRoles.join(' or ')}.`
        )
      );
    }
    next();
  };
}

export async function attachPartnerProfile(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user || req.user.role !== 'partner') {
      return next(new AppError(403, 'FORBIDDEN', 'Partner role is required.'));
    }

    const partner = await VenuePartnerModel.findOne({ userId: req.user.id });
    if (!partner) {
      return next(
        new AppError(
          403,
          'PARTNER_ONBOARDING_REQUIRED',
          'Complete partner onboarding before managing venues.'
        )
      );
    }

    req.partner = partner;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireApprovedPartner(req: Request, _res: Response, next: NextFunction): void {
  if (!req.partner) {
    return next(new AppError(403, 'PARTNER_ONBOARDING_REQUIRED', 'Partner profile not found.'));
  }
  if (req.partner.verificationStatus !== 'Approved') {
    return next(
      new AppError(
        403,
        'PARTNER_NOT_APPROVED',
        `Partner account is currently '${req.partner.verificationStatus}'. Administrator approval is required for this action.`
      )
    );
  }
  next();
}
