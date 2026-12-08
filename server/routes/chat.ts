import { Router, type Request, type Response } from 'express';
import {
  generateConversationTitle,
  normalizeGeminiError,
  streamSeraChat,
  type IncomingAttachment,
  type IncomingMessage,
} from '../services/gemini.ts';
import type { PreferredUiLanguage } from '../prompts/seraSystemPrompt.ts';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

const MAX_ATTACHMENT_BASE64_BYTES = 14 * 1024 * 1024; // ~10 MB raw file
const MAX_ATTACHMENTS_PER_MESSAGE = 4;

export const chatRouter = Router();

chatRouter.get('/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'SERA AI',
    configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

function validateMessages(rawMessages: unknown): IncomingMessage[] | string {
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    return 'Conversation messages must be a non-empty array.';
  }

  const sanitized: IncomingMessage[] = [];

  for (const item of rawMessages) {
    if (!item || typeof item !== 'object') {
      return 'Invalid message format.';
    }
    const record = item as Record<string, unknown>;
    const role = record.role;
    if (role !== 'user' && role !== 'assistant') {
      return 'Each message role must be "user" or "assistant".';
    }

    const content = typeof record.content === 'string' ? record.content : '';
    let attachments: IncomingAttachment[] | undefined;

    if (record.attachments !== undefined) {
      if (!Array.isArray(record.attachments)) {
        return 'Message attachments must be an array.';
      }
      if (record.attachments.length > MAX_ATTACHMENTS_PER_MESSAGE) {
        return `Maximum ${MAX_ATTACHMENTS_PER_MESSAGE} files allowed per message.`;
      }
      attachments = [];
      for (const rawAtt of record.attachments) {
        if (!rawAtt || typeof rawAtt !== 'object') {
          return 'Invalid attachment entry.';
        }
        const att = rawAtt as Record<string, unknown>;
        const mimeType = typeof att.mimeType === 'string' ? att.mimeType.toLowerCase() : '';
        const data = typeof att.data === 'string' ? att.data : '';
        const name = typeof att.name === 'string' ? att.name : 'attachment';

        if (!ALLOWED_MIME_TYPES.has(mimeType)) {
          return `Unsupported file type: ${mimeType || 'unknown'}. Supported types: JPEG, PNG, WebP, GIF, and PDF.`;
        }
        if (!data || data.length > MAX_ATTACHMENT_BASE64_BYTES) {
          return `File "${name}" exceeds the 10 MB limit or is empty.`;
        }

        attachments.push({ name, mimeType, data });
      }
    }

    if (!content.trim() && (!attachments || attachments.length === 0)) {
      continue;
    }

    sanitized.push({ role, content, attachments });
  }

  if (sanitized.length === 0) {
    return 'At least one non-empty message or attachment is required.';
  }

  return sanitized;
}

chatRouter.post('/chat', async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const uiLanguage: PreferredUiLanguage = body.uiLanguage === 'am' ? 'am' : 'en';
  const validated = validateMessages(body.messages);

  if (typeof validated === 'string') {
    res.status(400).json({ error: validated });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(': connected\n\n');

  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  try {
    for await (const chunk of streamSeraChat(validated, uiLanguage)) {
      if (clientClosed) {
        break;
      }
      res.write(`data: ${JSON.stringify({ type: 'chunk', text: chunk })}\n\n`);
    }

    if (!clientClosed && !res.writableEnded) {
      res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
    }
  } catch (error) {
    console.error('SERA AI stream error:', error);
    const normalized = normalizeGeminiError(error);
    if (!clientClosed && !res.writableEnded) {
      res.write(
        `data: ${JSON.stringify({
          type: 'error',
          statusCode: normalized.statusCode,
          error: normalized.message,
        })}\n\n`
      );
    }
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

chatRouter.post('/title', async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const firstMessage = typeof body.firstMessage === 'string' ? body.firstMessage.trim() : '';
  const uiLanguage: PreferredUiLanguage = body.uiLanguage === 'am' ? 'am' : 'en';

  if (!firstMessage) {
    res.status(400).json({ error: 'firstMessage is required.' });
    return;
  }

  try {
    const title = await generateConversationTitle(firstMessage, uiLanguage);
    res.json({ title });
  } catch (error) {
    const normalized = normalizeGeminiError(error);
    res.status(normalized.statusCode).json({ error: normalized.message });
  }
});
