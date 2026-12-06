import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IUser extends Document {
  _id: Types.ObjectId;
  fullName: string;
  email: string;
  passwordHash: string;
  avatarUrl?: string;
  university?: string;
  program?: string;
  semester?: string;
  isEmailVerified: boolean;
  resetPasswordTokenHash?: string;
  resetPasswordExpiresAt?: Date;
  preferences: {
    theme: 'light' | 'lavender';
    emailNotifications: boolean;
    studyReminders: boolean;
    explanationLanguage: string;
    dailyStudyGoalMinutes: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    avatarUrl: { type: String, default: '' },
    university: { type: String, default: '', trim: true, maxlength: 120 },
    program: { type: String, default: '', trim: true, maxlength: 120 },
    semester: { type: String, default: '', trim: true, maxlength: 50 },
    isEmailVerified: { type: Boolean, default: true },
    resetPasswordTokenHash: { type: String, select: false },
    resetPasswordExpiresAt: { type: Date, select: false },
    preferences: {
      theme: { type: String, enum: ['light', 'lavender'], default: 'light' },
      emailNotifications: { type: Boolean, default: true },
      studyReminders: { type: Boolean, default: true },
      explanationLanguage: { type: String, default: 'English' },
      dailyStudyGoalMinutes: { type: Number, default: 60, min: 10, max: 720 },
    },
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', UserSchema);
