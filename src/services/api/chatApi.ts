import type { ChatMessage, Language } from '../../types/chat.ts';

interface StreamChatParams {
  messages: ChatMessage[];
  uiLanguage: Language;
  signal?: AbortSignal;
  onChunk: (chunkText: string) => void;
  onError: (errorMessage: string) => void;
  onDone: () => void;
}

export async function streamChatResponse({
  messages,
  uiLanguage,
  signal,
  onChunk,
  onError,
  onDone,
}: StreamChatParams): Promise<void> {
  const payloadMessages = messages
    .filter((m) => !m.error)
    .map((m) => ({
      role: m.role,
      content: m.content,
      attachments: m.attachments
        ?.filter((a) => Boolean(a.data))
        .map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          data: a.data,
        })),
    }));

  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: payloadMessages,
      uiLanguage,
    }),
    signal,
  });

  if (!response.ok) {
    let errText = `Request failed (${response.status}).`;
    try {
      const errJson = (await response.json()) as { error?: string };
      if (errJson?.error) {
        errText = errJson.error;
      }
    } catch {
      // Fallback to status text
    }
    onError(errText);
    return;
  }

  if (!response.body) {
    onError('No response stream received from server.');
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let finished = false;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n\n');
      buffer = lines.pop() ?? '';

      for (const block of lines) {
        const dataLine = block
          .split('\n')
          .find((line) => line.startsWith('data: '));
        if (!dataLine) continue;

        const rawJson = dataLine.slice(6).trim();
        if (!rawJson) continue;

        try {
          const event = JSON.parse(rawJson) as {
            type: 'chunk' | 'done' | 'error';
            text?: string;
            error?: string;
          };

          if (event.type === 'chunk' && event.text) {
            onChunk(event.text);
          } else if (event.type === 'error') {
            finished = true;
            onError(event.error || 'An error occurred while generating a response.');
            return;
          } else if (event.type === 'done') {
            finished = true;
            onDone();
            return;
          }
        } catch {
          // Skip malformed SSE fragment
        }
      }
    }

    if (!finished) {
      onDone();
    }
  } finally {
    reader.releaseLock();
  }
}

export async function requestSmartTitle(
  firstMessage: string,
  uiLanguage: Language
): Promise<string | null> {
  try {
    const response = await fetch('/api/title', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstMessage, uiLanguage }),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { title?: string };
    return data.title?.trim() || null;
  } catch {
    return null;
  }
}
