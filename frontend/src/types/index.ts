export interface User {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  university?: string;
  program?: string;
  semester?: string;
  preferences?: {
    theme?: 'light' | 'lavender';
    emailNotifications?: boolean;
    studyReminders?: boolean;
    explanationLanguage?: string;
    dailyStudyGoalMinutes?: number;
  };
  createdAt?: string;
}

export interface StudyDocument {
  _id: string;
  title: string;
  originalFileName: string;
  subject: string;
  pageCount: number;
  fileSize: number;
  status: 'uploading' | 'processing' | 'ready' | 'failed';
  errorMessage?: string;
  extractedTopics: string[];
  chunkCount?: number;
  lastStudiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SourceReference {
  documentId: string;
  documentTitle: string;
  pageNumber: number;
  excerpt: string;
  score?: number;
}

export interface ChatMessageItem {
  _id: string;
  role: 'user' | 'assistant';
  content: string;
  groundingType?: 'document' | 'general' | 'mixed' | 'insufficient';
  sources?: SourceReference[];
  createdAt: string;
}

export interface ConversationItem {
  _id: string;
  title: string;
  documentId?: string;
  documentTitle?: string;
  updatedAt: string;
  createdAt: string;
}

export interface QuizQuestionItem {
  _id?: string;
  questionText: string;
  type: 'mcq' | 'short_answer';
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  options?: string[];
  correctAnswer: string;
  explanation: string;
  sourcePage?: number;
  sourceExcerpt?: string;
}

export interface QuizItem {
  _id: string;
  title: string;
  subject: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  documentId?: string;
  documentTitle?: string;
  questionCount: number;
  timeLimitMinutes?: number;
  questions: QuizQuestionItem[];
  createdAt: string;
}

export interface QuizAnswerResult {
  questionIndex: number;
  questionText: string;
  type: 'mcq' | 'short_answer';
  topic: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string;
  sourcePage?: number;
  sourceExcerpt?: string;
}

export interface QuizAttemptItem {
  _id: string;
  quizId: string;
  quizTitle: string;
  subject: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  timeTakenSeconds: number;
  topicBreakdown: Array<{
    topic: string;
    correct: number;
    total: number;
    percentage: number;
  }>;
  answers: QuizAnswerResult[];
  completedAt: string;
}

export interface TopicMasteryItem {
  _id: string;
  topic: string;
  subject: string;
  masteryScore: number;
  previousMasteryScore: number;
  learningLevel: 'Foundation' | 'Guided Practice' | 'Intermediate' | 'Strong / Revision';
  attemptsCount: number;
  recentAccuracy: number;
  trend: 'up' | 'down' | 'stable';
  lastAssessedAt: string;
}

export interface AdaptiveRecommendation {
  id: string;
  topic: string;
  subject: string;
  masteryScore: number;
  priority: 'high' | 'medium' | 'low';
  recommendedAction: 'revise' | 'practice_easy' | 'practice_medium' | 'practice_hard' | 'review_mistakes';
  title: string;
  description: string;
  suggestedDurationMinutes: number;
}

export interface FlashcardItem {
  _id: string;
  front: string;
  back: string;
  topic: string;
  subject: string;
  documentId?: string;
  sourcePage?: number;
  status: 'new' | 'needs_revision' | 'known';
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: string;
  lastReviewedAt?: string;
}

export interface StudyTaskItem {
  _id: string;
  title: string;
  subject: string;
  topic: string;
  scheduledDate: string;
  durationMinutes: number;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  source: 'manual' | 'ai_recommendation';
  notes?: string;
}
