import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import {
  AlertCircle,
  ArrowUp,
  Check,
  FileText,
  Loader2,
  Mic,
  Paperclip,
  Square,
  X,
} from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';
import type { Attachment } from '../types/chat.ts';
import { formatFileSize, processSelectedFiles } from '../utils/fileProcessing.ts';

interface ChatComposerProps {
  t: TranslationBundle;
  isGenerating: boolean;
  draftText: string;
  onDraftTextChange: (value: string) => void;
  attachments: Attachment[];
  onAttachmentsChange: (items: Attachment[]) => void;
  onSend: () => void;
  onStop: () => void;
  // Voice input props
  isRecording: boolean;
  isTranscribing: boolean;
  recordingSeconds: number;
  audioLevel: number;
  voiceError: string | null;
  transcriptionWarning: string | null;
  onStartVoiceInput: () => void;
  onStopVoiceInput: () => void;
  onCancelVoiceInput: () => void;
  onDismissVoiceBanner: () => void;
}

function formatRecordingTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function ChatComposer({
  t,
  isGenerating,
  draftText,
  onDraftTextChange,
  attachments,
  onAttachmentsChange,
  onSend,
  onStop,
  isRecording,
  isTranscribing,
  recordingSeconds,
  audioLevel,
  voiceError,
  transcriptionWarning,
  onStartVoiceInput,
  onStopVoiceInput,
  onCancelVoiceInput,
  onDismissVoiceBanner,
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [draftText]);

  // Focus textarea automatically when transcription populates text so user can edit right away
  useEffect(() => {
    if (!isRecording && !isTranscribing && draftText && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isRecording, isTranscribing]);

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setUploadError(null);
    const result = await processSelectedFiles(files, attachments.length, {
      fileLimitError: t.fileLimitError,
      fileTypeError: t.fileTypeError,
      fileSizeError: t.fileSizeError,
    });

    if (result.error) {
      setUploadError(result.error);
      return;
    }

    onAttachmentsChange([...attachments, ...result.attachments]);
  };

  const removeAttachment = (id: string) => {
    onAttachmentsChange(attachments.filter((item) => item.id !== id));
    setUploadError(null);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isGenerating && !isRecording && !isTranscribing && (draftText.trim() || attachments.length > 0)) {
        onSend();
      }
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const pastedFiles = items
      .filter((item) => item.kind === 'file')
      .map((item) => item.getAsFile())
      .filter((f): f is File => Boolean(f));

    if (pastedFiles.length > 0) {
      e.preventDefault();
      void handleFiles(pastedFiles);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files?.length) {
      void handleFiles(e.dataTransfer.files);
    }
  };

  const canSend =
    !isGenerating &&
    !isRecording &&
    !isTranscribing &&
    (draftText.trim().length > 0 || attachments.length > 0);

  const levelBars = [0.35, 0.65, 1.0, 0.75, 0.45];

  return (
    <div className="shrink-0 bg-slate-50/90 border-t border-slate-200 px-4 sm:px-6 pt-3 pb-4">
      <div className="max-w-3xl mx-auto">
        {(uploadError || voiceError || transcriptionWarning) && (
          <div
            className={`mb-2.5 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
              uploadError || voiceError
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadError || voiceError || transcriptionWarning}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setUploadError(null);
                onDismissVoiceBanner();
              }}
              aria-label={t.cancel}
              className="p-1 rounded hover:bg-black/5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`relative rounded-xl border bg-white transition-colors ${
            isDragging
              ? 'border-teal-700 bg-teal-50/30 ring-2 ring-teal-700/15'
              : isRecording
                ? 'border-teal-700 ring-2 ring-teal-700/15'
                : 'border-slate-200 focus-within:border-teal-700 focus-within:ring-2 focus-within:ring-teal-700/10'
          }`}
        >
          {isDragging && (
            <div className="px-4 py-2 text-xs font-medium text-teal-800 border-b border-teal-200/70">
              {t.dropFilesHint}
            </div>
          )}

          {/* Active Voice Recording / Transcribing Strip */}
          {(isRecording || isTranscribing) && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 border-b border-slate-200 bg-teal-50/50 rounded-t-xl">
              <div className="flex items-center gap-2.5 min-w-0">
                {isRecording ? (
                  <>
                    <div
                      className="flex items-center gap-0.5 h-5 px-1"
                      aria-hidden="true"
                    >
                      {levelBars.map((weight, i) => {
                        const heightPx = Math.max(4, Math.round(4 + audioLevel * 14 * weight));
                        return (
                          <span
                            key={i}
                            style={{ height: `${heightPx}px` }}
                            className="w-1 rounded-full bg-teal-700 transition-[height] duration-75"
                          />
                        );
                      })}
                    </div>
                    <span className="text-xs font-semibold text-teal-900 truncate">
                      {t.listeningLabel}
                    </span>
                    <span className="text-xs font-mono text-teal-800 tabular-nums shrink-0">
                      {formatRecordingTimer(recordingSeconds)}
                    </span>
                  </>
                ) : (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-teal-700 shrink-0" />
                    <span className="text-xs font-medium text-teal-900">
                      {t.transcribingLabel}
                    </span>
                  </>
                )}
              </div>

              {isRecording && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={onCancelVoiceInput}
                    className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap min-h-[32px]"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={onStopVoiceInput}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-700 hover:bg-teal-800 text-xs font-medium text-white transition-colors whitespace-nowrap min-h-[32px]"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t.micStopLabel}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Attachment Previews */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2.5 px-3.5 pt-3 pb-1">
              {attachments.map((att) => {
                const isImage = att.mimeType.startsWith('image/');
                return (
                  <div
                    key={att.id}
                    className="relative group flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-1.5 pr-7"
                  >
                    {isImage ? (
                      <img
                        src={`data:${att.mimeType};base64,${att.data}`}
                        alt={att.name}
                        className="w-11 h-11 rounded object-cover shrink-0 bg-white"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded bg-white border border-slate-200 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5 text-teal-700" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-800 truncate max-w-[130px]">
                        {att.name}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        {formatFileSize(att.size)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="absolute top-1 right-1 p-1 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-200/80 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Input & Controls */}
          <div className="flex items-end gap-1.5 sm:gap-2 p-2 sm:p-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  void handleFiles(e.target.files);
                }
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isRecording || isTranscribing}
              aria-label={t.attachFileLabel}
              title={t.attachmentsMaxHint}
              className="shrink-0 w-10 h-10 sm:w-10 sm:h-10 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <Paperclip className="w-5 h-5" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={draftText}
              onChange={(e) => onDraftTextChange(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={t.inputPlaceholder}
              aria-label={t.inputPlaceholder}
              className="flex-1 resize-none bg-transparent py-2 px-1 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none max-h-[180px]"
            />

            {/* Microphone Button */}
            <button
              type="button"
              onClick={isRecording ? onStopVoiceInput : onStartVoiceInput}
              disabled={isGenerating || isTranscribing}
              aria-label={isRecording ? t.micStopLabel : t.micStartLabel}
              title={isRecording ? t.micStopLabel : t.micStartLabel}
              className={`shrink-0 w-10 h-10 rounded-lg flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:opacity-40 ${
                isRecording
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : 'text-slate-600 hover:text-teal-800 hover:bg-teal-50'
              }`}
            >
              {isRecording ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-5 h-5" />}
            </button>

            {isGenerating ? (
              <button
                type="button"
                onClick={onStop}
                aria-label={t.stopLabel}
                title={t.stopLabel}
                className="shrink-0 w-10 h-10 rounded-lg bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSend}
                disabled={!canSend}
                aria-label={t.sendLabel}
                title={t.sendLabel}
                className={`shrink-0 w-10 h-10 rounded-lg flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                  canSend
                    ? 'bg-teal-700 hover:bg-teal-800 text-white'
                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                }`}
              >
                <ArrowUp className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        <p className="mt-2 text-center text-[11px] text-slate-500 leading-snug">
          {t.disclaimer}
        </p>
      </div>
    </div>
  );
}
