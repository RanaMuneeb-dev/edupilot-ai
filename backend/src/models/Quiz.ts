import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IQuizQuestion {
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

export interface IQuiz extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  documentId?: Types.ObjectId;
  documentTitle?: string;
  title: string;
  subject: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  questionCount: number;
  timeLimitMinutes?: number;
  questions: IQuizQuestion[];
  createdAt: Date;
  updatedAt: Date;
}

const QuizQuestionSchema = new Schema<IQuizQuestion>(
  {
    questionText: { type: String, required: true },
    type: { type: String, enum: ['mcq', 'short_answer'], required: true },
    topic: { type: String, required: true, trim: true },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    options: { type: [String], default: undefined },
    correctAnswer: { type: String, required: true },
    explanation: { type: String, required: true },
    sourcePage: { type: Number },
    sourceExcerpt: { type: String },
  },
  { _id: true }
);

const QuizSchema = new Schema<IQuiz>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    documentId: { type: Schema.Types.ObjectId, ref: 'StudyDocument' },
    documentTitle: { type: String },
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    topic: { type: String, required: true, trim: true },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    questionCount: { type: Number, required: true },
    timeLimitMinutes: { type: Number },
    questions: { type: [QuizQuestionSchema], required: true },
  },
  { timestamps: true }
);

QuizSchema.index({ userId: 1, createdAt: -1 });

export const Quiz = mongoose.model<IQuiz>('Quiz', QuizSchema);
