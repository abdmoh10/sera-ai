import { GoogleGenAI, Type } from '@google/genai';
import type { PreferredUiLanguage } from '../prompts/seraSystemPrompt.ts';

const TRANSCRIBE_MODELS = [
  'gemini-3.5-transcribe',
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
] as const;
const TTS_PRIMARY_MODEL = 'gemini-3.8-flash-lite-tts';
const TTS_FALLBACK_MODEL = 'gemini-3.8-flash-tts';

const ETHIOPIAN_CONSTRUCTION_TERMS = [
  'Wanza',
  'Tid',
  'Zigba',
  'Kosso',
  'Kerero',
  'Bahir Zaf',
  'Blocket',
  'HCB',
  'MDF',
  'Kompensato',
  'Formica',
  'Ferro',
  'Armata',
  'Ashewa',
  'Teter',
  'Berga',
  'Quintal',
  'Ferma',
  'Mitad',
  'Salon',
  'Guda',
  'Chika',
  'Qorqoro',
  'EGA',
  'C20',
  'C25',
  'G+1',
  'G+2',
  'ETB',
];

function getBaseAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.'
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

// speechMetadata and speechConfig require v1beta on @google/genai >= 3.0.0
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function getTtsClient(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.'
    ) as Error & { statusCode?: number };
    err.statusCode = 500;
    throw err;
  }
  return ttsAi;
}

function normalizeAudioMimeType(rawMime: string): string {
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if (base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/x-m4a' || base === 'audio/m4a') return 'audio/mp4';
  return base || 'audio/webm';
}

export interface TranscriptionResult {
  transcript: string;
  detectedLanguage: 'am' | 'en' | 'mixed' | 'unknown';
  uncertain: boolean;
  reason?: string;
  provider: 'google-cloud-stt' | 'gemini-transcribe';
}

async function tryGoogleCloudSpeechToText(
  audioBase64: string,
  mimeType: string
): Promise<TranscriptionResult | null> {
  const cloudKey = process.env.GOOGLE_CLOUD_SPEECH_API_KEY?.trim();
  if (!cloudKey) return null;

  let encoding: string | undefined;
  if (mimeType === 'audio/webm') encoding = 'WEBM_OPUS';
  else if (mimeType === 'audio/ogg') encoding = 'OGG_OPUS';
  else if (mimeType === 'audio/wav') encoding = 'LINEAR16';
  else if (mimeType === 'audio/mp3' || mimeType === 'audio/mpeg') encoding = 'MP3';
  else return null; // Cloud STT v1 REST does not accept mp4/aac directly without transcoding

  try {
    const response = await fetch(
      `https://speech.googleapis.com/v1/speech:recognize?key=${encodeURIComponent(cloudKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: {
            encoding,
            languageCode: 'am-ET',
            alternativeLanguageCodes: ['en-US'],
            enableAutomaticPunctuation: true,
            speechContexts: [
              {
                phrases: ETHIOPIAN_CONSTRUCTION_TERMS,
                boost: 12,
              },
            ],
          },
          audio: {
            content: audioBase64,
          },
        }),
      }
    );

    if (!response.ok) return null;

    const data = (await response.json()) as {
      results?: Array<{
        alternatives?: Array<{ transcript?: string; confidence?: number }>;
        languageCode?: string;
      }>;
    };

    const results = data.results ?? [];
    const transcript = results
      .map((r) => r.alternatives?.[0]?.transcript ?? '')
      .join(' ')
      .trim();

    const confidences = results
      .map((r) => r.alternatives?.[0]?.confidence)
      .filter((c): c is number => typeof c === 'number');
    const avgConfidence =
      confidences.length > 0
        ? confidences.reduce((a, b) => a + b, 0) / confidences.length
        : 0;

    if (!transcript) {
      return {
        transcript: '',
        detectedLanguage: 'unknown',
        uncertain: true,
        reason: 'No clear speech detected in the recording.',
        provider: 'google-cloud-stt',
      };
    }

    const hasEthiopic = /[\u1200-\u137F]/.test(transcript);
    const hasLatin = /[A-Za-z]/.test(transcript);
    const detectedLanguage =
      hasEthiopic && hasLatin ? 'mixed' : hasEthiopic ? 'am' : hasLatin ? 'en' : 'unknown';

    return {
      transcript,
      detectedLanguage,
      uncertain: avgConfidence > 0 && avgConfidence < 0.45,
      reason:
        avgConfidence > 0 && avgConfidence < 0.45
          ? 'Audio confidence was low. Please verify the text before sending.'
          : undefined,
      provider: 'google-cloud-stt',
    };
  } catch {
    return null;
  }
}

export async function transcribeVoiceAudio(
  audioBase64: string,
  rawMimeType: string,
  languageHint: PreferredUiLanguage | 'auto' = 'auto'
): Promise<TranscriptionResult> {
  const mimeType = normalizeAudioMimeType(rawMimeType);

  // Use Google Cloud Speech-to-Text (am-ET) when Cloud STT credentials are configured
  const cloudResult = await tryGoogleCloudSpeechToText(audioBase64, mimeType);
  if (cloudResult) {
    return cloudResult;
  }

  const ai = getBaseAiClient();
  const audioPart = {
    inlineData: {
      mimeType,
      data: audioBase64,
    },
  };

  const hintLine =
    languageHint === 'am'
      ? 'The speaker interface is set to Amharic (am-ET), though they may mix English technical terms.'
      : languageHint === 'en'
        ? 'The speaker may speak Amharic (am-ET), English, or mixed Amharic with English technical terms.'
        : 'Detect naturally whether the speaker uses Amharic (am-ET), English, or mixed Amharic-English.';

  const prompt = `Transcribe the spoken audio accurately into clean text.
${hintLine}

Rules:
1. For Amharic speech (am-ET), ALWAYS write in proper Amharic Ge'ez Unicode script (አማርኛ) — NEVER transliterate Amharic into Latin letters.
2. When English technical architecture, carpentry, or construction terms are spoken inside an Amharic sentence (such as MDF, HCB, PVC, CAD, slab, footing, wardrobe, concrete, C20, C25, plywood, tile, gypsum, design, plan), write those technical terms clearly in English or standard Ethiopian usage as spoken.
3. Understand Ethiopian construction & wood terms accurately (e.g., ዋንዛ / Wanza, ጥድ / Tid, ዝግባ / Zigba, ብሎኬት / Blocket, አርማታ / Armata, አሸዋ / Ashewa, ጠጠር / Teter, ምጣድ / Mitad, ሳሎን / Salon, ጓዳ / Guda, ቆርቆሮ / Qorqoro, ፌርማ / Ferma, በርጋ / Berga, ኩንታል / Quintal).
4. If the audio is silent, contains only background noise, is cut off, or is too unclear to transcribe reliably, set "uncertain" to true, explain briefly in "reason", and do NOT invent or guess words.
5. Do not translate the speech — transcribe it verbatim in the language(s) spoken.`;

  const runModel = async (model: string) => {
    if (model === 'gemini-3.5-transcribe') {
      return ai.models.generateContent({
        model,
        contents: {
          parts: [
            audioPart,
            {
              text: `${prompt}\n\nRespond ONLY with valid JSON: {"transcript":"...","detectedLanguage":"am|en|mixed|unknown","uncertain":false,"reason":""}`,
            },
          ],
        },
      });
    }

    return ai.models.generateContent({
      model,
      contents: { parts: [audioPart, { text: prompt }] },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transcript: {
              type: Type.STRING,
              description: 'Exact verbatim transcription in Ge’ez Unicode and/or English.',
            },
            detectedLanguage: {
              type: Type.STRING,
              description: 'One of: am, en, mixed, unknown',
            },
            uncertain: {
              type: Type.BOOLEAN,
              description: 'True if silent, noisy, or unintelligible.',
            },
            reason: {
              type: Type.STRING,
              description: 'Short explanation if uncertain is true.',
            },
          },
        },
      },
    });
  };

  let response;
  let lastError: unknown;
  for (const model of TRANSCRIBE_MODELS) {
    try {
      response = await runModel(model);
      break;
    } catch (err) {
      lastError = err;
      const msg = ((err as { message?: string })?.message || '').toLowerCase();
      const status = (err as { status?: number })?.status;
      console.warn(`[STT] model=${model} status=${status} msg=${msg.slice(0, 140)}`);
      const isRetryableWithFallback =
        status === 503 ||
        status === 429 ||
        status === 404 ||
        status === 400 ||
        msg.includes('unavailable') ||
        msg.includes('resource_exhausted') ||
        msg.includes('quota') ||
        msg.includes('high demand');
      if (!isRetryableWithFallback) {
        throw err;
      }
    }
  }
  if (!response) {
    throw lastError;
  }

  let rawText = (response.text ?? '').trim();
  if (rawText.startsWith('```')) {
    rawText = rawText.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  }
  if (!rawText) {
    return {
      transcript: '',
      detectedLanguage: 'unknown',
      uncertain: true,
      reason: 'Could not hear clear speech. Please try recording again.',
      provider: 'gemini-transcribe',
    };
  }

  try {
    const parsed = JSON.parse(rawText) as {
      transcript?: string;
      detectedLanguage?: string;
      uncertain?: boolean;
      reason?: string;
    };
    const transcript = (parsed.transcript ?? '').trim();
    const lang =
      parsed.detectedLanguage === 'am' ||
      parsed.detectedLanguage === 'en' ||
      parsed.detectedLanguage === 'mixed'
        ? parsed.detectedLanguage
        : 'unknown';

    return {
      transcript,
      detectedLanguage: lang,
      uncertain: Boolean(parsed.uncertain) || transcript.length === 0,
      reason: parsed.reason?.trim() || undefined,
      provider: 'gemini-transcribe',
    };
  } catch {
    return {
      transcript: rawText,
      detectedLanguage: /[\u1200-\u137F]/.test(rawText) ? 'am' : 'en',
      uncertain: false,
      provider: 'gemini-transcribe',
    };
  }
}

export function prepareTextForSpeech(markdown: string): string {
  let text = markdown;

  // Remove fenced code blocks if any
  text = text.replace(/```[\s\S]*?```/g, ' ');

  // Replace markdown links [label](url) -> label
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  // Remove table separator lines (|---|---|)
  text = text.replace(/^\|[\s:-|]+\|$/gm, '');

  // Clean table pipes into natural comma pauses
  text = text.replace(/^\|(.*)\|$/gm, (_m, row: string) =>
    row
      .split('|')
      .map((cell) => cell.trim())
      .filter(Boolean)
      .join(', ') + '.'
  );

  // Remove headings, bold, italic, inline code, blockquote markers
  text = text
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~`]+/g, '')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/^>\s+/gm, '');

  // Normalize common metric & Ethiopian symbols for natural reading
  text = text
    .replace(/\bm²\b/g, ' square meters')
    .replace(/\bm³\b/g, ' cubic meters')
    .replace(/(\d+)\s*×\s*(\d+)/g, '$1 by $2')
    .replace(/\s+/g, ' ')
    .trim();

  return text;
}

function splitTextIntoSpeechChunks(text: string, maxChars = 1200): string[] {
  if (text.length <= maxChars) return [text];

  const chunks: string[] = [];
  // Split on English or Ethiopic sentence terminators (። ? ! .)
  const sentences = text.split(/(?<=[.!?።])\s+/);
  let current = '';

  for (const sentence of sentences) {
    if (!sentence.trim()) continue;
    if ((current + ' ' + sentence).trim().length <= maxChars) {
      current = (current + ' ' + sentence).trim();
    } else {
      if (current) chunks.push(current);
      if (sentence.length <= maxChars) {
        current = sentence.trim();
      } else {
        // Hard wrap overly long single sentences
        for (let i = 0; i < sentence.length; i += maxChars) {
          chunks.push(sentence.slice(i, i + maxChars).trim());
        }
        current = '';
      }
    }
  }
  if (current) chunks.push(current);

  // Cap total spoken chunks to 4 clips (~4,800 chars) to keep latency reasonable
  return chunks.slice(0, 4);
}

function concatenateWavBuffers(buffers: Buffer[]): Buffer {
  if (buffers.length === 1) return buffers[0];
  const headerSize = 44;
  const firstHeader = Buffer.from(buffers[0].subarray(0, headerSize));
  const pcmParts = [
    buffers[0].subarray(headerSize),
    ...buffers.slice(1).map((b) => (b.length > headerSize ? b.subarray(headerSize) : b)),
  ];
  const combinedPcm = Buffer.concat(pcmParts);
  const totalDataSize = combinedPcm.length;

  // Update RIFF chunk size (offset 4) and data subchunk2 size (offset 40)
  firstHeader.writeUInt32LE(36 + totalDataSize, 4);
  firstHeader.writeUInt32LE(totalDataSize, 40);

  return Buffer.concat([firstHeader, combinedPcm]);
}

export async function synthesizeSeraSpeech(
  rawText: string,
  uiLanguage: PreferredUiLanguage = 'en'
): Promise<{ audioBase64: string; mimeType: 'audio/wav' }> {
  const client = getTtsClient();
  const cleanText = prepareTextForSpeech(rawText);

  if (!cleanText) {
    const err = new Error('No readable text available to synthesize.') as Error & {
      statusCode?: number;
    };
    err.statusCode = 400;
    throw err;
  }

  const chunks = splitTextIntoSpeechChunks(cleanText, 1200);
  const hasEthiopic = /[\u1200-\u137F]/.test(cleanText);
  const styleHint =
    hasEthiopic || uiLanguage === 'am'
      ? 'Warm, articulate Ethiopian architecture and construction advisor. Speak Amharic words clearly with natural Ethiopian cadence, and pronounce English technical construction terms cleanly.'
      : 'Warm, articulate Ethiopian architecture and construction advisor. Speak clearly and naturally at a steady pace.';

  const generateClip = async (clipText: string, model: string): Promise<Buffer> => {
    const response = await client.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: clipText,
              speechMetadata: {
                style: styleHint,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('Speech synthesis returned empty audio data.');
    }
    return Buffer.from(base64Audio, 'base64');
  };

  const wavClips: Buffer[] = [];
  for (const chunk of chunks) {
    try {
      wavClips.push(await generateClip(chunk, TTS_PRIMARY_MODEL));
    } catch (err) {
      const msg = ((err as { message?: string })?.message || '').toLowerCase();
      const status = (err as { status?: number })?.status;
      if (status === 503 || msg.includes('unavailable') || msg.includes('high demand')) {
        wavClips.push(await generateClip(chunk, TTS_FALLBACK_MODEL));
      } else {
        throw err;
      }
    }
  }

  const finalWav = concatenateWavBuffers(wavClips);
  return {
    audioBase64: finalWav.toString('base64'),
    mimeType: 'audio/wav',
  };
}
