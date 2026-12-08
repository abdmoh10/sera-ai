import { useEffect, useRef, useState } from 'react';
import { ArrowDown, X } from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';
import type { Attachment, ChatMessage, VoicePlaybackStatus } from '../types/chat.ts';
import { MessageItem } from './MessageItem.tsx';

interface MessageListProps {
  messages: ChatMessage[];
  isGenerating: boolean;
  t: TranslationBundle;
  activeAudioMessageId: string | null;
  audioStatus: VoicePlaybackStatus;
  audioCurrentTime: number;
  audioDuration: number;
  audioErrorMessageId: string | null;
  audioErrorText: string | null;
  onPlayVoice: (message: ChatMessage) => void;
  onPauseVoice: () => void;
  onResumeVoice: () => void;
  onStopVoice: () => void;
  onRetryLast: () => void;
}

export function MessageList({
  messages,
  isGenerating,
  t,
  activeAudioMessageId,
  audioStatus,
  audioCurrentTime,
  audioDuration,
  audioErrorMessageId,
  audioErrorText,
  onPlayVoice,
  onPauseVoice,
  onResumeVoice,
  onStopVoice,
  onRetryLast,
}: MessageListProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const [autoScrollEnabled, setAutoScrollEnabled] = useState(true);
  const [previewImage, setPreviewImage] = useState<Attachment | null>(null);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setAutoScrollEnabled(distanceFromBottom < 120);
  };

  useEffect(() => {
    if (autoScrollEnabled && bottomAnchorRef.current) {
      bottomAnchorRef.current.scrollIntoView({ behavior: isGenerating ? 'auto' : 'smooth' });
    }
  }, [messages, isGenerating, autoScrollEnabled]);

  useEffect(() => {
    if (!previewImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewImage(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewImage]);

  const scrollToBottom = () => {
    setAutoScrollEnabled(true);
    bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="relative flex-1 overflow-hidden flex flex-col">
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 sm:px-6 py-6"
      >
        <div className="max-w-3xl mx-auto space-y-7 pb-4">
          {messages.map((msg, index) => {
            const isLast = index === messages.length - 1;
            const isStreamingMsg = isGenerating && isLast && msg.role === 'assistant';
            const isActiveAudio = activeAudioMessageId === msg.id;

            return (
              <MessageItem
                key={msg.id}
                message={msg}
                isStreaming={isStreamingMsg}
                t={t}
                playbackStatus={isActiveAudio ? audioStatus : 'idle'}
                playbackCurrentTime={isActiveAudio ? audioCurrentTime : 0}
                playbackDuration={isActiveAudio ? audioDuration : 0}
                playbackError={audioErrorMessageId === msg.id ? audioErrorText : null}
                onPlayVoice={() => onPlayVoice(msg)}
                onPauseVoice={onPauseVoice}
                onResumeVoice={onResumeVoice}
                onStopVoice={onStopVoice}
                onRetry={isLast && msg.error ? onRetryLast : undefined}
                onPreviewImage={setPreviewImage}
              />
            );
          })}
          <div ref={bottomAnchorRef} />
        </div>
      </div>

      {!autoScrollEnabled && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10">
          <button
            type="button"
            onClick={scrollToBottom}
            aria-label="Scroll to latest message"
            className="flex items-center justify-center w-9 h-9 rounded-full bg-white border border-slate-200 shadow-md text-slate-700 hover:text-slate-900 hover:bg-slate-50 transition-colors"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {previewImage && previewImage.data && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewImage.name}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewImage(null)}
            aria-label={t.closePreview}
            className="absolute top-4 right-4 p-2.5 rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={`data:${previewImage.mimeType};base64,${previewImage.data}`}
            alt={previewImage.name}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-xl object-contain shadow-2xl bg-white"
          />
        </div>
      )}
    </div>
  );
}
