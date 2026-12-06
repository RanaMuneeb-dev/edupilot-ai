import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IStudyDocument extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  title: string;
  originalFileName: string;
  storedFileName: string;
  filePath: string;
  fileSize: number;
  mimeType: string;
  subject: string;
  pageCount: number;
  status: 'uploading' | 'processing' | 'ready' | 'failed';
  errorMessage?: string;
  extractedTopics: string[];
  chunkCount: number;
  lastStudiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const StudyDocumentSchema = new Schema<IStudyDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    originalFileName: { type: String, required: true },
    storedFileName: { type: String, required: true },
    filePath: { type: String, required: true },
    fileSize: { type: Number, required: true },
    mimeType: { type: String, required: true },
    subject: { type: String, required: true, trim: true, default: 'General' },
    pageCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['uploading', 'processing', 'ready', 'failed'],
      default: 'processing',
    },
    errorMessage: { type: String },
    extractedTopics: { type: [String], default: [] },
    chunkCount: { type: Number, default: 0 },
    lastStudiedAt: { type: Date },
  },
  { timestamps: true }
);

StudyDocumentSchema.index({ userId: 1, createdAt: -1 });
StudyDocumentSchema.index({ userId: 1, subject: 1 });

export const StudyDocument = mongoose.model<IStudyDocument>('StudyDocument', StudyDocumentSchema);
