import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IStudySession extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  activityType: 'tutor' | 'quiz' | 'flashcards' | 'document_study' | 'planner';
  subject: string;
  topic?: string;
  documentId?: Types.ObjectId;
  durationMinutes: number;
  recordedAt: Date;
}

const StudySessionSchema = new Schema<IStudySession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    activityType: {
      type: String,
      enum: ['tutor', 'quiz', 'flashcards', 'document_study', 'planner'],
      required: true,
    },
    subject: { type: String, default: 'General' },
    topic: { type: String },
    documentId: { type: Schema.Types.ObjectId, ref: 'StudyDocument' },
    durationMinutes: { type: Number, required: true, min: 1 },
    recordedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

StudySessionSchema.index({ userId: 1, recordedAt: -1 });

export const StudySession = mongoose.model<IStudySession>('StudySession', StudySessionSchema);
