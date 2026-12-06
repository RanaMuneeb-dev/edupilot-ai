import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IFlashcard extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  documentId?: Types.ObjectId;
  front: string;
  back: string;
  topic: string;
  subject: string;
  sourcePage?: number;
  status: 'new' | 'needs_revision' | 'known';
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: Date;
  lastReviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const FlashcardSchema = new Schema<IFlashcard>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    documentId: { type: Schema.Types.ObjectId, ref: 'StudyDocument' },
    front: { type: String, required: true },
    back: { type: String, required: true },
    topic: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true, default: 'General' },
    sourcePage: { type: Number },
    status: {
      type: String,
      enum: ['new', 'needs_revision', 'known'],
      default: 'new',
    },
    intervalDays: { type: Number, default: 0 },
    easeFactor: { type: Number, default: 2.5 },
    repetitions: { type: Number, default: 0 },
    nextReviewAt: { type: Date, default: Date.now },
    lastReviewedAt: { type: Date },
  },
  { timestamps: true }
);

FlashcardSchema.index({ userId: 1, nextReviewAt: 1 });

export const Flashcard = mongoose.model<IFlashcard>('Flashcard', FlashcardSchema);
