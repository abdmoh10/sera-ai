import {
  AlertCircle,
  ArrowUp,
  AudioLines,
  Check,
  Loader2,
  Mic,
  Pause,
  Play,
  Square,
  X,
} from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';
import type { VoicePlaybackStatus } from '../types/chat.ts';

interface VoiceModePanelProps {
  t: TranslationBundle;
  isRecording: boolean;
  isTranscribing: boolean;
  isGenerating: boolean;
  recordingSeconds: number;
  audioLevel: number;
  pendingTranscript: string;
  onPendingTranscriptChange: (val: string) => void;
  autoSendClearSpeech: boolean;
  onToggleAutoSendClearSpeech: () => void;
  voiceError: string | null;
  transcriptionWarning: string | null;
  playbackStatus: VoicePlaybackStatus;
  hasMessages: boolean;
  onTapToSpeak: () => void;
  onStopSpeaking: () => void;
  onCancelRecording: () => void;
  onSendTranscript: () => void;
  onPausePlayback: () => void;
  onResumePlayback: () => void;
  onStopPlayback: () => void;
  onExitVoiceMode: () => void;
  onDismissError: () => void;
}

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function VoiceModePanel({
  t,
  isRecording,
  isTranscribing,
  isGenerating,
  recordingSeconds,
  audioLevel,
  pendingTranscript,
  onPendingTranscriptChange,
  autoSendClearSpeech,
  onToggleAutoSendClearSpeech,
  voiceError,
  transcriptionWarning,
  playbackStatus,
  hasMessages,
  onTapToSpeak,
  onStopSpeaking,
  onCancelRecording,
  onSendTranscript,
  onPausePlayback,
  onResumePlayback,
  onStopPlayback,
  onExitVoiceMode,
  onDismissError,
}: VoiceModePanelProps) {
  const bars = [0.3, 0.55, 0.85, 1, 0.85, 0.55, 0.3];

  const isBusyWaitingOrSpeaking =
    isGenerating || playbackStatus === 'loading' || playbackStatus === 'playing';

  return (
    <div className="shrink-0 border-t border-slate-200 bg-white px-4 sm:px-6 py-4">
      <div className="max-w-3xl mx-auto space-y-3">
        {/* Voice Mode Top Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
              <AudioLines className="w-4 h-4 text-teal-700" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">
                {t.voiceModeTitle}
              </div>
              <div className="text-xs text-slate-500 truncate">
                {t.voiceModeSubtitle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoSendClearSpeech}
                onChange={onToggleAutoSendClearSpeech}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
              />
              <span className="whitespace-nowrap">{t.voiceModeAutoSendLabel}</span>
            </label>

            <button
              type="button"
              onClick={onExitVoiceMode}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              {t.voiceModeExitLabel}
            </button>
          </div>
        </div>

        {/* Error / Uncertainty Banner */}
        {(voiceError || transcriptionWarning) && (
          <div
            className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
              voiceError
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{voiceError || transcriptionWarning}</span>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              aria-label={t.cancel}
              className="p-1 rounded hover:bg-black/5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Editable Transcript Review Box (shown whenever user has pending recognized words) */}
        {!isRecording && !isTranscribing && pendingTranscript.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="text-xs font-medium text-slate-600">
              {t.voiceModeReviewPrompt}
            </div>
            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={pendingTranscript}
                onChange={(e) => onPendingTranscriptChange(e.target.value)}
                className="flex-1 resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={onSendTranscript}
                disabled={!pendingTranscript.trim() || isGenerating}
                className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-40 text-white text-xs font-medium transition-colors min-h-[40px]"
              >
                <ArrowUp className="w-4 h-4" />
                <span>{t.voiceModeSendTranscript}</span>
              </button>
            </div>
          </div>
        )}

        {/* Primary Voice Control Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          {isRecording ? (
            <>
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex items-center gap-1 h-6" aria-hidden="true">
                  {bars.map((weight, idx) => {
                    const heightPx = Math.max(4, Math.round(5 + audioLevel * 18 * weight));
                    return (
                      <span
                        key={idx}
                        style={{ height: `${heightPx}px` }}
                        className="w-1 rounded-full bg-teal-700 transition-[height] duration-75"
                      />
                    );
                  })}
                </div>
                <span className="text-sm font-medium text-slate-900">
                  {t.listeningLabel}
                </span>
                <span className="text-xs font-mono text-slate-600 tabular-nums">
                  {formatTimer(recordingSeconds)}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onCancelRecording}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 min-h-[40px]"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-xs font-medium text-white min-h-[40px]"
                >
                  <Check className="w-4 h-4" />
                  <span>{t.micStopLabel}</span>
                </button>
              </div>
            </>
          ) : isTranscribing ? (
            <div className="flex items-center gap-2.5 py-1 text-sm text-slate-700">
              <Loader2 className="w-4 h-4 animate-spin text-teal-700" />
              <span>{t.transcribingLabel}</span>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                {isGenerating || playbackStatus === 'loading' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-teal-700 shrink-0" />
                    <span className="text-sm text-slate-700 truncate">
                      {isGenerating ? t.voiceModeWaitingReply : t.preparingVoiceLabel}
                    </span>
                  </>
                ) : playbackStatus === 'playing' || playbackStatus === 'paused' ? (
                  <>
                    <span className="text-sm font-medium text-teal-900 truncate">
                      {t.voiceModeSpeakingReply}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={playbackStatus === 'playing' ? onPausePlayback : onResumePlayback}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 hover:bg-slate-100"
                      >
                        {playbackStatus === 'playing' ? (
                          <>
                            <Pause className="w-3.5 h-3.5" />
                            <span>{t.pauseVoiceLabel}</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>{t.resumeVoiceLabel}</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={onStopPlayback}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        <span>{t.stopVoiceLabel}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <span className="text-sm text-slate-600 truncate">
                    {hasMessages ? t.voiceModeContinueSpeaking : t.voiceModeTapToSpeak}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onTapToSpeak}
                disabled={isBusyWaitingOrSpeaking}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <Mic className="w-4 h-4" />
                <span>
                  {hasMessages ? t.voiceModeContinueSpeaking : t.voiceModeTapToSpeak}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
