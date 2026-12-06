import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { TopicMastery } from '../models/TopicMastery.js';
import { QuizAttempt } from '../models/QuizAttempt.js';
import { StudySession } from '../models/StudySession.js';
import { StudyTask } from '../models/StudyTask.js';
import { Flashcard } from '../models/Flashcard.js';

function getStartDate(range: string): Date | null {
  const now = new Date();
  switch (range) {
    case '7d':
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    case '30d':
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    case '90d':
      return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    default:
      return null;
  }
}

export async function getAnalyticsOverview(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const range = typeof req.query.range === 'string' ? req.query.range : '30d';
    const since = getStartDate(range);

    const sessionFilter: Record<string, unknown> = { userId };
    const attemptFilter: Record<string, unknown> = { userId };
    const taskFilter: Record<string, unknown> = { userId, completed: true };

    if (since) {
      sessionFilter.recordedAt = { $gte: since };
      attemptFilter.completedAt = { $gte: since };
      taskFilter.completedAt = { $gte: since };
    }

    const [masteries, sessions, attempts, completedTasks, flashcards] = await Promise.all([
      TopicMastery.find({ userId }).sort({ masteryScore: -1 }),
      StudySession.find(sessionFilter).sort({ recordedAt: 1 }),
      QuizAttempt.find(attemptFilter).sort({ completedAt: 1 }),
      StudyTask.find(taskFilter).sort({ completedAt: -1 }),
      Flashcard.find({ userId }),
    ]);

    const totalMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    const studyHours = Number((totalMinutes / 60).toFixed(1));
    const overallMastery =
      masteries.length > 0
        ? Math.round(masteries.reduce((acc, m) => acc + m.masteryScore, 0) / masteries.length)
        : null;

    const avgQuizScore =
      attempts.length > 0
        ? Math.round(attempts.reduce((acc, a) => acc + a.percentage, 0) / attempts.length)
        : null;

    const strongestTopics = masteries.filter((m) => m.masteryScore >= 70).slice(0, 5);
    const weakestTopics = [...masteries]
      .sort((a, b) => a.masteryScore - b.masteryScore)
      .slice(0, 5);

    // Group study hours by date
    const dailyMap = new Map<string, number>();
    for (const s of sessions) {
      const dateKey = new Date(s.recordedAt).toISOString().slice(0, 10);
      dailyMap.set(dateKey, (dailyMap.get(dateKey) || 0) + s.durationMinutes);
    }

    const studyTimeline = [...dailyMap.entries()].map(([date, minutes]) => ({
      date,
      label: new Date(`${date}T12:00:00`).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
      hours: Number((minutes / 60).toFixed(2)),
      minutes,
    }));

    res.json({
      success: true,
      range,
      summary: {
        overallMastery,
        studyHours,
        quizzesCompleted: attempts.length,
        avgQuizScore,
        completedTasksCount: completedTasks.length,
        knownFlashcardsCount: flashcards.filter((f) => f.status === 'known').length,
        totalFlashcardsCount: flashcards.length,
      },
      studyTimeline,
      strongestTopics,
      weakestTopics,
      topicAccuracy: masteries.map((m) => ({
        topic: m.topic,
        subject: m.subject,
        masteryScore: m.masteryScore,
        recentAccuracy: m.recentAccuracy,
        attemptsCount: m.attemptsCount,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function getAnalyticsPerformance(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const range = typeof req.query.range === 'string' ? req.query.range : '30d';
    const since = getStartDate(range);

    const filter: Record<string, unknown> = { userId };
    if (since) filter.completedAt = { $gte: since };

    const attempts = await QuizAttempt.find(filter).sort({ completedAt: 1 });
    const performanceTrend = attempts.map((a) => ({
      id: a._id.toString(),
      title: a.quizTitle,
      subject: a.subject,
      percentage: a.percentage,
      score: a.score,
      totalQuestions: a.totalQuestions,
      date: new Date(a.completedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
    }));

    res.json({ success: true, range, performanceTrend });
  } catch (err) {
    next(err);
  }
}

export async function getAnalyticsActivity(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const range = typeof req.query.range === 'string' ? req.query.range : '30d';
    const since = getStartDate(range);

    const filter: Record<string, unknown> = { userId };
    if (since) filter.recordedAt = { $gte: since };

    const sessions = await StudySession.find(filter).sort({ recordedAt: -1 }).limit(100);
    res.json({ success: true, range, sessions });
  } catch (err) {
    next(err);
  }
}
