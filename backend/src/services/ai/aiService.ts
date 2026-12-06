import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';

export interface ChatTurn {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AiCompletionOptions {
  messages: ChatTurn[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export interface AiStatusInfo {
  configured: boolean;
  provider: string;
  model: string;
  embeddingConfigured: boolean;
  embeddingProvider: string;
  embeddingModel: string;
  setupInstructions: string;
}

export function getAiStatus(): AiStatusInfo {
  const aiKey = env.aiApiKey;
  const embKey = env.embeddingApiKey || env.aiApiKey;
  const isCustomLocal = env.aiProvider === 'custom' && Boolean(env.aiBaseUrl);
  const isEmbCustomLocal = env.embeddingProvider === 'custom' && Boolean(env.embeddingBaseUrl);

  return {
    configured: Boolean(aiKey) || isCustomLocal,
    provider: env.aiProvider,
    model: env.aiModel,
    embeddingConfigured: Boolean(embKey) || isEmbCustomLocal,
    embeddingProvider: env.embeddingProvider,
    embeddingModel: env.embeddingModel,
    setupInstructions:
      'Set AI_PROVIDER (gemini | openai | custom), AI_API_KEY, and AI_MODEL in backend/.env, then restart the backend server.',
  };
}

export function assertAiConfigured(): void {
  const status = getAiStatus();
  if (!status.configured) {
    throw new AppError(
      `AI provider (${status.provider}) is not configured. Please set AI_API_KEY in backend/.env (or configure AI_PROVIDER=custom with AI_BASE_URL) and restart the backend server.`,
      503,
      'AI_NOT_CONFIGURED',
      {
        provider: status.provider,
        model: status.model,
        setupInstructions: status.setupInstructions,
      }
    );
  }
}

export async function generateCompletion(options: AiCompletionOptions): Promise<string> {
  assertAiConfigured();

  const provider = env.aiProvider;
  const temperature = options.temperature ?? 0.3;
  const maxTokens = options.maxTokens ?? 1800;

  if (provider === 'gemini') {
    const model = encodeURIComponent(env.aiModel || 'gemini-2.5-flash');
    const geminiBaseUrl = env.aiBaseUrl
      ? env.aiBaseUrl.replace(/\/+$/, '')
      : env.aiApiKey.startsWith('AQ.')
      ? 'https://aiplatform.googleapis.com/v1/publishers/google'
      : 'https://generativelanguage.googleapis.com/v1beta';

    const endpoint = `${geminiBaseUrl}/models/${model}:generateContent`;

    const systemMsg = options.messages.find((m) => m.role === 'system')?.content;
    const contents = options.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const body: Record<string, unknown> = {
      contents,
      generationConfig: {
        temperature,
        maxOutputTokens: maxTokens,
        ...(options.jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    };
    if (systemMsg) {
      body.systemInstruction = { parts: [{ text: systemMsg }] };
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': env.aiApiKey,
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new AppError(
        `Gemini API request failed (${res.status}): ${errText.slice(0, 240)}`,
        502,
        'AI_PROVIDER_ERROR'
      );
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!text.trim()) {
      throw new AppError('AI provider returned an empty response.', 502, 'AI_EMPTY_RESPONSE');
    }
    return text.trim();
  }

  // OpenAI or OpenAI-compatible custom endpoint
  const baseUrl =
    provider === 'custom' && env.aiBaseUrl
      ? env.aiBaseUrl.replace(/\/+$/, '')
      : 'https://api.openai.com/v1';

  const isLocalOllama =
    provider === 'custom' &&
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|ollama)(:\d+)?(\/|$)/i.test(baseUrl);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (env.aiApiKey) {
    headers.Authorization = `Bearer ${env.aiApiKey}`;
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: env.aiModel || 'gpt-4o-mini',
      messages: options.messages,
      temperature,
      max_tokens: maxTokens,
      ...(isLocalOllama ? { keep_alive: '30m' } : {}),
      ...(options.jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new AppError(
      `AI provider (${provider}) request failed (${res.status}): ${errText.slice(0, 240)}`,
      502,
      'AI_PROVIDER_ERROR'
    );
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content || '';
  if (!text.trim()) {
    throw new AppError('AI provider returned an empty response.', 502, 'AI_EMPTY_RESPONSE');
  }
  return text.trim();
}

export async function generateEmbedding(text: string): Promise<number[] | null> {
  const provider = env.embeddingProvider;
  if (provider === 'custom' && !env.embeddingBaseUrl) {
    return null;
  }

  const embKey = env.embeddingApiKey || (provider === env.aiProvider ? env.aiApiKey : '');
  const isCustomLocal = provider === 'custom' && Boolean(env.embeddingBaseUrl);

  if (!embKey && !isCustomLocal) {
    return null;
  }

  const truncated = text.slice(0, 6000);

  if (provider === 'gemini') {
    const model = env.embeddingModel || 'text-embedding-004';
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:embedContent?key=${encodeURIComponent(embKey)}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: `models/${model}`,
        content: { parts: [{ text: truncated }] },
      }),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as { embedding?: { values?: number[] } };
    return data.embedding?.values || null;
  }

  const baseUrl =
    provider === 'custom' && env.embeddingBaseUrl
      ? env.embeddingBaseUrl.replace(/\/+$/, '')
      : 'https://api.openai.com/v1';

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (embKey) headers.Authorization = `Bearer ${embKey}`;

  const res = await fetch(`${baseUrl}/embeddings`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: env.embeddingModel || 'text-embedding-3-small',
      input: truncated,
    }),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as { data?: Array<{ embedding?: number[] }> };
  return data.data?.[0]?.embedding || null;
}

export function extractJsonFromAiResponse<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}
