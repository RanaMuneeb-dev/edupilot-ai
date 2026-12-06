import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { User, IUser } from '../models/User.js';

const devEphemeralSecret = crypto.randomBytes(32).toString('hex');

export function getJwtSecret(): string {
  if (env.jwtSecret) return env.jwtSecret;
  if (env.nodeEnv === 'production') {
    throw new Error('JWT_SECRET must be set in production.');
  }
  return devEphemeralSecret;
}

export interface AuthRequest extends Request {
  user?: IUser;
  userId?: string;
}

export async function requireAuth(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401, 'UNAUTHORIZED'));
    }

    const decoded = jwt.verify(token, getJwtSecret()) as { sub: string };
    const user = await User.findById(decoded.sub);
    if (!user) {
      return next(new AppError('User account no longer exists.', 401, 'UNAUTHORIZED'));
    }

    req.user = user;
    req.userId = user._id.toString();
    next();
  } catch {
    next(new AppError('Invalid or expired session token. Please log in again.', 401, 'UNAUTHORIZED'));
  }
}
