import { Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import fs from 'fs/promises';
import { z } from 'zod';
import { AuthRequest } from '../middleware/auth.js';
import { serializeUser } from './authController.js';
import { User } from '../models/User.js';
import { StudyDocument } from '../models/StudyDocument.js';
import { DocumentChunk } from '../models/DocumentChunk.js';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { Quiz } from '../models/Quiz.js';
import { QuizAttempt } from '../models/QuizAttempt.js';
import { TopicMastery } from '../models/TopicMastery.js';
import { Flashcard } from '../models/Flashcard.js';
import { StudyTask } from '../models/StudyTask.js';
import { StudySession } from '../models/StudySession.js';
import { RevisionSchedule } from '../models/RevisionSchedule.js';
import { Notification } from '../models/Notification.js';
import { AppError } from '../utils/AppError.js';

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  avatarUrl: z.string().trim().max(500).optional(),
  university: z.string().trim().max(120).optional(),
  program: z.string().trim().max(120).optional(),
  semester: z.string().trim().max(50).optional(),
  preferences: z
    .object({
      theme: z.enum(['light', 'lavender']).optional(),
      emailNotifications: z.boolean().optional(),
      studyReminders: z.boolean().optional(),
      explanationLanguage: z.string().trim().min(2).max(40).optional(),
      dailyStudyGoalMinutes: z.number().int().min(10).max(720).optional(),
    })
    .optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters.')
    .regex(/[A-Z]/, 'Password must include an uppercase letter.')
    .regex(/[0-9]/, 'Password must include a number.'),
});

const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Password confirmation is required to delete your account.'),
});

export async function getProfile(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      return next(new AppError('Unauthorized.', 401, 'UNAUTHORIZED'));
    }
    res.json({ success: true, user: serializeUser(req.user) });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = updateProfileSchema.parse(req.body);
    const user = await User.findById(req.userId);
    if (!user) {
      return next(new AppError('User not found.', 404, 'USER_NOT_FOUND'));
    }

    if (parsed.fullName !== undefined) user.fullName = parsed.fullName;
    if (parsed.avatarUrl !== undefined) user.avatarUrl = parsed.avatarUrl;
    if (parsed.university !== undefined) user.university = parsed.university;
    if (parsed.program !== undefined) user.program = parsed.program;
    if (parsed.semester !== undefined) user.semester = parsed.semester;

    if (parsed.preferences) {
      user.preferences = {
        ...user.preferences,
        ...parsed.preferences,
      };
    }

    await user.save();
    res.json({ success: true, user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = changePasswordSchema.parse(req.body);
    const user = await User.findById(req.userId).select('+passwordHash');
    if (!user) {
      return next(new AppError('User not found.', 404, 'USER_NOT_FOUND'));
    }

    const valid = await bcrypt.compare(parsed.currentPassword, user.passwordHash);
    if (!valid) {
      return next(new AppError('Current password is incorrect.', 400, 'INVALID_PASSWORD'));
    }

    user.passwordHash = await bcrypt.hash(parsed.newPassword, 12);
    await user.save();

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
}

export async function deleteAccount(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = deleteAccountSchema.parse(req.body);
    const userId = req.userId!;

    const user = await User.findById(userId).select('+passwordHash');
    if (!user) {
      return next(new AppError('User not found.', 404, 'USER_NOT_FOUND'));
    }

    const valid = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!valid) {
      return next(
        new AppError('Incorrect password. Account was not deleted.', 400, 'INVALID_PASSWORD')
      );
    }

    const docs = await StudyDocument.find({ userId });
    for (const doc of docs) {
      if (doc.filePath) {
        await fs.unlink(doc.filePath).catch(() => {});
      }
    }

    await Promise.all([
      StudyDocument.deleteMany({ userId }),
      DocumentChunk.deleteMany({ userId }),
      Conversation.deleteMany({ userId }),
      Message.deleteMany({ userId }),
      Quiz.deleteMany({ userId }),
      QuizAttempt.deleteMany({ userId }),
      TopicMastery.deleteMany({ userId }),
      Flashcard.deleteMany({ userId }),
      StudyTask.deleteMany({ userId }),
      StudySession.deleteMany({ userId }),
      RevisionSchedule.deleteMany({ userId }),
      Notification.deleteMany({ userId }),
    ]);

    await user.deleteOne();
    res.json({ success: true, message: 'Your account and all study data have been deleted.' });
  } catch (err) {
    next(err);
  }
}
