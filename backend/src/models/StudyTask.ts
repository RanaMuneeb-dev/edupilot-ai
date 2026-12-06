import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IStudyTask extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  title: string;
  subject: string;
  topic: string;
  scheduledDate: Date;
  durationMinutes: number;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  completedAt?: Date;
  source: 'manual' | 'ai_recommendation';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const StudyTaskSchema = new Schema<IStudyTask>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    subject: { type: String, required: true, trim: true, default: 'General' },
    topic: { type: String, required: true, trim: true },
    scheduledDate: { type: Date, required: true },
    durationMinutes: { type: Number, required: true, min: 5, max: 480 },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date },
    source: { type: String, enum: ['manual', 'ai_recommendation'], default: 'manual' },
    notes: { type: String, maxlength: 1000 },
  },
  { timestamps: true }
);

StudyTaskSchema.index({ userId: 1, scheduledDate: 1 });

export const StudyTask = mongoose.model<IStudyTask>('StudyTask', StudyTaskSchema);
