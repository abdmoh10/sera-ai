import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChatComposer } from './components/ChatComposer.tsx';
import { ChatHeader } from './components/ChatHeader.tsx';
import { MessageList } from './components/MessageList.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { VoiceModePanel } from './components/VoiceModePanel.tsx';
import { WelcomeScreen } from './components/WelcomeScreen.tsx';
import { useVoicePlayer } from './hooks/useVoicePlayer.ts';
import { useVoiceRecorder } from './hooks/useVoiceRecorder.ts';
import { TRANSLATIONS, type SuggestedPromptItem } from './i18n/translations.ts';
import { requestSmartTitle, streamChatResponse } from './services/api/chatApi.ts';
import { transcribeRecordedAudio } from './services/api/speechApi.ts';
import { chatStorage } from './services/storage/chatStorage.ts';
import type { Attachment, ChatMessage, Conversation, Language } from './types/chat.ts';

function deriveFallbackTitle(text: string, fallback: string): string {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  if (!cleaned) return fallback;
  return cleaned.length > 42 ? `${cleaned.slice(0, 42).trim()}...` : cleaned;
}

export default function App() {
  const [language, setLanguage] = useState<Language>(() => chatStorage.loadLanguage());
  const [autoSpeak, setAutoSpeak] = useState<boolean>(() => chatStorage.loadAutoSpeak());
  const [isVoiceMode, setIsVoiceMode] = useState(false);
  const [autoSendClearSpeech, setAutoSendClearSpeech] = useState(true);

  const [conversations, setConversations] = useState<Conversation[]>(() =>
    chatStorage.loadConversations()
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(() => {
    const savedId = chatStorage.loadActiveConversationId();
    const list = chatStorage.loadConversations();
    if (savedId && list.some((c) => c.id === savedId)) {
      return savedId;
    }
    return null;
  });

  const [draftText, setDraftText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceApiError, setVoiceApiError] = useState<string | null>(null);
  const [transcriptionWarning, setTranscriptionWarning] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const transcribeAbortRef = useRef<AbortController | null>(null);
  const autoSpeakRef = useRef(autoSpeak);
  const isVoiceModeRef = useRef(isVoiceMode);
  const languageRef = useRef(language);

  useEffect(() => {
    autoSpeakRef.current = autoSpeak;
  }, [autoSpeak]);

  useEffect(() => {
    isVoiceModeRef.current = isVoiceMode;
  }, [isVoiceMode]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  const t = TRANSLATIONS[language];

  const recorder = useVoiceRecorder(t);
  const player = useVoicePlayer();

  useEffect(() => {
    chatStorage.saveLanguage(language);
    document.documentElement.lang = language === 'am' ? 'am' : 'en';
  }, [language]);

  useEffect(() => {
    chatStorage.saveAutoSpeak(autoSpeak);
  }, [autoSpeak]);

  useEffect(() => {
    chatStorage.saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    chatStorage.saveActiveConversationId(activeConversationId);
  }, [activeConversationId]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const handleNewChat = () => {
    if (isGenerating) {
      abortControllerRef.current?.abort();
      setIsGenerating(false);
    }
    player.stop();
    if (recorder.isRecording) {
      recorder.cancelRecording();
    }
    setActiveConversationId(null);
    setDraftText('');
    setAttachments([]);
    setVoiceApiError(null);
    setTranscriptionWarning(null);
  };

  const handleSelectConversation = (id: string) => {
    if (isGenerating && id !== activeConversationId) {
      abortControllerRef.current?.abort();
      setIsGenerating(false);
    }
    player.stop();
    setActiveConversationId(id);
  };

  const handleRenameConversation = (id: string, newTitle: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c))
    );
  };

  const handleDeleteConversation = (id: string) => {
    if (isGenerating && id === activeConversationId) {
      abortControllerRef.current?.abort();
      setIsGenerating(false);
    }
    if (id === activeConversationId) {
      player.stop();
    }
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      setActiveConversationId(null);
    }
  };

  const runAssistantTurn = useCallback(
    async (
      conversationId: string,
      historyForModel: ChatMessage[],
      assistantMessageId: string,
      isFirstTurn: boolean,
      firstUserPromptText: string
    ) => {
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsGenerating(true);

      let accumulatedReply = '';

      if (isFirstTurn && firstUserPromptText.trim()) {
        void requestSmartTitle(firstUserPromptText, languageRef.current).then(
          (smartTitle) => {
            if (smartTitle) {
              setConversations((prev) =>
                prev.map((c) => (c.id === conversationId ? { ...c, title: smartTitle } : c))
              );
            }
          }
        );
      }

      let hadError = false;
      try {
        await streamChatResponse({
          messages: historyForModel,
          uiLanguage: languageRef.current,
          signal: controller.signal,
          onChunk: (chunkText) => {
            accumulatedReply += chunkText;
            setConversations((prev) =>
              prev.map((c) => {
                if (c.id !== conversationId) return c;
                return {
                  ...c,
                  updatedAt: Date.now(),
                  messages: c.messages.map((m) =>
                    m.id === assistantMessageId
                      ? { ...m, content: m.content + chunkText }
                      : m
                  ),
                };
              })
            );
          },
          onError: (errorMessage) => {
            hadError = true;
            setConversations((prev) =>
              prev.map((c) => {
                if (c.id !== conversationId) return c;
                return {
                  ...c,
                  updatedAt: Date.now(),
                  messages: c.messages.map((m) =>
                    m.id === assistantMessageId ? { ...m, error: errorMessage } : m
                  ),
                };
              })
            );
          },
          onDone: () => {
            setIsGenerating(false);
          },
        });
      } catch (err) {
        hadError = true;
        const isAbort = err instanceof DOMException && err.name === 'AbortError';
        if (!isAbort) {
          const message =
            err instanceof Error
              ? err.message
              : 'Unable to reach SERA AI. Please check your connection and try again.';
          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== conversationId) return c;
              return {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantMessageId ? { ...m, error: message } : m
                ),
              };
            })
          );
        }
      } finally {
        setIsGenerating(false);
        abortControllerRef.current = null;
      }

      if (
        !hadError &&
        accumulatedReply.trim() &&
        (autoSpeakRef.current || isVoiceModeRef.current)
      ) {
        void player.playMessage(
          assistantMessageId,
          accumulatedReply,
          languageRef.current
        );
      }
    },
    [player]
  );

  const sendMessage = useCallback(
    (overrideText?: string) => {
      if (isGenerating) return;
      const textToSend = (overrideText ?? draftText).trim();
      const filesToSend = overrideText !== undefined ? [] : attachments;

      if (!textToSend && filesToSend.length === 0) return;

      player.unlockAudio();
      setVoiceApiError(null);
      setTranscriptionWarning(null);

      const now = Date.now();
      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content: textToSend,
        attachments: filesToSend.length > 0 ? filesToSend : undefined,
        createdAt: now,
      };

      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: '',
        createdAt: now + 1,
      };

      if (overrideText === undefined) {
        setDraftText('');
        setAttachments([]);
      }

      if (!activeConversation) {
        const newConvId = crypto.randomUUID();
        const initialTitle = deriveFallbackTitle(
          textToSend || filesToSend[0]?.name || '',
          t.untitledChat
        );
        const newConversation: Conversation = {
          id: newConvId,
          title: initialTitle,
          createdAt: now,
          updatedAt: now,
          messages: [userMessage, assistantMessage],
        };
        setConversations((prev) => [newConversation, ...prev]);
        setActiveConversationId(newConvId);
        void runAssistantTurn(
          newConvId,
          [userMessage],
          assistantMessage.id,
          true,
          textToSend
        );
      } else {
        const updatedHistory = [...activeConversation.messages, userMessage];
        setConversations((prev) =>
          prev.map((c) =>
            c.id === activeConversation.id
              ? {
                  ...c,
                  updatedAt: now,
                  messages: [...c.messages, userMessage, assistantMessage],
                }
              : c
          )
        );
        void runAssistantTurn(
          activeConversation.id,
          updatedHistory,
          assistantMessage.id,
          activeConversation.messages.length === 0,
          textToSend
        );
      }
    },
    [
      activeConversation,
      attachments,
      draftText,
      isGenerating,
      player,
      runAssistantTurn,
      t.untitledChat,
    ]
  );

  const handleRetryLast = () => {
    if (!activeConversation || isGenerating) return;
    const msgs = activeConversation.messages;
    if (msgs.length === 0) return;
    const last = msgs[msgs.length - 1];
    if (last.role !== 'assistant' || !last.error) return;

    const historyWithoutFailed = msgs.slice(0, -1);
    const freshAssistantId = crypto.randomUUID();
    const freshAssistant: ChatMessage = {
      id: freshAssistantId,
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
    };

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? {
              ...c,
              updatedAt: Date.now(),
              messages: [...historyWithoutFailed, freshAssistant],
            }
          : c
      )
    );

    void runAssistantTurn(
      activeConversation.id,
      historyWithoutFailed,
      freshAssistantId,
      false,
      ''
    );
  };

  const handleStopGenerating = () => {
    abortControllerRef.current?.abort();
    setIsGenerating(false);
  };

  const handleSelectSuggestedPrompt = (item: SuggestedPromptItem) => {
    sendMessage(item.prompt);
  };

  // Voice Input Lifecycle
  const handleStartVoiceInput = async () => {
    player.unlockAudio();
    player.stop();
    setVoiceApiError(null);
    setTranscriptionWarning(null);
    recorder.clearError();
    await recorder.startRecording();
  };

  const handleStopVoiceInput = async () => {
    const recorded = await recorder.stopRecording();
    if (!recorded) {
      setTranscriptionWarning(t.transcriptionNoSpeech);
      return;
    }

    setIsTranscribing(true);
    setVoiceApiError(null);
    setTranscriptionWarning(null);

    const controller = new AbortController();
    transcribeAbortRef.current = controller;

    try {
      const result = await transcribeRecordedAudio({
        blob: recorded.blob,
        mimeType: recorded.mimeType,
        languageHint: language,
        signal: controller.signal,
      });

      const recognized = result.transcript.trim();

      if (!recognized) {
        setTranscriptionWarning(result.reason || t.transcriptionNoSpeech);
        return;
      }

      if (result.uncertain) {
        setTranscriptionWarning(result.reason || t.transcriptionUncertainWarning);
        setDraftText((prev) => (prev.trim() ? `${prev.trim()} ${recognized}` : recognized));
        return;
      }

      if (isVoiceMode && autoSendClearSpeech) {
        // In Voice Mode with clear transcription: show recognized words in the chat immediately and speak SERA's reply
        sendMessage(recognized);
      } else {
        // Standard input or review mode: populate editable input box so user can review/edit before sending
        setDraftText((prev) => (prev.trim() ? `${prev.trim()} ${recognized}` : recognized));
      }
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      if (!isAbort) {
        setVoiceApiError(
          err instanceof Error
            ? err.message
            : 'Unable to transcribe audio. Please try again or type your message.'
        );
      }
    } finally {
      setIsTranscribing(false);
      transcribeAbortRef.current = null;
    }
  };

  const handleCancelVoiceInput = () => {
    recorder.cancelRecording();
    transcribeAbortRef.current?.abort();
    setIsTranscribing(false);
  };

  const handleToggleVoiceMode = () => {
    player.unlockAudio();
    if (isVoiceMode) {
      if (recorder.isRecording) {
        recorder.cancelRecording();
      }
      setIsVoiceMode(false);
    } else {
      setIsVoiceMode(true);
      setAutoSpeak(true);
    }
  };

  const handlePlayMessageVoice = (message: ChatMessage) => {
    player.unlockAudio();
    void player.playMessage(message.id, message.content, language);
  };

  const dismissVoiceBanners = () => {
    recorder.clearError();
    setVoiceApiError(null);
    setTranscriptionWarning(null);
  };

  const combinedVoiceError = recorder.recorderError || voiceApiError;
  const hasMessages = Boolean(activeConversation && activeConversation.messages.length > 0);

  return (
    <div className="h-dvh w-full flex overflow-hidden bg-slate-50 text-slate-900">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        language={language}
        t={t}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onChangeLanguage={setLanguage}
      />

      <main className="flex-1 min-w-0 flex flex-col h-full bg-slate-50">
        <ChatHeader
          title={activeConversation?.title ?? t.brandName}
          hasMessages={hasMessages}
          language={language}
          autoSpeak={autoSpeak}
          isVoiceMode={isVoiceMode}
          t={t}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onNewChat={handleNewChat}
          onChangeLanguage={setLanguage}
          onToggleAutoSpeak={() => {
            player.unlockAudio();
            setAutoSpeak((prev) => !prev);
          }}
          onToggleVoiceMode={handleToggleVoiceMode}
        />

        {hasMessages && activeConversation ? (
          <MessageList
            messages={activeConversation.messages}
            isGenerating={isGenerating}
            t={t}
            activeAudioMessageId={player.activeMessageId}
            audioStatus={player.status}
            audioCurrentTime={player.currentTime}
            audioDuration={player.duration}
            audioErrorMessageId={player.errorMessageId}
            audioErrorText={player.errorText}
            onPlayVoice={handlePlayMessageVoice}
            onPauseVoice={player.pause}
            onResumeVoice={player.resume}
            onStopVoice={player.stop}
            onRetryLast={handleRetryLast}
          />
        ) : (
          <WelcomeScreen t={t} onSelectPrompt={handleSelectSuggestedPrompt} />
        )}

        {isVoiceMode ? (
          <VoiceModePanel
            t={t}
            isRecording={recorder.isRecording}
            isTranscribing={isTranscribing}
            isGenerating={isGenerating}
            recordingSeconds={recorder.elapsedSeconds}
            audioLevel={recorder.audioLevel}
            pendingTranscript={draftText}
            onPendingTranscriptChange={setDraftText}
            autoSendClearSpeech={autoSendClearSpeech}
            onToggleAutoSendClearSpeech={() => setAutoSendClearSpeech((v) => !v)}
            voiceError={combinedVoiceError}
            transcriptionWarning={transcriptionWarning}
            playbackStatus={player.status}
            hasMessages={hasMessages}
            onTapToSpeak={handleStartVoiceInput}
            onStopSpeaking={handleStopVoiceInput}
            onCancelRecording={handleCancelVoiceInput}
            onSendTranscript={() => sendMessage()}
            onPausePlayback={player.pause}
            onResumePlayback={player.resume}
            onStopPlayback={player.stop}
            onExitVoiceMode={handleToggleVoiceMode}
            onDismissError={dismissVoiceBanners}
          />
        ) : (
          <ChatComposer
            t={t}
            isGenerating={isGenerating}
            draftText={draftText}
            onDraftTextChange={setDraftText}
            attachments={attachments}
            onAttachmentsChange={setAttachments}
            onSend={() => sendMessage()}
            onStop={handleStopGenerating}
            isRecording={recorder.isRecording}
            isTranscribing={isTranscribing}
            recordingSeconds={recorder.elapsedSeconds}
            audioLevel={recorder.audioLevel}
            voiceError={combinedVoiceError}
            transcriptionWarning={transcriptionWarning}
            onStartVoiceInput={handleStartVoiceInput}
            onStopVoiceInput={handleStopVoiceInput}
            onCancelVoiceInput={handleCancelVoiceInput}
            onDismissVoiceBanner={dismissVoiceBanners}
          />
        )}
      </main>
    </div>
  );
}
