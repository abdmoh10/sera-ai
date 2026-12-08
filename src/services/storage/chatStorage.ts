import type { Conversation, Language } from '../../types/chat.ts';

/**
 * Storage abstraction so localStorage can be swapped cleanly for Firestore
 * or another cloud backend in future versions without modifying UI components.
 */
export interface ChatStorageRepository {
  loadConversations(): Conversation[];
  saveConversations(conversations: Conversation[]): void;
  loadActiveConversationId(): string | null;
  saveActiveConversationId(id: string | null): void;
  loadLanguage(): Language;
  saveLanguage(language: Language): void;
  loadAutoSpeak(): boolean;
  saveAutoSpeak(enabled: boolean): void;
}

const CONVERSATIONS_KEY = 'sera_ai_conversations_v1';
const ACTIVE_ID_KEY = 'sera_ai_active_conversation_v1';
const LANGUAGE_KEY = 'sera_ai_language_v1';
const AUTO_SPEAK_KEY = 'sera_ai_auto_speak_v1';

class LocalStorageChatRepository implements ChatStorageRepository {
  loadConversations(): Conversation[] {
    try {
      const raw = window.localStorage.getItem(CONVERSATIONS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (c): c is Conversation =>
          Boolean(c) &&
          typeof c.id === 'string' &&
          typeof c.title === 'string' &&
          Array.isArray(c.messages)
      );
    } catch {
      return [];
    }
  }

  saveConversations(conversations: Conversation[]): void {
    try {
      window.localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
    } catch {
      // If localStorage quota is approached due to large base64 attachments in older chats,
      // gracefully strip inline binary data from older attachments while retaining metadata & text.
      try {
        const trimmed = conversations.map((conv, convIdx) => ({
          ...conv,
          messages: conv.messages.map((msg, msgIdx) => {
            const isRecent = convIdx === 0 && msgIdx >= conv.messages.length - 4;
            if (isRecent || !msg.attachments?.length) return msg;
            return {
              ...msg,
              attachments: msg.attachments.map((att) => ({
                ...att,
                data: '',
              })),
            };
          }),
        }));
        window.localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(trimmed));
      } catch {
        // Ignore storage overflow gracefully without breaking active chat state
      }
    }
  }

  loadActiveConversationId(): string | null {
    try {
      return window.localStorage.getItem(ACTIVE_ID_KEY);
    } catch {
      return null;
    }
  }

  saveActiveConversationId(id: string | null): void {
    try {
      if (id) {
        window.localStorage.setItem(ACTIVE_ID_KEY, id);
      } else {
        window.localStorage.removeItem(ACTIVE_ID_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }

  loadLanguage(): Language {
    try {
      const saved = window.localStorage.getItem(LANGUAGE_KEY);
      return saved === 'am' ? 'am' : 'en';
    } catch {
      return 'en';
    }
  }

  saveLanguage(language: Language): void {
    try {
      window.localStorage.setItem(LANGUAGE_KEY, language);
    } catch {
      // Ignore storage errors
    }
  }

  loadAutoSpeak(): boolean {
    try {
      return window.localStorage.getItem(AUTO_SPEAK_KEY) === 'true';
    } catch {
      return false;
    }
  }

  saveAutoSpeak(enabled: boolean): void {
    try {
      window.localStorage.setItem(AUTO_SPEAK_KEY, enabled ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
  }
}

export const chatStorage: ChatStorageRepository = new LocalStorageChatRepository();
