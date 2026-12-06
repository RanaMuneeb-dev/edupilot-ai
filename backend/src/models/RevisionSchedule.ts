import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IRevisionSchedule extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  topic: string;
  subject: string;
  dueDate: Date;
  intervalDays: number;
  reason: string;
  completed: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const RevisionScheduleSchema = new Schema<IRevisionSchedule>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    topic: { type: String, required: true, trim: true },
    subject: { type: String, default: 'General', trim: true },
    dueDate: { type: Date, required: true },
    intervalDays: { type: Number, default: 1 },
    reason: { type: String, required: true },
    completed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

RevisionScheduleSchema.index({ userId: 1, dueDate: 1 });

export const RevisionSchedule = mongoose.model<IRevisionSchedule>(
  'RevisionSchedule',
  RevisionScheduleSchema
);
