import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IQuizAnswerResult {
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

export interface IQuizAttempt extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  quizId: Types.ObjectId;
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
  answers: IQuizAnswerResult[];
  completedAt: Date;
}

const QuizAnswerResultSchema = new Schema<IQuizAnswerResult>(
  {
    questionIndex: { type: Number, required: true },
    questionText: { type: String, required: true },
    type: { type: String, enum: ['mcq', 'short_answer'], required: true },
    topic: { type: String, required: true },
    userAnswer: { type: String, default: '' },
    correctAnswer: { type: String, required: true },
    isCorrect: { type: Boolean, required: true },
    explanation: { type: String, required: true },
    sourcePage: { type: Number },
    sourceExcerpt: { type: String },
  },
  { _id: false }
);

const QuizAttemptSchema = new Schema<IQuizAttempt>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    quizId: { type: Schema.Types.ObjectId, ref: 'Quiz', required: true, index: true },
    quizTitle: { type: String, required: true },
    subject: { type: String, required: true },
    score: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    percentage: { type: Number, required: true },
    timeTakenSeconds: { type: Number, default: 0 },
    topicBreakdown: [
      {
        topic: { type: String, required: true },
        correct: { type: Number, required: true },
        total: { type: Number, required: true },
        percentage: { type: Number, required: true },
      },
    ],
    answers: { type: [QuizAnswerResultSchema], required: true },
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

QuizAttemptSchema.index({ userId: 1, completedAt: -1 });

export const QuizAttempt = mongoose.model<IQuizAttempt>('QuizAttempt', QuizAttemptSchema);
