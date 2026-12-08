import { Router, type Request, type Response } from 'express';
import { normalizeGeminiError } from '../services/gemini.ts';
import { synthesizeSeraSpeech, transcribeVoiceAudio } from '../services/speech.ts';
import type { PreferredUiLanguage } from '../prompts/seraSystemPrompt.ts';

const ALLOWED_AUDIO_MIME_PREFIXES = [
  'audio/webm',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/aac',
];

const MAX_AUDIO_BASE64_BYTES = 20 * 1024 * 1024; // ~15 MB audio recording
const MAX_TTS_TEXT_CHARS = 12000;

export const speechRouter = Router();

speechRouter.post('/transcribe', async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
  const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
  const rawHint = body.languageHint;
  const languageHint: PreferredUiLanguage | 'auto' =
    rawHint === 'am' || rawHint === 'en' ? rawHint : 'auto';

  if (!audioBase64) {
    res.status(400).json({ error: 'No audio recording was received.' });
    return;
  }

  if (audioBase64.length > MAX_AUDIO_BASE64_BYTES) {
    res.status(400).json({
      error: 'Voice recording is too long. Please keep recordings under 2 minutes.',
    });
    return;
  }

  const baseMime = mimeType.split(';')[0].trim();
  const isAllowed = ALLOWED_AUDIO_MIME_PREFIXES.some((prefix) => baseMime === prefix);
  if (!isAllowed) {
    res.status(400).json({
      error: `Unsupported audio format (${baseMime || 'unknown'}).`,
    });
    return;
  }

  try {
    const result = await transcribeVoiceAudio(audioBase64, mimeType, languageHint);
    res.json(result);
  } catch (error) {
    console.error('SERA AI transcription error:', error);
    const normalized = normalizeGeminiError(error);
    res.status(normalized.statusCode).json({ error: normalized.message });
  }
});

speechRouter.post('/tts', async (req: Request, res: Response) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const uiLanguage: PreferredUiLanguage = body.uiLanguage === 'am' ? 'am' : 'en';

  if (!text) {
    res.status(400).json({ error: 'Text is required for speech synthesis.' });
    return;
  }

  if (text.length > MAX_TTS_TEXT_CHARS) {
    res.status(400).json({ error: 'Text exceeds maximum speech length.' });
    return;
  }

  try {
    const result = await synthesizeSeraSpeech(text, uiLanguage);
    res.json(result);
  } catch (error) {
    console.error('SERA AI TTS error:', error);
    const normalized = normalizeGeminiError(error);
    res.status(normalized.statusCode).json({ error: normalized.message });
  }
});
