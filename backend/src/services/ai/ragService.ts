import { Types } from 'mongoose';
import { DocumentChunk, IDocumentChunk } from '../../models/DocumentChunk.js';
import { StudyDocument } from '../../models/StudyDocument.js';
import { generateEmbedding } from './aiService.js';

export interface RetrievedChunk {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  pageNumber: number;
  content: string;
  score: number;
  retrievalMode: 'vector' | 'lexical';
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

function computeLexicalScore(queryTokens: string[], content: string, rawQuery: string): number {
  if (queryTokens.length === 0) return 0;
  const lowerContent = content.toLowerCase();
  const contentTokens = tokenize(content);
  const termCounts = new Map<string, number>();
  for (const t of contentTokens) {
    termCounts.set(t, (termCounts.get(t) || 0) + 1);
  }

  let matchedTerms = 0;
  let score = 0;

  for (const qt of new Set(queryTokens)) {
    const tf = termCounts.get(qt) || 0;
    if (tf > 0) {
      matchedTerms += 1;
      score += 1 + Math.log(1 + tf);
    }
  }

  // Bonus for exact phrase substring match
  const cleanQuery = rawQuery.trim().toLowerCase();
  if (cleanQuery.length > 5 && lowerContent.includes(cleanQuery)) {
    score += 3;
  }

  const coverage = matchedTerms / new Set(queryTokens).size;
  return score * (0.4 + 0.6 * coverage);
}

export async function retrieveRelevantChunks(params: {
  userId: string;
  query: string;
  documentId?: string;
  topK?: number;
}): Promise<RetrievedChunk[]> {
  const { userId, query, documentId, topK = 5 } = params;

  const docFilter: Record<string, unknown> = { userId, status: 'ready' };
  if (documentId) {
    docFilter._id = new Types.ObjectId(documentId);
  }

  const readyDocs = await StudyDocument.find(docFilter).select('_id title');
  if (readyDocs.length === 0) return [];

  const docTitleMap = new Map<string, string>();
  const docIds = readyDocs.map((d) => {
    docTitleMap.set(d._id.toString(), d.title);
    return d._id;
  });

  const chunks: IDocumentChunk[] = await DocumentChunk.find({
    userId,
    documentId: { $in: docIds },
  }).limit(1000);

  if (chunks.length === 0) return [];

  let queryEmbedding: number[] | null = null;
  const hasEmbeddings = chunks.some((c) => c.embedding && c.embedding.length > 0);
  if (hasEmbeddings) {
    try {
      queryEmbedding = await generateEmbedding(query);
    } catch {
      queryEmbedding = null;
    }
  }

  const queryTokens = tokenize(query);

  const scored = chunks.map((chunk) => {
    const lexScore = computeLexicalScore(queryTokens, chunk.content, query);
    let vecScore = 0;
    let mode: 'vector' | 'lexical' = 'lexical';

    if (queryEmbedding && chunk.embedding && chunk.embedding.length === queryEmbedding.length) {
      vecScore = cosineSimilarity(queryEmbedding, chunk.embedding);
      mode = 'vector';
    }

    const combinedScore =
      mode === 'vector' ? vecScore * 0.75 + Math.min(lexScore / 10, 1) * 0.25 : lexScore;

    return {
      chunkId: chunk._id.toString(),
      documentId: chunk.documentId.toString(),
      documentTitle: docTitleMap.get(chunk.documentId.toString()) || 'Study Document',
      pageNumber: chunk.pageNumber,
      content: chunk.content,
      score: Number(combinedScore.toFixed(4)),
      retrievalMode: mode,
    };
  });

  // Return topK chunks that have meaningful relevance, or top 2 chunks if scoping to a single document for overview actions
  scored.sort((a, b) => b.score - a.score);
  const meaningful = scored.filter((c) => c.score > 0.15).slice(0, topK);

  if (meaningful.length === 0 && documentId) {
    return scored.slice(0, Math.min(3, scored.length));
  }

  return meaningful;
}
