import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middleware/auth.js';
import { Flashcard } from '../models/Flashcard.js';
import { StudyDocument } from '../models/StudyDocument.js';
import { StudySession } from '../models/StudySession.js';
import { RevisionSchedule } from '../models/RevisionSchedule.js';
import { AppError } from '../utils/AppError.js';
import { retrieveRelevantChunks } from '../services/ai/ragService.js';
import {
  generateCompletion,
  extractJsonFromAiResponse,
} from '../services/ai/aiService.js';

const generateFlashcardsSchema = z.object({
  documentId: z.string().optional(),
  subject: z.string().trim().min(1).max(100),
  topic: z.string().trim().min(1).max(120),
  count: z.number().int().min(2).max(15).default(6),
});

const createFlashcardSchema = z.object({
  front: z.string().trim().min(2, 'Front question is required.').max(500),
  back: z.string().trim().min(2, 'Back answer is required.').max(1500),
  topic: z.string().trim().min(1, 'Topic is required.').max(120),
  subject: z.string().trim().min(1).max(100).default('General'),
});

const updateFlashcardSchema = z.object({
  reviewResult: z.enum(['known', 'needs_revision']).optional(),
  front: z.string().trim().min(2).max(500).optional(),
  back: z.string().trim().min(2).max(1500).optional(),
});

const aiFlashcardOutputSchema = z.object({
  flashcards: z
    .array(
      z.object({
        front: z.string().trim().min(3),
        back: z.string().trim().min(3),
        sourcePage: z.number().int().positive().optional(),
      })
    )
    .min(1),
});

export async function generateFlashcards(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = generateFlashcardsSchema.parse(req.body);
    const userId = req.userId!;

    if (parsed.documentId) {
      const doc = await StudyDocument.findOne({ _id: parsed.documentId, userId });
      if (!doc) {
        return next(new AppError('Selected document not found.', 404, 'DOCUMENT_NOT_FOUND'));
      }
      if (doc.status !== 'ready') {
        return next(new AppError('Document is not ready yet.', 400, 'DOCUMENT_NOT_READY'));
      }
    }

    const retrieved = await retrieveRelevantChunks({
      userId,
      query: `${parsed.subject} ${parsed.topic}`,
      documentId: parsed.documentId,
      topK: 6,
    });

    const allowedPages = new Set(retrieved.map((r) => r.pageNumber));
    const excerptsText =
      retrieved.length > 0
        ? retrieved
            .map(
              (r, idx) =>
                `[Excerpt ${idx + 1} | Page ${r.pageNumber}]\n${r.content}`
            )
            .join('\n\n')
        : `No document excerpts provided. Create university-level study flashcards on ${parsed.subject}: ${parsed.topic}.`;

    const raw = await generateCompletion({
      messages: [
        {
          role: 'system',
          content: `Generate ${parsed.count} concise study flashcards for Subject "${parsed.subject}", Topic "${parsed.topic}".
Each flashcard has a clear question/prompt on "front" and a concise, accurate answer on "back".
Only set "sourcePage" to a page number present in [Excerpt ... | Page X].
Return valid JSON:
{ "flashcards": [{ "front": "...", "back": "...", "sourcePage": 1 }] }`,
        },
        {
          role: 'user',
          content: excerptsText,
        },
      ],
      temperature: 0.3,
      jsonMode: true,
    });

    let validated;
    try {
      const json = extractJsonFromAiResponse<unknown>(raw);
      validated = aiFlashcardOutputSchema.parse(json);
    } catch {
      throw new AppError(
        'AI returned invalid flashcard data. Please try again.',
        502,
        'AI_INVALID_OUTPUT'
      );
    }

    const toInsert = validated.flashcards.slice(0, parsed.count).map((fc) => ({
      userId,
      documentId: parsed.documentId || undefined,
      front: fc.front,
      back: fc.back,
      topic: parsed.topic,
      subject: parsed.subject,
      sourcePage: fc.sourcePage && allowedPages.has(fc.sourcePage) ? fc.sourcePage : undefined,
      status: 'new' as const,
      intervalDays: 0,
      easeFactor: 2.5,
      repetitions: 0,
      nextReviewAt: new Date(),
    }));

    const created = await Flashcard.insertMany(toInsert);
    res.status(201).json({ success: true, flashcards: created });
  } catch (err) {
    next(err);
  }
}

export async function createFlashcard(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = createFlashcardSchema.parse(req.body);
    const card = await Flashcard.create({
      userId: req.userId!,
      front: parsed.front,
      back: parsed.back,
      topic: parsed.topic,
      subject: parsed.subject,
      status: 'new',
      nextReviewAt: new Date(),
    });
    res.status(201).json({ success: true, flashcard: card });
  } catch (err) {
    next(err);
  }
}

export async function listFlashcards(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const filter: Record<string, unknown> = { userId: req.userId };
    if (typeof req.query.status === 'string' && req.query.status !== 'all') {
      filter.status = req.query.status;
    }
    if (req.query.dueOnly === 'true') {
      filter.nextReviewAt = { $lte: new Date() };
    }

    const flashcards = await Flashcard.find(filter).sort({ nextReviewAt: 1, createdAt: -1 });
    res.json({ success: true, flashcards });
  } catch (err) {
    next(err);
  }
}

export async function updateFlashcard(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = updateFlashcardSchema.parse(req.body);
    const card = await Flashcard.findOne({ _id: req.params.id, userId: req.userId });
    if (!card) {
      return next(new AppError('Flashcard not found.', 404, 'FLASHCARD_NOT_FOUND'));
    }

    if (parsed.front !== undefined) card.front = parsed.front;
    if (parsed.back !== undefined) card.back = parsed.back;

    if (parsed.reviewResult) {
      const now = new Date();
      card.lastReviewedAt = now;

      if (parsed.reviewResult === 'needs_revision') {
        card.status = 'needs_revision';
        card.repetitions = 0;
        card.intervalDays = 0;
        card.easeFactor = Math.max(1.3, card.easeFactor - 0.2);
        card.nextReviewAt = new Date(now.getTime() + 12 * 60 * 60 * 1000);

        await RevisionSchedule.create({
          userId: req.userId!,
          topic: card.topic,
          subject: card.subject,
          dueDate: card.nextReviewAt,
          intervalDays: 1,
          reason: 'Marked as Needs Revision in flashcards',
        });
      } else {
        card.status = 'known';
        card.repetitions += 1;
        if (card.repetitions === 1) {
          card.intervalDays = 1;
        } else if (card.repetitions === 2) {
          card.intervalDays = 3;
        } else {
          card.intervalDays = Math.min(60, Math.round(card.intervalDays * card.easeFactor));
        }
        card.easeFactor = Math.min(2.8, card.easeFactor + 0.1);
        card.nextReviewAt = new Date(
          now.getTime() + card.intervalDays * 24 * 60 * 60 * 1000
        );
      }

      await StudySession.create({
        userId: req.userId!,
        activityType: 'flashcards',
        subject: card.subject,
        topic: card.topic,
        durationMinutes: 2,
      });
    }

    await card.save();
    res.json({ success: true, flashcard: card });
  } catch (err) {
    next(err);
  }
}

export async function deleteFlashcard(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const card = await Flashcard.findOne({ _id: req.params.id, userId: req.userId });
    if (!card) {
      return next(new AppError('Flashcard not found.', 404, 'FLASHCARD_NOT_FOUND'));
    }
    await card.deleteOne();
    res.json({ success: true, message: 'Flashcard deleted.' });
  } catch (err) {
    next(err);
  }
}
