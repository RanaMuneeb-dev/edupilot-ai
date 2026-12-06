import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      details: err.details,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: err.errors[0]?.message || 'Validation failed',
      details: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
    return;
  }

  if (err && typeof err === 'object' && 'code' in err && (err as { code: number }).code === 11000) {
    res.status(409).json({
      success: false,
      code: 'DUPLICATE_KEY',
      message: 'A record with this unique value already exists.',
    });
    return;
  }

  if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'MulterError') {
    const multerErr = err as unknown as { message: string; code?: string };
    res.status(400).json({
      success: false,
      code: 'UPLOAD_ERROR',
      message:
        multerErr.code === 'LIMIT_FILE_SIZE'
          ? `File exceeds the maximum allowed upload size of ${env.maxUploadSizeMb}MB.`
          : multerErr.message,
    });
    return;
  }

  console.error('[Unhandled Error]', err);
  res.status(500).json({
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    message:
      env.nodeEnv === 'production'
        ? 'An unexpected server error occurred.'
        : err instanceof Error
        ? err.message
        : 'An unexpected server error occurred.',
  });
}
