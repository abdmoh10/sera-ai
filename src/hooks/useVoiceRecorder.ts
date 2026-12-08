import { useCallback, useEffect, useRef, useState } from 'react';
import type { TranslationBundle } from '../i18n/translations.ts';

export interface RecordedAudio {
  blob: Blob;
  mimeType: string;
}

const MAX_RECORDING_SECONDS = 120;

function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

export function useVoiceRecorder(t: TranslationBundle) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [recorderError, setRecorderError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerIntervalRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const stopResolverRef = useRef<((result: RecordedAudio | null) => void) | null>(null);
  const cancelledRef = useRef(false);

  const cleanupMediaResources = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setAudioLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      cleanupMediaResources();
    };
  }, [cleanupMediaResources]);

  const startRecording = useCallback(async (): Promise<boolean> => {
    setRecorderError(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setRecorderError(t.micNotSupported);
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      streamRef.current = stream;
      chunksRef.current = [];
      cancelledRef.current = false;

      const selectedMime = pickSupportedAudioMimeType();
      const recorder = selectedMime
        ? new MediaRecorder(stream, { mimeType: selectedMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const wasCancelled = cancelledRef.current;
        const mimeType = recorder.mimeType || selectedMime || 'audio/webm';
        const parts = [...chunksRef.current];
        chunksRef.current = [];
        cleanupMediaResources();

        const resolve = stopResolverRef.current;
        stopResolverRef.current = null;

        if (wasCancelled || parts.length === 0) {
          resolve?.(null);
          return;
        }

        const blob = new Blob(parts, { type: mimeType });
        if (blob.size < 256) {
          resolve?.(null);
          return;
        }
        resolve?.({ blob, mimeType });
      };

      recorder.onerror = () => {
        cleanupMediaResources();
        setRecorderError(t.micNotSupported);
        const resolve = stopResolverRef.current;
        stopResolverRef.current = null;
        resolve?.(null);
      };

      // Live audio level meter via AnalyserNode
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          const ctx = new AudioCtx();
          audioContextRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);

          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          let lastUiUpdate = 0;

          const tick = (now: number) => {
            if (!mediaRecorderRef.current || mediaRecorderRef.current.state !== 'recording') {
              return;
            }
            if (now - lastUiUpdate > 65) {
              analyser.getByteTimeDomainData(dataArray);
              let sumSquares = 0;
              for (let i = 0; i < dataArray.length; i++) {
                const normalized = (dataArray[i] - 128) / 128;
                sumSquares += normalized * normalized;
              }
              const rms = Math.sqrt(sumSquares / dataArray.length);
              setAudioLevel(Math.min(1, rms * 3.5));
              lastUiUpdate = now;
            }
            rafRef.current = window.requestAnimationFrame(tick);
          };

          rafRef.current = window.requestAnimationFrame(tick);
        } catch {
          // AudioContext meter is purely visual enhancement; recording works without it
        }
      }

      setElapsedSeconds(0);
      setIsRecording(true);
      recorder.start(250);

      const startedAt = Date.now();
      timerIntervalRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAt) / 1000);
        setElapsedSeconds(secs);
        if (secs >= MAX_RECORDING_SECONDS && mediaRecorderRef.current?.state === 'recording') {
          mediaRecorderRef.current.stop();
        }
      }, 250);

      return true;
    } catch (err) {
      cleanupMediaResources();
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setRecorderError(t.micPermissionDenied);
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setRecorderError(t.micNotFound);
      } else {
        setRecorderError(t.micNotSupported);
      }
      return false;
    }
  }, [cleanupMediaResources, t.micNotFound, t.micNotSupported, t.micPermissionDenied]);

  const stopRecording = useCallback((): Promise<RecordedAudio | null> => {
    return new Promise((resolve) => {
      const recorder = mediaRecorderRef.current;
      if (!recorder || recorder.state === 'inactive') {
        cleanupMediaResources();
        resolve(null);
        return;
      }
      cancelledRef.current = false;
      stopResolverRef.current = resolve;
      recorder.stop();
    });
  }, [cleanupMediaResources]);

  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      cleanupMediaResources();
    }
  }, [cleanupMediaResources]);

  const clearError = useCallback(() => {
    setRecorderError(null);
  }, []);

  return {
    isRecording,
    elapsedSeconds,
    audioLevel,
    recorderError,
    startRecording,
    stopRecording,
    cancelRecording,
    clearError,
  };
}
