import { Response, NextFunction } from 'express';
import fs from 'fs/promises';
import { z } from 'zod';
import { AuthRequest } from '../middleware/auth.js';
import { StudyDocument } from '../models/StudyDocument.js';
import { DocumentChunk } from '../models/DocumentChunk.js';
import { StudySession } from '../models/StudySession.js';
import { Notification } from '../models/Notification.js';
import { AppError } from '../utils/AppError.js';
import { parseDocumentFile } from '../services/documents/pdfProcessor.js';
import { generateEmbedding } from '../services/ai/aiService.js';
import { env } from '../config/env.js';

const updateDocumentSchema = z.object({
  title: z.string().trim().min(1, 'Title cannot be empty.').max(200).optional(),
  subject: z.string().trim().min(1, 'Subject cannot be empty.').max(100).optional(),
});

export async function uploadDocument(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const file = req.file;
  if (!file) {
    return next(new AppError('Please attach a study file to upload.', 400, 'MISSING_FILE'));
  }

  const userId = req.userId!;
  const title =
    (typeof req.body.title === 'string' && req.body.title.trim()) ||
    file.originalname.replace(/\.(pdf|docx|pptx|txt|md)$/i, '');
  const subject =
    (typeof req.body.subject === 'string' && req.body.subject.trim()) || 'General';

  const doc = await StudyDocument.create({
    userId,
    title,
    originalFileName: file.originalname,
    storedFileName: file.filename,
    filePath: file.path,
    fileSize: file.size,
    mimeType: file.mimetype,
    subject,
    status: 'processing',
  });

  try {
    const parsed = await parseDocumentFile(file.path, file.originalname, subject);

    // Generate embeddings when embedding provider is configured; otherwise store empty array and use lexical fallback
    const chunkDocs = [];
    for (const chunk of parsed.chunks) {
      let embedding: number[] = [];
      try {
        const vec = await generateEmbedding(chunk.content);
        if (vec) embedding = vec;
      } catch {
        // Non-fatal: lexical retrieval fallback handles chunks without embeddings
      }
      chunkDocs.push({
        userId,
        documentId: doc._id,
        chunkIndex: chunk.chunkIndex,
        pageNumber: chunk.pageNumber,
        content: chunk.content,
        tokenEstimate: chunk.tokenEstimate,
        embedding,
        embeddingModel: embedding.length > 0 ? env.embeddingModel : undefined,
      });
    }

    await DocumentChunk.insertMany(chunkDocs);

    doc.pageCount = parsed.pageCount;
    doc.extractedTopics = parsed.extractedTopics;
    doc.chunkCount = chunkDocs.length;
    doc.status = 'ready';
    doc.lastStudiedAt = new Date();
    await doc.save();

    await StudySession.create({
      userId,
      activityType: 'document_study',
      subject: doc.subject,
      topic: doc.extractedTopics[0] || doc.title,
      documentId: doc._id,
      durationMinutes: Math.max(5, Math.min(30, parsed.pageCount * 2)),
    });

    await Notification.create({
      userId,
      title: 'Document processed',
      message: `"${doc.title}" (${doc.pageCount} pages) is ready for AI Tutor and Quizzes.`,
      type: 'document',
      link: '/documents',
    });

    res.status(201).json({
      success: true,
      document: doc,
    });
  } catch (err) {
    doc.status = 'failed';
    doc.errorMessage = err instanceof Error ? err.message : 'Document processing failed.';
    await doc.save();
    await fs.unlink(file.path).catch(() => {});
    next(err);
  }
}

export async function listDocuments(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const { q, subject, status } = req.query;

    const filter: Record<string, unknown> = { userId };
    if (typeof subject === 'string' && subject && subject !== 'all') {
      filter.subject = subject;
    }
    if (typeof status === 'string' && status && status !== 'all') {
      filter.status = status;
    }
    if (typeof q === 'string' && q.trim()) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { subject: regex }, { extractedTopics: regex }];
    }

    const documents = await StudyDocument.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, documents });
  } catch (err) {
    next(err);
  }
}

export async function getDocumentById(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const doc = await StudyDocument.findOne({ _id: req.params.id, userId: req.userId });
    if (!doc) {
      return next(new AppError('Document not found.', 404, 'DOCUMENT_NOT_FOUND'));
    }

    const chunks = await DocumentChunk.find({ documentId: doc._id, userId: req.userId })
      .sort({ chunkIndex: 1 })
      .limit(20)
      .select('chunkIndex pageNumber content');

    doc.lastStudiedAt = new Date();
    await doc.save();

    res.json({
      success: true,
      document: doc,
      previewChunks: chunks,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateDocument(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = updateDocumentSchema.parse(req.body);
    const doc = await StudyDocument.findOne({ _id: req.params.id, userId: req.userId });
    if (!doc) {
      return next(new AppError('Document not found.', 404, 'DOCUMENT_NOT_FOUND'));
    }

    if (parsed.title !== undefined) doc.title = parsed.title;
    if (parsed.subject !== undefined) doc.subject = parsed.subject;
    await doc.save();

    res.json({ success: true, document: doc });
  } catch (err) {
    next(err);
  }
}

export async function deleteDocument(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const doc = await StudyDocument.findOne({ _id: req.params.id, userId: req.userId });
    if (!doc) {
      return next(new AppError('Document not found.', 404, 'DOCUMENT_NOT_FOUND'));
    }

    await DocumentChunk.deleteMany({ documentId: doc._id, userId: req.userId });
    if (doc.filePath) {
      await fs.unlink(doc.filePath).catch(() => {});
    }
    await doc.deleteOne();

    res.json({ success: true, message: 'Document deleted successfully.' });
  } catch (err) {
    next(err);
  }
}
