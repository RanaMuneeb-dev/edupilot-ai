import mongoose, { Schema, Document, Types } from 'mongoose';

export type LearningLevel =
  | 'Foundation'
  | 'Guided Practice'
  | 'Intermediate'
  | 'Strong / Revision';

export interface ITopicMastery extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  topic: string;
  subject: string;
  masteryScore: number;
  previousMasteryScore: number;
  learningLevel: LearningLevel;
  attemptsCount: number;
  recentAccuracy: number;
  trend: 'up' | 'down' | 'stable';
  lastAssessedAt: Date;
  updatedAt: Date;
}

const TopicMasterySchema = new Schema<ITopicMastery>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topic: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true, default: 'General' },
    masteryScore: { type: Number, required: true, min: 0, max: 100 },
    previousMasteryScore: { type: Number, required: true, min: 0, max: 100 },
    learningLevel: {
      type: String,
      enum: ['Foundation', 'Guided Practice', 'Intermediate', 'Strong / Revision'],
      required: true,
    },
    attemptsCount: { type: Number, default: 1 },
    recentAccuracy: { type: Number, required: true, min: 0, max: 100 },
    trend: { type: String, enum: ['up', 'down', 'stable'], default: 'stable' },
    lastAssessedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

TopicMasterySchema.index({ userId: 1, topic: 1, subject: 1 }, { unique: true });

export const TopicMastery = mongoose.model<ITopicMastery>('TopicMastery', TopicMasterySchema);
