import type { Language, TranscriptionResult } from '../../types/chat.ts';

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.split(',')[1] ?? '';
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export async function transcribeRecordedAudio(params: {
  blob: Blob;
  mimeType: string;
  languageHint: Language | 'auto';
  signal?: AbortSignal;
}): Promise<TranscriptionResult> {
  const audioBase64 = await blobToBase64(params.blob);
  const response = await fetch('/api/speech/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      audioBase64,
      mimeType: params.mimeType,
      languageHint: params.languageHint,
    }),
    signal: params.signal,
  });

  const data = (await response.json().catch(() => ({}))) as TranscriptionResult & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || `Transcription failed (${response.status}).`);
  }

  return data;
}

export async function synthesizeSpeechBlobUrl(params: {
  text: string;
  uiLanguage: Language;
  signal?: AbortSignal;
}): Promise<string> {
  const response = await fetch('/api/speech/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: params.text,
      uiLanguage: params.uiLanguage,
    }),
    signal: params.signal,
  });

  const data = (await response.json().catch(() => ({}))) as {
    audioBase64?: string;
    mimeType?: string;
    error?: string;
  };

  if (!response.ok || !data.audioBase64) {
    throw new Error(data.error || `Voice synthesis failed (${response.status}).`);
  }

  const binaryString = atob(data.audioBase64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}
