import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middleware/auth.js';
import { StudyTask } from '../models/StudyTask.js';
import { StudySession } from '../models/StudySession.js';
import { AppError } from '../utils/AppError.js';

const createTaskSchema = z.object({
  title: z.string().trim().min(2, 'Task title is required.').max(200),
  subject: z.string().trim().min(1).max(100).default('General'),
  topic: z.string().trim().min(1, 'Topic is required.').max(120),
  scheduledDate: z.string().refine((s) => !isNaN(Date.parse(s)), 'Invalid scheduled date.'),
  durationMinutes: z.number().int().min(5).max(480).default(30),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  source: z.enum(['manual', 'ai_recommendation']).default('manual'),
  notes: z.string().max(1000).optional(),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  subject: z.string().trim().min(1).max(100).optional(),
  topic: z.string().trim().min(1).max(120).optional(),
  scheduledDate: z
    .string()
    .refine((s) => !isNaN(Date.parse(s)), 'Invalid scheduled date.')
    .optional(),
  durationMinutes: z.number().int().min(5).max(480).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  completed: z.boolean().optional(),
  notes: z.string().max(1000).optional(),
});

export async function createTask(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = createTaskSchema.parse(req.body);
    const task = await StudyTask.create({
      userId: req.userId!,
      title: parsed.title,
      subject: parsed.subject,
      topic: parsed.topic,
      scheduledDate: new Date(parsed.scheduledDate),
      durationMinutes: parsed.durationMinutes,
      priority: parsed.priority,
      source: parsed.source,
      notes: parsed.notes,
    });
    res.status(201).json({ success: true, task });
  } catch (err) {
    next(err);
  }
}

export async function listTasks(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const filter: Record<string, unknown> = { userId: req.userId };
    if (req.query.completed === 'true') filter.completed = true;
    if (req.query.completed === 'false') filter.completed = false;

    const tasks = await StudyTask.find(filter).sort({ scheduledDate: 1, createdAt: -1 });
    res.json({ success: true, tasks });
  } catch (err) {
    next(err);
  }
}

export async function updateTask(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = updateTaskSchema.parse(req.body);
    const task = await StudyTask.findOne({ _id: req.params.id, userId: req.userId });
    if (!task) {
      return next(new AppError('Study task not found.', 404, 'TASK_NOT_FOUND'));
    }

    const wasCompleted = task.completed;

    if (parsed.title !== undefined) task.title = parsed.title;
    if (parsed.subject !== undefined) task.subject = parsed.subject;
    if (parsed.topic !== undefined) task.topic = parsed.topic;
    if (parsed.scheduledDate !== undefined) task.scheduledDate = new Date(parsed.scheduledDate);
    if (parsed.durationMinutes !== undefined) task.durationMinutes = parsed.durationMinutes;
    if (parsed.priority !== undefined) task.priority = parsed.priority;
    if (parsed.notes !== undefined) task.notes = parsed.notes;
    if (parsed.completed !== undefined) {
      task.completed = parsed.completed;
      task.completedAt = parsed.completed ? new Date() : undefined;
    }

    await task.save();

    if (!wasCompleted && task.completed) {
      await StudySession.create({
        userId: req.userId!,
        activityType: 'planner',
        subject: task.subject,
        topic: task.topic,
        durationMinutes: task.durationMinutes,
      });
    }

    res.json({ success: true, task });
  } catch (err) {
    next(err);
  }
}

export async function deleteTask(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const task = await StudyTask.findOne({ _id: req.params.id, userId: req.userId });
    if (!task) {
      return next(new AppError('Study task not found.', 404, 'TASK_NOT_FOUND'));
    }
    await task.deleteOne();
    res.json({ success: true, message: 'Study task deleted.' });
  } catch (err) {
    next(err);
  }
}
