import { useCallback, useEffect, useRef, useState } from 'react';
import { synthesizeSpeechBlobUrl } from '../services/api/speechApi.ts';
import type { Language, VoicePlaybackStatus } from '../types/chat.ts';

// Minimal 44-byte silent WAV (1 sample at 8kHz) to unlock mobile browser autoplay during user gesture
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export function useVoicePlayer() {
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [status, setStatus] = useState<VoicePlaybackStatus>('idle');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [errorMessageId, setErrorMessageId] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<Map<string, string>>(new Map());
  const abortControllerRef = useRef<AbortController | null>(null);
  const onEndedCallbackRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };
    const handleLoadedMetadata = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    };
    const handleEnded = () => {
      setStatus('idle');
      setCurrentTime(0);
      setActiveMessageId(null);
      const cb = onEndedCallbackRef.current;
      onEndedCallbackRef.current = null;
      cb?.();
    };
    const handleError = () => {
      setStatus('idle');
      setCurrentTime(0);
      onEndedCallbackRef.current = null;
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    const cache = cacheRef.current;
    return () => {
      abortControllerRef.current?.abort();
      audio.pause();
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      for (const url of cache.values()) {
        URL.revokeObjectURL(url);
      }
      cache.clear();
    };
  }, []);

  const unlockAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.src || audio.paused) {
      const prevSrc = audio.src;
      audio.src = SILENT_WAV_DATA_URI;
      audio.volume = 0.01;
      void audio
        .play()
        .then(() => {
          audio.pause();
          audio.volume = 1;
          if (prevSrc && prevSrc !== SILENT_WAV_DATA_URI) {
            audio.src = prevSrc;
          }
        })
        .catch(() => {
          audio.volume = 1;
        });
    }
  }, []);

  const stop = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    onEndedCallbackRef.current = null;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setStatus('idle');
    setCurrentTime(0);
    setDuration(0);
    setActiveMessageId(null);
  }, []);

  const pause = useCallback(() => {
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      audio.pause();
      setStatus('paused');
    }
  }, []);

  const resume = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.paused && activeMessageId) {
      void audio
        .play()
        .then(() => setStatus('playing'))
        .catch((err) => {
          setErrorMessageId(activeMessageId);
          setErrorText(err instanceof Error ? err.message : 'Unable to resume audio.');
          setStatus('idle');
        });
    }
  }, [activeMessageId]);

  const playMessage = useCallback(
    async (
      messageId: string,
      text: string,
      uiLanguage: Language,
      onEnded?: () => void
    ) => {
      const audio = audioRef.current;
      if (!audio) return;

      // Toggle if already paused on same message
      if (activeMessageId === messageId && status === 'paused') {
        resume();
        return;
      }

      abortControllerRef.current?.abort();
      audio.pause();
      audio.currentTime = 0;
      setErrorMessageId(null);
      setErrorText(null);
      setActiveMessageId(messageId);
      setCurrentTime(0);
      setDuration(0);
      onEndedCallbackRef.current = onEnded ?? null;

      const cacheKey = `${messageId}:${text.length}:${uiLanguage}`;
      let audioUrl = cacheRef.current.get(cacheKey);

      if (!audioUrl) {
        setStatus('loading');
        const controller = new AbortController();
        abortControllerRef.current = controller;

        try {
          audioUrl = await synthesizeSpeechBlobUrl({
            text,
            uiLanguage,
            signal: controller.signal,
          });
          cacheRef.current.set(cacheKey, audioUrl);
        } catch (err) {
          const isAbort = err instanceof DOMException && err.name === 'AbortError';
          if (!isAbort) {
            setErrorMessageId(messageId);
            setErrorText(
              err instanceof Error ? err.message : 'Unable to synthesize voice response.'
            );
            setStatus('idle');
            setActiveMessageId(null);
            onEndedCallbackRef.current = null;
          }
          return;
        }
      }

      if (abortControllerRef.current?.signal.aborted) {
        return;
      }

      audio.src = audioUrl;
      audio.volume = 1;
      try {
        await audio.play();
        setStatus('playing');
      } catch (err) {
        setErrorMessageId(messageId);
        setErrorText(
          err instanceof Error
            ? err.message
            : 'Browser blocked audio playback. Tap Listen to play.'
        );
        setStatus('idle');
        onEndedCallbackRef.current = null;
      }
    },
    [activeMessageId, resume, status]
  );

  const clearError = useCallback(() => {
    setErrorMessageId(null);
    setErrorText(null);
  }, []);

  return {
    activeMessageId,
    status,
    currentTime,
    duration,
    errorMessageId,
    errorText,
    unlockAudio,
    playMessage,
    pause,
    resume,
    stop,
    clearError,
  };
}
