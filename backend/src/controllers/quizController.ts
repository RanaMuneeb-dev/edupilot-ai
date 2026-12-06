import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middleware/auth.js';
import { Quiz } from '../models/Quiz.js';
import { QuizAttempt } from '../models/QuizAttempt.js';
import { StudyDocument } from '../models/StudyDocument.js';
import { StudySession } from '../models/StudySession.js';
import { AppError } from '../utils/AppError.js';
import {
  generateValidatedQuizQuestions,
  gradeAnswer,
} from '../services/quizzes/quizService.js';
import { updateMasteryFromQuizAttempt } from '../services/learning/adaptiveEngine.js';

const generateQuizSchema = z.object({
  documentId: z.string().optional(),
  subject: z.string().trim().min(1, 'Subject is required.').max(100),
  topic: z.string().trim().min(1, 'Topic is required.').max(120),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  questionCount: z.number().int().min(1).max(15).default(5),
  questionType: z.enum(['mcq', 'short_answer', 'mixed']).default('mixed'),
  timeLimitMinutes: z.number().int().min(1).max(120).optional(),
});

const submitQuizSchema = z.object({
  answers: z.array(
    z.object({
      questionIndex: z.number().int().min(0),
      answer: z.string().default(''),
    })
  ),
  timeTakenSeconds: z.number().int().min(0).default(0),
});

export async function generateQuiz(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = generateQuizSchema.parse(req.body);
    const userId = req.userId!;

    let docTitle: string | undefined;
    if (parsed.documentId) {
      const doc = await StudyDocument.findOne({ _id: parsed.documentId, userId });
      if (!doc) {
        return next(new AppError('Selected document not found.', 404, 'DOCUMENT_NOT_FOUND'));
      }
      if (doc.status !== 'ready') {
        return next(new AppError('Document is not ready yet.', 400, 'DOCUMENT_NOT_READY'));
      }
      docTitle = doc.title;
    }

    const generated = await generateValidatedQuizQuestions({
      userId,
      documentId: parsed.documentId,
      documentTitle: docTitle,
      subject: parsed.subject,
      topic: parsed.topic,
      difficulty: parsed.difficulty,
      questionCount: parsed.questionCount,
      questionType: parsed.questionType,
    });

    const quiz = await Quiz.create({
      userId,
      documentId: parsed.documentId || undefined,
      documentTitle: docTitle,
      title: generated.title,
      subject: parsed.subject,
      topic: parsed.topic,
      difficulty: parsed.difficulty,
      questionCount: generated.questions.length,
      timeLimitMinutes: parsed.timeLimitMinutes,
      questions: generated.questions,
    });

    res.status(201).json({ success: true, quiz });
  } catch (err) {
    next(err);
  }
}

export async function listQuizzes(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const quizzes = await Quiz.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, quizzes });
  } catch (err) {
    next(err);
  }
}

export async function getQuizById(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const quiz = await Quiz.findOne({ _id: req.params.id, userId: req.userId });
    if (!quiz) {
      return next(new AppError('Quiz not found.', 404, 'QUIZ_NOT_FOUND'));
    }
    res.json({ success: true, quiz });
  } catch (err) {
    next(err);
  }
}

export async function submitQuiz(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = submitQuizSchema.parse(req.body);
    const userId = req.userId!;

    const quiz = await Quiz.findOne({ _id: req.params.id, userId });
    if (!quiz) {
      return next(new AppError('Quiz not found.', 404, 'QUIZ_NOT_FOUND'));
    }

    const answerMap = new Map<number, string>();
    for (const a of parsed.answers) {
      answerMap.set(a.questionIndex, a.answer);
    }

    const topicStats = new Map<string, { correct: number; total: number }>();
    let totalCorrect = 0;

    const evaluatedAnswers = quiz.questions.map((q, idx) => {
      const userAnswer = answerMap.get(idx) ?? '';
      const isCorrect = gradeAnswer(q, userAnswer);
      if (isCorrect) totalCorrect += 1;

      const tKey = q.topic || quiz.topic;
      const cur = topicStats.get(tKey) || { correct: 0, total: 0 };
      cur.total += 1;
      if (isCorrect) cur.correct += 1;
      topicStats.set(tKey, cur);

      return {
        questionIndex: idx,
        questionText: q.questionText,
        type: q.type,
        topic: tKey,
        userAnswer,
        correctAnswer: q.correctAnswer,
        isCorrect,
        explanation: q.explanation,
        sourcePage: q.sourcePage,
        sourceExcerpt: q.sourceExcerpt,
      };
    });

    const totalQuestions = quiz.questions.length;
    const percentage = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

    const topicBreakdown = [...topicStats.entries()].map(([topic, stats]) => ({
      topic,
      correct: stats.correct,
      total: stats.total,
      percentage: Math.round((stats.correct / stats.total) * 100),
    }));

    const attempt = await QuizAttempt.create({
      userId,
      quizId: quiz._id,
      quizTitle: quiz.title,
      subject: quiz.subject,
      score: totalCorrect,
      totalQuestions,
      percentage,
      timeTakenSeconds: parsed.timeTakenSeconds,
      topicBreakdown,
      answers: evaluatedAnswers,
      completedAt: new Date(),
    });

    await StudySession.create({
      userId,
      activityType: 'quiz',
      subject: quiz.subject,
      topic: quiz.topic,
      documentId: quiz.documentId,
      durationMinutes: Math.max(2, Math.ceil(parsed.timeTakenSeconds / 60) || 5),
    });

    const updatedMasteries = await updateMasteryFromQuizAttempt(
      userId,
      quiz.subject,
      topicBreakdown
    );

    res.status(201).json({
      success: true,
      attempt,
      updatedMasteries,
    });
  } catch (err) {
    next(err);
  }
}

export async function getQuizHistory(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const attempts = await QuizAttempt.find({ userId: req.userId })
      .sort({ completedAt: -1 })
      .limit(50);
    res.json({ success: true, attempts });
  } catch (err) {
    next(err);
  }
}
