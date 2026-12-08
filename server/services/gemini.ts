import { GoogleGenAI, ThinkingLevel, type Content, type Part } from '@google/genai';
import { buildSeraSystemPrompt, type PreferredUiLanguage } from '../prompts/seraSystemPrompt.ts';

export interface IncomingAttachment {
  name: string;
  mimeType: string;
  data: string; // base64 without data URL prefix
}

export interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
  attachments?: IncomingAttachment[];
}

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets to connect SERA AI.'
    ) as Error & { statusCode?: number };
    err.statusCode = 500;
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapMessagesToContents(messages: IncomingMessage[]): Content[] {
  // Keep inline binary attachments for the most recent 4 messages with attachments
  // so long multimodal sessions remain fast and within payload limits.
  let remainingAttachmentBudget = 4;
  const includeAttachmentsAtIndex = new Set<number>();

  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg.attachments && msg.attachments.length > 0) {
      if (remainingAttachmentBudget > 0) {
        includeAttachmentsAtIndex.add(i);
        remainingAttachmentBudget -= msg.attachments.length;
      }
    }
  }

  const contents: Content[] = [];

  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    const parts: Part[] = [];

    if (msg.attachments && msg.attachments.length > 0) {
      if (includeAttachmentsAtIndex.has(i)) {
        for (const att of msg.attachments) {
          parts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: att.data,
            },
          });
        }
      } else {
        const fileNames = msg.attachments.map((a) => a.name).join(', ');
        parts.push({
          text: `[Previously attached file(s): ${fileNames}]`,
        });
      }
    }

    if (msg.content.trim().length > 0) {
      parts.push({ text: msg.content });
    } else if (parts.length > 0) {
      parts.push({ text: 'Please analyze the attached image or document.' });
    }

    if (parts.length > 0) {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts,
      });
    }
  }

  return contents;
}

function extractReadableMessage(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: { message?: string }; message?: string };
      if (parsed?.error?.message) return parsed.error.message;
      if (parsed?.message) return parsed.message;
    } catch {
      // Ignore JSON parse failure
    }
  }
  return raw;
}

export function normalizeGeminiError(error: unknown): {
  statusCode: number;
  message: string;
} {
  const errObj = error as {
    status?: number;
    statusCode?: number;
    message?: string;
  };
  const rawMessage = errObj?.message || 'An unexpected error occurred while contacting SERA AI.';
  const cleanMessage = extractReadableMessage(rawMessage);
  const lower = cleanMessage.toLowerCase();

  if (errObj?.statusCode === 500 && cleanMessage.includes('GEMINI_API_KEY')) {
    return { statusCode: 500, message: cleanMessage };
  }

  if (
    errObj?.status === 403 ||
    errObj?.status === 401 ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid')
  ) {
    return {
      statusCode: 403,
      message:
        'The Gemini API key appears invalid or missing permissions. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }

  if (errObj?.status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      statusCode: 429,
      message:
        'SERA AI is temporarily rate-limited due to API quota. Please wait a moment and try again.',
    };
  }

  if (errObj?.status === 503 || lower.includes('unavailable') || lower.includes('high demand')) {
    return {
      statusCode: 503,
      message:
        'The AI service is temporarily busy due to high demand. Please click Retry in a moment.',
    };
  }

  if (errObj?.status === 404 || lower.includes('not_found')) {
    return {
      statusCode: 404,
      message: `The requested AI model (${PRIMARY_MODEL}) could not be reached. Please try again shortly.`,
    };
  }

  if (errObj?.status === 400 || lower.includes('invalid_argument')) {
    return {
      statusCode: 400,
      message:
        'The message or attached file could not be processed. Please ensure uploaded images or PDFs are valid and under 10 MB.',
    };
  }

  return {
    statusCode: 502,
    message: cleanMessage,
  };
}

function isServiceUnavailableError(error: unknown): boolean {
  const errObj = error as { status?: number; message?: string };
  const msg = (errObj?.message || '').toLowerCase();
  return errObj?.status === 503 || msg.includes('unavailable') || msg.includes('high demand');
}

export async function* streamSeraChat(
  messages: IncomingMessage[],
  uiLanguage: PreferredUiLanguage = 'en'
): AsyncGenerator<string, void, unknown> {
  const ai = getGeminiClient();
  const contents = mapMessagesToContents(messages);
  const systemInstruction = buildSeraSystemPrompt(uiLanguage);

  const runStream = async function* (model: string, withLowThinking: boolean) {
    const responseStream = await ai.models.generateContentStream({
      model,
      contents,
      config: {
        systemInstruction,
        ...(withLowThinking
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
      },
    });

    for await (const chunk of responseStream) {
      const text = chunk.text;
      if (text) {
        yield text;
      }
    }
  };

  let emittedAny = false;
  try {
    for await (const text of runStream(PRIMARY_MODEL, true)) {
      emittedAny = true;
      yield text;
    }
  } catch (primaryError) {
    if (emittedAny || !isServiceUnavailableError(primaryError)) {
      throw primaryError;
    }
    for await (const text of runStream(FALLBACK_MODEL, false)) {
      yield text;
    }
  }
}

export async function generateConversationTitle(
  firstMessage: string,
  uiLanguage: PreferredUiLanguage = 'en'
): Promise<string> {
  const ai = getGeminiClient();
  const prompt = `Create a concise 3 to 5 word title for a design/construction chat starting with this user message.
Match the language of the user message (Amharic or English). Do NOT use quotes, prefixes, or punctuation at the end.

User message: "${firstMessage.slice(0, 300)}"
Fallback language if unclear: ${uiLanguage === 'am' ? 'Amharic' : 'English'}`;

  let response;
  try {
    response = await ai.models.generateContent({
      model: PRIMARY_MODEL,
      contents: prompt,
      config: {
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
      },
    });
  } catch (primaryError) {
    if (!isServiceUnavailableError(primaryError)) {
      throw primaryError;
    }
    response = await ai.models.generateContent({
      model: FALLBACK_MODEL,
      contents: prompt,
    });
  }

  return (response.text ?? '').trim().replace(/^["']|["']$/g, '').slice(0, 60);
}
