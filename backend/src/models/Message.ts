import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ISourceReference {
  documentId: Types.ObjectId;
  documentTitle: string;
  pageNumber: number;
  excerpt: string;
  score?: number;
}

export interface IMessage extends Document {
  _id: Types.ObjectId;
  conversationId: Types.ObjectId;
  userId: Types.ObjectId;
  role: 'user' | 'assistant';
  content: string;
  groundingType?: 'document' | 'general' | 'mixed' | 'insufficient';
  sources: ISourceReference[];
  createdAt: Date;
}

const SourceReferenceSchema = new Schema<ISourceReference>(
  {
    documentId: { type: Schema.Types.ObjectId, ref: 'StudyDocument', required: true },
    documentTitle: { type: String, required: true },
    pageNumber: { type: Number, required: true },
    excerpt: { type: String, required: true },
    score: { type: Number },
  },
  { _id: false }
);

const MessageSchema = new Schema<IMessage>(
  {
    conversationId: {
      type: Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    groundingType: {
      type: String,
      enum: ['document', 'general', 'mixed', 'insufficient'],
    },
    sources: { type: [SourceReferenceSchema], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

MessageSchema.index({ conversationId: 1, createdAt: 1 });

export const Message = mongoose.model<IMessage>('Message', MessageSchema);
