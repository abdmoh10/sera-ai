import { useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  Check,
  Copy,
  FileText,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';
import type { Attachment, ChatMessage, VoicePlaybackStatus } from '../types/chat.ts';
import { formatFileSize } from '../utils/fileProcessing.ts';
import { SeraLogo } from './SeraLogo.tsx';

interface MessageItemProps {
  message: ChatMessage;
  isStreaming: boolean;
  t: TranslationBundle;
  playbackStatus: VoicePlaybackStatus;
  playbackCurrentTime: number;
  playbackDuration: number;
  playbackError: string | null;
  onPlayVoice: () => void;
  onPauseVoice: () => void;
  onResumeVoice: () => void;
  onStopVoice: () => void;
  onRetry?: () => void;
  onPreviewImage: (attachment: Attachment) => void;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatAudioSeconds(secs: number): string {
  const safe = Math.max(0, Math.floor(secs));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function MessageItem({
  message,
  isStreaming,
  t,
  playbackStatus,
  playbackCurrentTime,
  playbackDuration,
  playbackError,
  onPlayVoice,
  onPauseVoice,
  onResumeVoice,
  onStopVoice,
  onRetry,
  onPreviewImage,
}: MessageItemProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!message.content) return;
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%] sm:max-w-[78%] flex flex-col items-end gap-2">
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {message.attachments.map((att) => {
                const isImage = att.mimeType.startsWith('image/');
                if (isImage && att.data) {
                  return (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => onPreviewImage(att)}
                      className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                    >
                      <img
                        src={`data:${att.mimeType};base64,${att.data}`}
                        alt={att.name}
                        className="h-36 w-auto max-w-[220px] object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                      />
                    </button>
                  );
                }

                return (
                  <div
                    key={att.id}
                    className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
                  >
                    <FileText className="w-4 h-4 text-teal-700 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-medium truncate max-w-[160px]">{att.name}</div>
                      <div className="text-slate-400 tabular-nums">
                        {formatFileSize(att.size)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {message.content.trim() && (
            <div className="rounded-2xl border border-slate-200 bg-slate-100 px-4 py-3 text-[15px] leading-relaxed text-slate-900 whitespace-pre-wrap break-words">
              {message.content}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3 sm:gap-4">
      <div className="mt-0.5 shrink-0">
        <SeraLogo className="w-7 h-7" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1.5 text-xs text-slate-500">
          <span className="font-semibold text-slate-900">{t.brandName}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatTime(message.createdAt)}</span>
        </div>

        {message.error ? (
          <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 text-sm text-red-900">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2.5">
                <p className="leading-relaxed">{message.error}</p>
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-50 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t.retryLabel}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : isStreaming && !message.content ? (
          <div className="inline-flex items-center gap-2 py-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-teal-700" />
            <span>{t.thinkingLabel}</span>
          </div>
        ) : (
          <div className="sera-prose">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                table: ({ children }: { children?: ReactNode }) => (
                  <div className="table-wrap">
                    <table>{children}</table>
                  </div>
                ),
                a: ({ href, children }: { href?: string; children?: ReactNode }) => (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {children}
                  </a>
                ),
              }}
            >
              {message.content}
            </ReactMarkdown>
            {isStreaming && (
              <span
                aria-hidden="true"
                className="inline-block w-1.5 h-4 ml-1 align-middle bg-teal-700 animate-pulse rounded-xs"
              />
            )}
          </div>
        )}

        {!isStreaming && !message.error && message.content && (
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors min-h-[32px]"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-teal-700" />
                    <span className="text-teal-800">{t.copiedLabel}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t.copyLabel}</span>
                  </>
                )}
              </button>

              {/* Speaker / TTS playback controls */}
              {playbackStatus === 'idle' && (
                <button
                  type="button"
                  onClick={onPlayVoice}
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-teal-800 hover:bg-teal-50/70 transition-colors min-h-[32px]"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{t.listenLabel}</span>
                </button>
              )}

              {playbackStatus === 'loading' && (
                <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700" />
                  <span>{t.preparingVoiceLabel}</span>
                  <button
                    type="button"
                    onClick={onStopVoice}
                    aria-label={t.stopVoiceLabel}
                    className="ml-1 text-slate-500 hover:text-slate-900"
                  >
                    <Square className="w-3 h-3 fill-current" />
                  </button>
                </div>
              )}

              {(playbackStatus === 'playing' || playbackStatus === 'paused') && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700/30 bg-teal-50/60 px-2.5 py-1 text-xs text-teal-950">
                  <button
                    type="button"
                    onClick={playbackStatus === 'playing' ? onPauseVoice : onResumeVoice}
                    aria-label={
                      playbackStatus === 'playing' ? t.pauseVoiceLabel : t.resumeVoiceLabel
                    }
                    className="inline-flex items-center gap-1 font-medium px-1.5 py-0.5 rounded hover:bg-teal-100/70 transition-colors"
                  >
                    {playbackStatus === 'playing' ? (
                      <>
                        <Pause className="w-3.5 h-3.5 text-teal-800" />
                        <span>{t.pauseVoiceLabel}</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 text-teal-800" />
                        <span>{t.resumeVoiceLabel}</span>
                      </>
                    )}
                  </button>

                  <span className="text-[11px] text-teal-800 tabular-nums px-1">
                    {formatAudioSeconds(playbackCurrentTime)}
                    {playbackDuration > 0 ? ` / ${formatAudioSeconds(playbackDuration)}` : ''}
                  </span>

                  <button
                    type="button"
                    onClick={onStopVoice}
                    aria-label={t.stopVoiceLabel}
                    title={t.stopVoiceLabel}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-slate-600 hover:text-slate-900 hover:bg-teal-100/70 transition-colors"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>{t.stopVoiceLabel}</span>
                  </button>
                </div>
              )}
            </div>

            {playbackError && (
              <div className="flex items-center gap-2 text-xs text-red-700">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{playbackError}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
