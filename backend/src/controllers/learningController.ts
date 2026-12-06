import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.js';
import { TopicMastery } from '../models/TopicMastery.js';
import { StudyDocument } from '../models/StudyDocument.js';
import { QuizAttempt } from '../models/QuizAttempt.js';
import { Notification } from '../models/Notification.js';
import {
  buildAdaptiveRecommendations,
  getDashboardOverviewData,
} from '../services/learning/adaptiveEngine.js';

export async function getLearningOverview(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const overview = await getDashboardOverviewData(req.userId!);
    res.json({ success: true, ...overview });
  } catch (err) {
    next(err);
  }
}

export async function getTopicMasteries(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const masteries = await TopicMastery.find({ userId: req.userId }).sort({
      masteryScore: 1,
    });
    res.json({
      success: true,
      heuristicNote:
        'Mastery is calculated with a transparent heuristic: New Mastery = 0.7 × Recent Accuracy + 0.3 × Previous Mastery (0–100 scale). This is an educational guidance metric, not a scientifically validated measurement.',
      masteries,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAdaptiveRecommendations(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const [masteries, documents] = await Promise.all([
      TopicMastery.find({ userId: req.userId }).sort({ masteryScore: 1 }),
      StudyDocument.find({ userId: req.userId, status: 'ready' }),
    ]);

    const assessedKeys = new Set(
      masteries.map((m) => `${m.subject.toLowerCase()}::${m.topic.toLowerCase()}`)
    );
    const unassessed: Array<{ topic: string; subject: string }> = [];
    for (const doc of documents) {
      for (const topic of doc.extractedTopics) {
        const k = `${doc.subject.toLowerCase()}::${topic.toLowerCase()}`;
        if (!assessedKeys.has(k)) {
          assessedKeys.add(k);
          unassessed.push({ topic, subject: doc.subject });
        }
      }
    }

    const recommendations = buildAdaptiveRecommendations(masteries, unassessed);
    res.json({ success: true, recommendations });
  } catch (err) {
    next(err);
  }
}

export async function getLearningPath(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const [masteries, documents, attempts] = await Promise.all([
      TopicMastery.find({ userId: req.userId }).sort({ masteryScore: 1 }),
      StudyDocument.find({ userId: req.userId, status: 'ready' }),
      QuizAttempt.find({ userId: req.userId }).sort({ completedAt: -1 }).limit(10),
    ]);

    const assessedKeys = new Set(
      masteries.map((m) => `${m.subject.toLowerCase()}::${m.topic.toLowerCase()}`)
    );
    const unassessed: Array<{ topic: string; subject: string }> = [];
    for (const doc of documents) {
      for (const topic of doc.extractedTopics) {
        const k = `${doc.subject.toLowerCase()}::${topic.toLowerCase()}`;
        if (!assessedKeys.has(k)) {
          assessedKeys.add(k);
          unassessed.push({ topic, subject: doc.subject });
        }
      }
    }

    const recommendations = buildAdaptiveRecommendations(masteries, unassessed);

    const completedTopics = masteries.filter((m) => m.masteryScore >= 85);
    const weakTopics = masteries.filter((m) => m.masteryScore < 70);
    const intermediateTopics = masteries.filter(
      (m) => m.masteryScore >= 70 && m.masteryScore < 85
    );

    const avgMastery =
      masteries.length > 0
        ? Math.round(masteries.reduce((sum, m) => sum + m.masteryScore, 0) / masteries.length)
        : 0;

    let currentStage = 'Getting Started';
    if (masteries.length > 0) {
      if (avgMastery < 40) currentStage = 'Foundation';
      else if (avgMastery < 70) currentStage = 'Guided Practice';
      else if (avgMastery < 85) currentStage = 'Intermediate';
      else currentStage = 'Strong / Exam Ready';
    }

    const nextRecommendation = recommendations[0] || null;

    res.json({
      success: true,
      currentStage,
      averageMastery: masteries.length > 0 ? avgMastery : null,
      heuristicNote:
        'Mastery uses New Mastery = 0.7 × Recent Accuracy + 0.3 × Previous Mastery (initial heuristic for study guidance).',
      masteries,
      completedTopics,
      intermediateTopics,
      weakTopics,
      unassessedTopics: unassessed,
      recommendedNextTopic: nextRecommendation,
      recommendations,
      recentAttemptsCount: attempts.length,
    });
  } catch (err) {
    next(err);
  }
}

export async function getNotifications(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const notifications = await Notification.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .limit(15);
    res.json({
      success: true,
      notifications: notifications.map((n) => ({
        id: n._id.toString(),
        title: n.title,
        message: n.message,
        read: n.read,
        link: n.link,
        createdAt: n.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationsRead(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await Notification.updateMany({ userId: req.userId, read: false }, { read: true });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}
