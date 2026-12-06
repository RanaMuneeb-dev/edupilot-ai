import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../middleware/auth.js';
import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { StudyDocument } from '../models/StudyDocument.js';
import { StudySession } from '../models/StudySession.js';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';
import {
  generateCompletion,
  getAiStatus,
  extractJsonFromAiResponse,
} from '../services/ai/aiService.js';
import { retrieveRelevantChunks } from '../services/ai/ragService.js';

const chatSchema = z.object({
  conversationId: z.string().optional(),
  documentId: z.string().optional(),
  message: z.string().trim().min(1, 'Message cannot be empty.').max(3000),
  action: z
    .enum([
      'ask',
      'explain_simply',
      'give_example',
      'summarize',
      'practice_questions',
      'explain_mistake',
    ])
    .default('ask'),
});

interface TutorJsonReply {
  answer: string;
  groundingType: 'document' | 'general' | 'mixed' | 'insufficient';
  citedPages: number[];
}

export async function getAiConfigurationStatus(
  _req: AuthRequest,
  res: Response
): Promise<void> {
  res.json({
    success: true,
    ...getAiStatus(),
  });
}

export async function listConversations(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const conversations = await Conversation.find({ userId: req.userId })
      .sort({ updatedAt: -1 })
      .limit(50);
    res.json({ success: true, conversations });
  } catch (err) {
    next(err);
  }
}

export async function getConversationMessages(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const conversation = await Conversation.findOne({
      _id: req.params.id,
      userId: req.userId,
    });
    if (!conversation) {
      return next(new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND'));
    }

    const messages = await Message.find({
      conversationId: conversation._id,
      userId: req.userId,
    }).sort({ createdAt: 1 });

    res.json({ success: true, conversation, messages });
  } catch (err) {
    next(err);
  }
}

export async function deleteConversation(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const conversation = await Conversation.findOne({
      _id: req.params.id,
      userId: req.userId,
    });
    if (!conversation) {
      return next(new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND'));
    }

    await Message.deleteMany({ conversationId: conversation._id, userId: req.userId });
    await conversation.deleteOne();

    res.json({ success: true, message: 'Conversation deleted.' });
  } catch (err) {
    next(err);
  }
}

export async function chatWithTutor(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = chatSchema.parse(req.body);
    const userId = req.userId!;

    let selectedDoc = null;
    if (parsed.documentId) {
      selectedDoc = await StudyDocument.findOne({
        _id: parsed.documentId,
        userId,
      });
      if (!selectedDoc) {
        return next(new AppError('Selected document not found.', 404, 'DOCUMENT_NOT_FOUND'));
      }
      if (selectedDoc.status !== 'ready') {
        return next(
          new AppError(
            'This document is not ready yet. Please wait for processing to finish.',
            400,
            'DOCUMENT_NOT_READY'
          )
        );
      }
    }

    let conversation = parsed.conversationId
      ? await Conversation.findOne({ _id: parsed.conversationId, userId })
      : null;

    if (parsed.conversationId && !conversation) {
      return next(new AppError('Conversation not found.', 404, 'CONVERSATION_NOT_FOUND'));
    }

    const isLocalCustom = env.aiProvider === 'custom';
    const retrieved = await retrieveRelevantChunks({
      userId,
      query: parsed.message,
      documentId: parsed.documentId || conversation?.documentId?.toString(),
      topK: isLocalCustom ? 3 : 5,
    });

    const history = conversation
      ? await Message.find({ conversationId: conversation._id, userId })
          .sort({ createdAt: -1 })
          .limit(isLocalCustom ? 4 : 8)
      : [];
    const chronologicalHistory = [...history].reverse();

    const actionDirectiveMap: Record<string, string> = {
      ask: 'Answer the student clearly and concisely.',
      explain_simply:
        'Explain the concept in plain, beginner-friendly language using step-by-step intuition.',
      give_example:
        'Provide a concrete worked example grounded in the study material where available.',
      summarize:
        'Provide a structured, concise bullet-point summary of the concept from the excerpts.',
      practice_questions:
        'Generate 2–3 short practice questions based on the excerpts, with brief answer hints.',
      explain_mistake:
        'Diagnose why the student’s reasoning or answer was incorrect and walk through the correct concept.',
    };

    const maxExcerptChars = isLocalCustom ? 550 : 900;
    const excerptsContext =
      retrieved.length > 0
        ? retrieved
            .map(
              (c, idx) =>
                `[Excerpt ${idx + 1} | Document: "${c.documentTitle}" | Page ${c.pageNumber}]\n${c.content.slice(0, maxExcerptChars)}`
            )
            .join('\n\n')
        : 'NO RELEVANT EXCERPTS RETRIEVED FROM UPLOADED DOCUMENTS.';

    const systemPrompt = `You are EduPilot AI, an honest, document-grounded university study tutor.
STRICT RULES:
1. Prioritize answering using ONLY the provided document excerpts whenever possible.
2. NEVER invent, guess, or fabricate page numbers or document titles. Only cite page numbers that appear explicitly in the provided [Excerpt ... | Page X] headers.
3. If the uploaded excerpts do NOT contain enough information to answer the question, explicitly state that the uploaded study material does not cover this answer (set "groundingType": "insufficient" or "general" if you briefly offer clearly-labeled general background).
4. Clearly distinguish document-grounded facts from any general academic background.
5. Student Action Mode: ${actionDirectiveMap[parsed.action]}

Return valid JSON strictly matching this schema:
{
  "answer": "Markdown-formatted answer text referencing exact pages like (Page 3) when applicable.",
  "groundingType": "document" | "mixed" | "general" | "insufficient",
  "citedPages": [number]
}`;

    const messagesPayload = [
      { role: 'system' as const, content: systemPrompt },
      ...chronologicalHistory.map((m) => ({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      })),
      {
        role: 'user' as const,
        content: `Retrieved Study Excerpts:\n${excerptsContext}\n\nStudent Question (${parsed.action}):\n${parsed.message}`,
      },
    ];

    // This will throw 503 AI_NOT_CONFIGURED if AI_API_KEY is missing (before creating empty chat records)
    const rawAiText = await generateCompletion({
      messages: messagesPayload,
      temperature: 0.25,
      maxTokens: isLocalCustom ? 700 : 1800,
      jsonMode: true,
    });

    let parsedReply: TutorJsonReply;
    try {
      parsedReply = extractJsonFromAiResponse<TutorJsonReply>(rawAiText);
      if (!parsedReply.answer) throw new Error('Missing answer field');
    } catch {
      parsedReply = {
        answer: rawAiText,
        groundingType: retrieved.length > 0 ? 'document' : 'insufficient',
        citedPages: [],
      };
    }

    // Validate cited pages strictly against actually retrieved pages so hallucinated citations are impossible
    const allowedPages = new Set(retrieved.map((r) => r.pageNumber));
    const verifiedCitedPages = new Set(
      (parsedReply.citedPages || []).filter((p) => allowedPages.has(p))
    );

    const sources = retrieved
      .filter((r) => verifiedCitedPages.size === 0 || verifiedCitedPages.has(r.pageNumber))
      .slice(0, 4)
      .map((r) => ({
        documentId: r.documentId,
        documentTitle: r.documentTitle,
        pageNumber: r.pageNumber,
        excerpt: r.content.slice(0, 260) + (r.content.length > 260 ? '…' : ''),
        score: r.score,
      }));

    if (!conversation) {
      conversation = await Conversation.create({
        userId,
        documentId: selectedDoc?._id,
        documentTitle: selectedDoc?.title,
        title: parsed.message.slice(0, 80),
      });
    } else {
      conversation.updatedAt = new Date();
      await conversation.save();
    }

    const userMsg = await Message.create({
      conversationId: conversation._id,
      userId,
      role: 'user',
      content: parsed.message,
      sources: [],
    });

    const assistantMsg = await Message.create({
      conversationId: conversation._id,
      userId,
      role: 'assistant',
      content: parsedReply.answer,
      groundingType: parsedReply.groundingType || (sources.length > 0 ? 'document' : 'insufficient'),
      sources: parsedReply.groundingType === 'insufficient' && sources.length === 0 ? [] : sources,
    });

    await StudySession.create({
      userId,
      activityType: 'tutor',
      subject: selectedDoc?.subject || 'General',
      documentId: selectedDoc?._id,
      durationMinutes: 5,
    });

    res.json({
      success: true,
      conversation,
      userMessage: userMsg,
      assistantMessage: assistantMsg,
    });
  } catch (err) {
    next(err);
  }
}
