import { z } from 'zod';
import { retrieveRelevantChunks } from '../ai/ragService.js';
import {
  generateCompletion,
  extractJsonFromAiResponse,
} from '../ai/aiService.js';
import { AppError } from '../../utils/AppError.js';
import { IQuizQuestion } from '../../models/Quiz.js';

export const aiQuizQuestionSchema = z
  .object({
    questionText: z.string().trim().min(8),
    type: z.enum(['mcq', 'short_answer']),
    topic: z.string().trim().min(1),
    difficulty: z.enum(['easy', 'medium', 'hard']),
    options: z.array(z.string().trim().min(1)).optional(),
    correctAnswer: z.string().trim().min(1),
    explanation: z.string().trim().min(5),
    sourcePage: z.number().int().positive().optional(),
    sourceExcerpt: z.string().trim().optional(),
  })
  .superRefine((q, ctx) => {
    if (q.type === 'mcq') {
      if (!q.options || q.options.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'MCQ questions must include at least 2 options.',
        });
      }
    }
  });

export const aiGeneratedQuizSchema = z.object({
  title: z.string().trim().min(3).optional(),
  questions: z.array(aiQuizQuestionSchema).min(1),
});

export async function generateValidatedQuizQuestions(params: {
  userId: string;
  documentId?: string;
  documentTitle?: string;
  subject: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  questionCount: number;
  questionType: 'mcq' | 'short_answer' | 'mixed';
}): Promise<{ title: string; questions: IQuizQuestion[] }> {
  const retrieved = await retrieveRelevantChunks({
    userId: params.userId,
    query: `${params.subject} ${params.topic}`,
    documentId: params.documentId,
    topK: 8,
  });

  if (params.documentId && retrieved.length === 0) {
    throw new AppError(
      'No indexed content was found for the selected document.',
      400,
      'NO_DOCUMENT_CONTENT'
    );
  }

  const allowedPages = new Set(retrieved.map((r) => r.pageNumber));
  const excerptsText =
    retrieved.length > 0
      ? retrieved
          .map(
            (r, i) =>
              `[Excerpt ${i + 1} | Document: "${r.documentTitle}" | Page ${r.pageNumber}]\n${r.content}`
          )
          .join('\n\n')
      : 'No document selected. Generate rigorous university-level questions for the specified subject and topic.';

  const typeInstruction =
    params.questionType === 'mcq'
      ? 'All questions must be "mcq" with exactly 4 distinct options.'
      : params.questionType === 'short_answer'
      ? 'All questions must be "short_answer" with concise 1-2 sentence reference answers.'
      : 'Include a mix of "mcq" (with 4 options) and "short_answer" questions.';

  const systemPrompt = `You are EduPilot AI's assessment generator.
Generate exactly ${params.questionCount} university-level quiz questions on Subject "${params.subject}", Topic "${params.topic}", Difficulty "${params.difficulty}".
${typeInstruction}
RULES:
- Ground questions in the provided excerpts whenever excerpts are present.
- For "mcq" questions, "correctAnswer" MUST exactly match one string in "options".
- Only set "sourcePage" to a page number that explicitly appears in [Excerpt ... | Page X]. If no excerpt is used, omit "sourcePage".
- Include a clear educational "explanation" for every question.

Return valid JSON strictly matching:
{
  "title": "Quiz title",
  "questions": [
    {
      "questionText": "...",
      "type": "mcq" | "short_answer",
      "topic": "${params.topic}",
      "difficulty": "${params.difficulty}",
      "options": ["A", "B", "C", "D"],
      "correctAnswer": "...",
      "explanation": "...",
      "sourcePage": 1,
      "sourceExcerpt": "short supporting snippet"
    }
  ]
}`;

  const raw = await generateCompletion({
    messages: [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `Study Material Excerpts:\n${excerptsText}\n\nGenerate ${params.questionCount} questions now.`,
      },
    ],
    temperature: 0.3,
    maxTokens: 2800,
    jsonMode: true,
  });

  let parsedJson: unknown;
  try {
    parsedJson = extractJsonFromAiResponse<unknown>(raw);
  } catch {
    throw new AppError(
      'AI returned malformed JSON while generating the quiz. Please try again.',
      502,
      'AI_INVALID_OUTPUT'
    );
  }

  const validated = aiGeneratedQuizSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AppError(
      'AI-generated quiz failed schema validation. Please regenerate.',
      502,
      'AI_INVALID_OUTPUT',
      validated.error.errors
    );
  }

  const sanitizedQuestions: IQuizQuestion[] = validated.data.questions
    .slice(0, params.questionCount)
    .map((q) => {
      let correctAnswer = q.correctAnswer;
      if (q.type === 'mcq' && q.options && !q.options.includes(correctAnswer)) {
        const matched = q.options.find(
          (opt) => opt.toLowerCase().trim() === correctAnswer.toLowerCase().trim()
        );
        correctAnswer = matched || q.options[0];
      }

      const validPage =
        q.sourcePage && allowedPages.has(q.sourcePage) ? q.sourcePage : undefined;

      return {
        questionText: q.questionText,
        type: q.type,
        topic: q.topic || params.topic,
        difficulty: q.difficulty || params.difficulty,
        options: q.type === 'mcq' ? q.options : undefined,
        correctAnswer,
        explanation: q.explanation,
        sourcePage: validPage,
        sourceExcerpt: validPage ? q.sourceExcerpt : undefined,
      };
    });

  return {
    title: validated.data.title || `${params.topic} (${params.difficulty}) Quiz`,
    questions: sanitizedQuestions,
  };
}

export function gradeAnswer(
  question: IQuizQuestion,
  userAnswer: string
): boolean {
  const cleanUser = (userAnswer || '').trim().toLowerCase();
  const cleanCorrect = question.correctAnswer.trim().toLowerCase();
  if (!cleanUser) return false;

  if (question.type === 'mcq') {
    return cleanUser === cleanCorrect;
  }

  // Short-answer grading: exact match or keyword overlap threshold
  if (cleanUser === cleanCorrect || cleanUser.includes(cleanCorrect)) {
    return true;
  }

  const stopWords = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'are', 'was']);
  const expectedKeywords = cleanCorrect
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stopWords.has(w));

  if (expectedKeywords.length === 0) return false;
  const userTokens = new Set(
    cleanUser
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );

  let hits = 0;
  for (const kw of expectedKeywords) {
    if (userTokens.has(kw)) hits += 1;
  }
  return hits / expectedKeywords.length >= 0.6;
}
