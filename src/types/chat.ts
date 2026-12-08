export type Language = 'en' | 'am';

export type MessageRole = 'user' | 'assistant';

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  data: string; // base64 payload without data URL prefix
}

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  attachments?: Attachment[];
  createdAt: number;
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export type VoicePlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused';

export interface TranscriptionResult {
  transcript: string;
  detectedLanguage: 'am' | 'en' | 'mixed' | 'unknown';
  uncertain: boolean;
  reason?: string;
  provider?: string;
}

/**
 * Extension point for upcoming SERA AI platform modules
 * (3D visualization, dimensioned drawings, furniture generator, BOQ calculators).
 */
export type FutureToolModuleId =
  | 'chat'
  | 'visualization_3d'
  | 'technical_drawings'
  | 'furniture_generator'
  | 'construction_calculator';
