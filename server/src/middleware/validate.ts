import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { ZodTypeAny } from 'zod';
import { AppError } from '../utils/errors';

export function validateBody(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message
      }));
      return next(new AppError(422, 'VALIDATION_ERROR', 'Request body validation failed.', details));
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery(schema: ZodTypeAny) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'query',
        message: issue.message
      }));
      return next(new AppError(400, 'INVALID_QUERY', 'Query parameter validation failed.', details));
    }
    req.query = result.data as unknown as Request['query'];
    next();
  };
}

export function validateObjectIdParam(paramName: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const value = req.params[paramName];
    if (!value || !mongoose.Types.ObjectId.isValid(value)) {
      return next(new AppError(400, 'INVALID_ID', `Invalid identifier for parameter '${paramName}'.`));
    }
    next();
  };
}
