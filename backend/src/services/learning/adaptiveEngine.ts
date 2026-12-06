import { Types } from 'mongoose';
import { TopicMastery, ITopicMastery, LearningLevel } from '../../models/TopicMastery.js';
import { StudyDocument } from '../../models/StudyDocument.js';
import { QuizAttempt } from '../../models/QuizAttempt.js';
import { StudySession } from '../../models/StudySession.js';
import { Conversation } from '../../models/Conversation.js';
import { Flashcard } from '../../models/Flashcard.js';
import { Notification } from '../../models/Notification.js';

export function classifyLearningLevel(masteryScore: number): LearningLevel {
  if (masteryScore < 40) return 'Foundation';
  if (masteryScore < 70) return 'Guided Practice';
  if (masteryScore < 85) return 'Intermediate';
  return 'Strong / Revision';
}

/**
 * Transparent mastery heuristic (not a clinically/scientifically validated measurement):
 *   New Mastery = 0.7 * Recent Accuracy + 0.3 * Previous Mastery
 * When no prior assessment exists for a topic, mastery initializes to Recent Accuracy.
 */
export async function updateMasteryFromQuizAttempt(
  userId: string | Types.ObjectId,
  subject: string,
  topicBreakdown: Array<{ topic: string; correct: number; total: number; percentage: number }>
): Promise<ITopicMastery[]> {
  const updatedRecords: ITopicMastery[] = [];

  for (const item of topicBreakdown) {
    if (item.total <= 0) continue;
    const recentAccuracy = Math.round(item.percentage);
    const existing = await TopicMastery.findOne({
      userId,
      topic: item.topic,
      subject,
    });

    if (!existing) {
      const created = await TopicMastery.create({
        userId,
        topic: item.topic,
        subject,
        masteryScore: recentAccuracy,
        previousMasteryScore: recentAccuracy,
        learningLevel: classifyLearningLevel(recentAccuracy),
        attemptsCount: 1,
        recentAccuracy,
        trend: 'stable',
        lastAssessedAt: new Date(),
      });
      updatedRecords.push(created);
    } else {
      const prev = existing.masteryScore;
      const newMastery = Math.round(0.7 * recentAccuracy + 0.3 * prev);
      const diff = newMastery - prev;
      const trend: 'up' | 'down' | 'stable' = diff >= 2 ? 'up' : diff <= -2 ? 'down' : 'stable';

      existing.previousMasteryScore = prev;
      existing.masteryScore = newMastery;
      existing.learningLevel = classifyLearningLevel(newMastery);
      existing.attemptsCount += 1;
      existing.recentAccuracy = recentAccuracy;
      existing.trend = trend;
      existing.lastAssessedAt = new Date();
      await existing.save();
      updatedRecords.push(existing);

      if (prev >= 85 && newMastery < prev) {
        await Notification.create({
          userId,
          title: `Revision recommended: ${item.topic}`,
          message: `Your mastery in ${item.topic} dipped from ${prev}% to ${newMastery}%. Schedule a quick revision session.`,
          type: 'mastery',
          link: '/learning-path',
        });
      }
    }
  }

  return updatedRecords;
}

export interface AdaptiveRecommendation {
  id: string;
  topic: string;
  subject: string;
  masteryScore: number;
  priority: 'high' | 'medium' | 'low';
  recommendedAction:
    | 'revise'
    | 'practice_easy'
    | 'practice_medium'
    | 'practice_hard'
    | 'review_mistakes';
  title: string;
  description: string;
  suggestedDurationMinutes: number;
}

export function buildAdaptiveRecommendations(
  masteries: ITopicMastery[],
  unassessedTopics: Array<{ topic: string; subject: string }>
): AdaptiveRecommendation[] {
  const recommendations: AdaptiveRecommendation[] = [];

  // Sort weakest first, with declining strong topics prioritized
  const sorted = [...masteries].sort((a, b) => {
    const aDecliningStrong = a.previousMasteryScore >= 85 && a.trend === 'down' ? -30 : 0;
    const bDecliningStrong = b.previousMasteryScore >= 85 && b.trend === 'down' ? -30 : 0;
    return a.masteryScore + aDecliningStrong - (b.masteryScore + bDecliningStrong);
  });

  for (const m of sorted) {
    if (m.previousMasteryScore >= 85 && m.trend === 'down') {
      recommendations.push({
        id: `rec-${m._id}`,
        topic: m.topic,
        subject: m.subject,
        masteryScore: m.masteryScore,
        priority: 'high',
        recommendedAction: 'revise',
        title: `Revise ${m.topic} (declining mastery)`,
        description: `${m.topic} dropped from ${m.previousMasteryScore}% to ${m.masteryScore}%. Revisit key concepts and flashcards before it slips further.`,
        suggestedDurationMinutes: 20,
      });
    } else if (m.masteryScore < 40) {
      recommendations.push({
        id: `rec-${m._id}`,
        topic: m.topic,
        subject: m.subject,
        masteryScore: m.masteryScore,
        priority: 'high',
        recommendedAction: 'practice_easy',
        title: `Build foundation in ${m.topic}`,
        description: `Mastery is currently ${m.masteryScore}% (Foundation). Ask AI Tutor for a simple explanation and take an easy practice quiz.`,
        suggestedDurationMinutes: 30,
      });
    } else if (m.masteryScore < 70) {
      recommendations.push({
        id: `rec-${m._id}`,
        topic: m.topic,
        subject: m.subject,
        masteryScore: m.masteryScore,
        priority: 'medium',
        recommendedAction: 'practice_easy',
        title: `Guided practice on ${m.topic}`,
        description: `At ${m.masteryScore}% mastery (Guided Practice), targeted practice quizzes and mistake reviews will solidify core ideas.`,
        suggestedDurationMinutes: 25,
      });
    } else if (m.masteryScore < 85) {
      recommendations.push({
        id: `rec-${m._id}`,
        topic: m.topic,
        subject: m.subject,
        masteryScore: m.masteryScore,
        priority: 'medium',
        recommendedAction: 'practice_medium',
        title: `Take an intermediate ${m.topic} quiz`,
        description: `You are at ${m.masteryScore}% mastery. Challenge yourself with medium-difficulty application questions.`,
        suggestedDurationMinutes: 20,
      });
    } else {
      recommendations.push({
        id: `rec-${m._id}`,
        topic: m.topic,
        subject: m.subject,
        masteryScore: m.masteryScore,
        priority: 'low',
        recommendedAction: 'practice_hard',
        title: `Mastery challenge: ${m.topic}`,
        description: `Strong at ${m.masteryScore}%. Try hard-difficulty synthesis questions or space out flashcard reviews.`,
        suggestedDurationMinutes: 15,
      });
    }
  }

  for (const u of unassessedTopics.slice(0, 3)) {
    recommendations.push({
      id: `rec-new-${u.subject}-${u.topic}`,
      topic: u.topic,
      subject: u.subject,
      masteryScore: 0,
      priority: 'medium',
      recommendedAction: 'practice_easy',
      title: `Assess your baseline on ${u.topic}`,
      description: `Extracted from your ${u.subject} materials with no quiz attempts yet. Take a baseline quiz to measure mastery.`,
      suggestedDurationMinutes: 15,
    });
  }

  return recommendations;
}

export async function getDashboardOverviewData(userId: string) {
  const [documents, quizAttempts, masteries, sessions, conversations, flashcards] =
    await Promise.all([
      StudyDocument.find({ userId }).sort({ updatedAt: -1 }),
      QuizAttempt.find({ userId }).sort({ completedAt: -1 }),
      TopicMastery.find({ userId }).sort({ masteryScore: 1 }),
      StudySession.find({ userId }).sort({ recordedAt: -1 }).limit(200),
      Conversation.find({ userId }).sort({ updatedAt: -1 }).limit(10),
      Flashcard.find({ userId }).limit(100),
    ]);

  const totalMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const totalStudyHours = Number((totalMinutes / 60).toFixed(1));
  const documentsUploaded = documents.length;
  const quizzesCompleted = quizAttempts.length;
  const overallMastery =
    masteries.length > 0
      ? Math.round(masteries.reduce((acc, m) => acc + m.masteryScore, 0) / masteries.length)
      : null;

  // Weekly study activity (last 7 days from actual StudySession records)
  const weeklyActivity: Array<{ day: string; date: string; minutes: number; hours: number }> = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    const dayMinutes = sessions
      .filter((s) => new Date(s.recordedAt).toISOString().slice(0, 10) === key)
      .reduce((acc, s) => acc + s.durationMinutes, 0);
    weeklyActivity.push({
      day: label,
      date: key,
      minutes: dayMinutes,
      hours: Number((dayMinutes / 60).toFixed(2)),
    });
  }

  // Recent quiz performance trend (chronological up to 10 attempts)
  const quizPerformance = [...quizAttempts]
    .slice(0, 10)
    .reverse()
    .map((q) => ({
      id: q._id.toString(),
      title: q.quizTitle.length > 18 ? `${q.quizTitle.slice(0, 18)}…` : q.quizTitle,
      percentage: q.percentage,
      date: new Date(q.completedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }),
    }));

  // Weak topics (lowest mastery < 75, or bottom 4)
  const weakTopics = masteries.slice(0, 5).map((m) => ({
    id: m._id.toString(),
    topic: m.topic,
    subject: m.subject,
    masteryScore: m.masteryScore,
    learningLevel: m.learningLevel,
    trend: m.trend,
  }));

  // Unassessed topics from ready documents
  const assessedTopicKeys = new Set(
    masteries.map((m) => `${m.subject.toLowerCase()}::${m.topic.toLowerCase()}`)
  );
  const unassessedTopics: Array<{ topic: string; subject: string }> = [];
  for (const doc of documents) {
    if (doc.status !== 'ready') continue;
    for (const topic of doc.extractedTopics) {
      const k = `${doc.subject.toLowerCase()}::${topic.toLowerCase()}`;
      if (!assessedTopicKeys.has(k)) {
        assessedTopicKeys.add(k);
        unassessedTopics.push({ topic, subject: doc.subject });
      }
    }
  }

  const recommendations = buildAdaptiveRecommendations(masteries, unassessedTopics).slice(0, 5);

  // Recent activity feed from real events
  const activityEvents: Array<{
    id: string;
    type: 'document' | 'quiz' | 'tutor' | 'mastery';
    title: string;
    detail: string;
    timestamp: Date;
  }> = [];

  for (const doc of documents.slice(0, 4)) {
    activityEvents.push({
      id: `doc-${doc._id}`,
      type: 'document',
      title: `Uploaded ${doc.title}`,
      detail: `${doc.subject} · ${doc.pageCount || 0} pages (${doc.status})`,
      timestamp: doc.createdAt,
    });
  }

  for (const attempt of quizAttempts.slice(0, 4)) {
    activityEvents.push({
      id: `quiz-${attempt._id}`,
      type: 'quiz',
      title: `Completed ${attempt.quizTitle}`,
      detail: `Score: ${attempt.score}/${attempt.totalQuestions} (${attempt.percentage}%)`,
      timestamp: attempt.completedAt,
    });
  }

  for (const conv of conversations.slice(0, 3)) {
    activityEvents.push({
      id: `conv-${conv._id}`,
      type: 'tutor',
      title: `AI Tutor: ${conv.title}`,
      detail: conv.documentTitle ? `Document: ${conv.documentTitle}` : 'Study chat session',
      timestamp: conv.updatedAt,
    });
  }

  for (const m of masteries.slice(0, 3)) {
    activityEvents.push({
      id: `mas-${m._id}`,
      type: 'mastery',
      title: `Mastery updated: ${m.topic}`,
      detail: `${m.masteryScore}% · ${m.learningLevel}`,
      timestamp: m.lastAssessedAt,
    });
  }

  activityEvents.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return {
    stats: {
      totalStudyHours,
      documentsUploaded,
      quizzesCompleted,
      overallMastery,
      flashcardsCount: flashcards.length,
    },
    weeklyActivity,
    quizPerformance,
    topicMasteryChart: masteries.slice(0, 8).map((m) => ({
      topic: m.topic,
      mastery: m.masteryScore,
      subject: m.subject,
    })),
    continueLearning: documents
      .filter((d) => d.status === 'ready')
      .slice(0, 4)
      .map((d) => ({
        id: d._id.toString(),
        title: d.title,
        subject: d.subject,
        topics: d.extractedTopics.slice(0, 3),
        pageCount: d.pageCount,
        lastStudiedAt: d.lastStudiedAt || d.updatedAt,
      })),
    weakTopics,
    recommendations,
    recentActivity: activityEvents.slice(0, 8),
  };
}
