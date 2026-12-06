import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IDocumentChunk extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  documentId: Types.ObjectId;
  chunkIndex: number;
  pageNumber: number;
  content: string;
  tokenEstimate: number;
  embedding: number[];
  embeddingModel?: string;
  createdAt: Date;
}

const DocumentChunkSchema = new Schema<IDocumentChunk>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    documentId: { type: Schema.Types.ObjectId, ref: 'StudyDocument', required: true, index: true },
    chunkIndex: { type: Number, required: true },
    pageNumber: { type: Number, required: true, min: 1 },
    content: { type: String, required: true },
    tokenEstimate: { type: Number, default: 0 },
    embedding: { type: [Number], default: [] },
    embeddingModel: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

DocumentChunkSchema.index({ userId: 1, documentId: 1, chunkIndex: 1 });

export const DocumentChunk = mongoose.model<IDocumentChunk>('DocumentChunk', DocumentChunkSchema);
