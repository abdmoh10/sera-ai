import type { Attachment } from '../types/chat.ts';

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function compressImageIfNeeded(
  dataUrl: string,
  mimeType: string
): Promise<{ data: string; mimeType: string }> {
  // Keep GIFs untouched and skip compression if already compact (< 450 KB base64)
  if (mimeType === 'image/gif' || dataUrl.length < 600_000) {
    const base64 = dataUrl.split(',')[1] ?? '';
    return Promise.resolve({ data: base64, mimeType });
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      let { width, height } = img;

      if (width <= maxDim && height <= maxDim && dataUrl.length < 1_500_000) {
        const base64 = dataUrl.split(',')[1] ?? '';
        resolve({ data: base64, mimeType });
        return;
      }

      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        const base64 = dataUrl.split(',')[1] ?? '';
        resolve({ data: base64, mimeType });
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      const outputMime = mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
      const compressedUrl =
        outputMime === 'image/jpeg'
          ? canvas.toDataURL('image/jpeg', 0.85)
          : canvas.toDataURL('image/png');
      const base64 = compressedUrl.split(',')[1] ?? '';
      resolve({ data: base64, mimeType: outputMime });
    };
    img.onerror = () => {
      const base64 = dataUrl.split(',')[1] ?? '';
      resolve({ data: base64, mimeType });
    };
    img.src = dataUrl;
  });
}

export async function processSelectedFiles(
  files: File[],
  existingCount: number,
  messages: {
    fileLimitError: string;
    fileTypeError: string;
    fileSizeError: string;
  }
): Promise<{ attachments: Attachment[]; error: string | null }> {
  if (existingCount + files.length > 4) {
    return { attachments: [], error: messages.fileLimitError };
  }

  const attachments: Attachment[] = [];

  for (const file of files) {
    const mime = file.type.toLowerCase();
    if (!ALLOWED_TYPES.has(mime)) {
      return { attachments: [], error: messages.fileTypeError };
    }
    if (file.size > MAX_FILE_BYTES) {
      return { attachments: [], error: messages.fileSizeError };
    }

    const dataUrl = await readFileAsDataUrl(file);
    if (mime === 'application/pdf') {
      const base64 = dataUrl.split(',')[1] ?? '';
      attachments.push({
        id: crypto.randomUUID(),
        name: file.name,
        mimeType: mime,
        size: file.size,
        data: base64,
      });
    } else {
      const optimized = await compressImageIfNeeded(dataUrl, mime);
      attachments.push({
        id: crypto.randomUUID(),
        name: file.name,
        mimeType: optimized.mimeType,
        size: file.size,
        data: optimized.data,
      });
    }
  }

  return { attachments, error: null };
}
