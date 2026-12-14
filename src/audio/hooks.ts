'use client';

/**
 * React wrappers around the recorder and player. Browser APIs are only touched in effects/handlers.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { MicErrorReason } from './mic';
import { playBuffer, type PlaybackEndReason, type PlaybackHandle } from './player';
import {
  createRecorder,
  type MicMode,
  type Recorder,
  type RecordingFailReason,
  type RecordingResult,
} from './recorder';

export type RecorderStatus = 'idle' | 'preparing' | 'ready' | 'recording' | 'processing' | 'error';
export type RecorderErrorReason = MicErrorReason | RecordingFailReason;

/** True for reasons that mean the mic itself is unavailable (screens dispatch MIC_LOST). */
export function isMicFailure(reason: RecorderErrorReason | null | undefined): boolean {
  return reason === 'denied' || reason === 'unsupported' || reason === 'no-device' || reason === 'mic-lost';
}

export interface UseRecorderOptions {
  /** Auto-stop limit in seconds (default 5). */
  maxSeconds?: number;
  /** Minimum take length in seconds (default 0.4). */
  minSeconds?: number;
  /** Default: `on-demand` on iOS, `warm` elsewhere (see recorder.ts). */
  micMode?: MicMode;
  /** Acquire the mic on mount in `warm` mode (default true). */
  autoPrepare?: boolean;
  /** Called with every finished take (manual stop or auto-stop). */
  onResult?: (result: RecordingResult) => void;
}

export interface UseRecorder {
  status: RecorderStatus;
  /** Live input level 0–1 while recording (0 otherwise). */
  level: number;
  /** Seconds recorded in the current/last take. */
  elapsed: number;
  /** Seconds left before auto-stop. */
  remaining: number;
  maxSeconds: number;
  /** Last finished take (cleared when a new take starts). */
  result: RecordingResult | null;
  /** Last failure: mic problem (status 'error') or a bad take ('too-short' | 'silent' | ...). */
  error: RecorderErrorReason | null;
  /** Acquire the mic now. Resolves true when ready. */
  prepare: () => Promise<boolean>;
  /** Begin a take (acquires the mic first if needed). Call from pointerdown. */
  start: () => Promise<void>;
  /** End the take; resolves with the result (null if nothing was recording). */
  stop: () => Promise<RecordingResult | null>;
  /** Clear result and error. */
  reset: () => void;
  /** Release the mic now (the next start re-acquires it). */
  release: () => void;
}

const TICK_MS = 50;
const TOO_SHORT: RecordingResult = { ok: false, reason: 'too-short' };

function statusOf(rec: Recorder): RecorderStatus {
  switch (rec.state) {
    case 'preparing':
    case 'ready':
    case 'recording':
    case 'processing':
      return rec.state;
    default:
      return 'idle';
  }
}

export function useRecorder(options: UseRecorderOptions = {}): UseRecorder {
  const { maxSeconds = 5, minSeconds = 0.4, micMode, autoPrepare = true, onResult } = options;
  const recRef = useRef<Recorder | null>(null);
  const onResultRef = useRef(onResult);
  const [status, setStatus] = useState<RecorderStatus>('idle');
  const [level, setLevel] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<RecordingResult | null>(null);
  const [error, setError] = useState<RecorderErrorReason | null>(null);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  const handleResult = useCallback((rec: Recorder, r: RecordingResult) => {
    if (recRef.current !== rec) return;
    setResult(r);
    setError(r.ok ? null : r.reason);
    setElapsed(rec.getElapsed());
    setLevel(0);
    setStatus(statusOf(rec));
    onResultRef.current?.(r);
  }, []);

  // One recorder per mounted component (mic released on unmount, T5).
  useEffect(() => {
    const rec: Recorder = createRecorder({
      maxSeconds,
      minSeconds,
      micMode,
      onAutoStop: (r) => handleResult(rec, r),
      onMicLost: () => {
        if (recRef.current === rec) setStatus('idle');
      },
    });
    recRef.current = rec;
    if (autoPrepare && rec.micMode === 'warm') {
      void rec.prepare().then((r) => {
        if (recRef.current !== rec) return;
        if (r.ok) setStatus(statusOf(rec));
        else {
          setStatus('error');
          setError(r.reason);
        }
      });
    }
    return () => {
      rec.dispose();
      if (recRef.current === rec) recRef.current = null;
    };
  }, [maxSeconds, minSeconds, micMode, autoPrepare, handleResult]);

  // Poll level + elapsed while recording.
  useEffect(() => {
    if (status !== 'recording') return;
    const rec = recRef.current;
    if (!rec) return;
    const id = setInterval(() => {
      if (rec.state === 'recording') {
        setLevel(rec.getLevel());
        setElapsed(rec.getElapsed());
      } else if (rec.state === 'processing') {
        setLevel(0);
        setStatus('processing');
      }
    }, TICK_MS);
    return () => clearInterval(id);
  }, [status]);

  const prepare = useCallback(async () => {
    const rec = recRef.current;
    if (!rec) return false;
    if (rec.state === 'ready' || rec.state === 'recording' || rec.state === 'processing') return true;
    setStatus('preparing');
    const r = await rec.prepare();
    if (recRef.current !== rec) return false;
    if (!r.ok) {
      setStatus('error');
      setError(r.reason);
      return false;
    }
    setError(null);
    setStatus(statusOf(rec));
    return true;
  }, []);

  const start = useCallback(async () => {
    const rec = recRef.current;
    if (!rec || rec.state === 'recording' || rec.state === 'processing') return;
    setError(null);
    setResult(null);
    setElapsed(0);
    if (rec.state !== 'ready') setStatus('preparing');
    const r = await rec.start();
    if (recRef.current !== rec) return;
    if (!r.ok) {
      setStatus('error');
      setError(r.reason);
      return;
    }
    setStatus(statusOf(rec));
  }, []);

  const stop = useCallback(async (): Promise<RecordingResult | null> => {
    const rec = recRef.current;
    if (!rec) return null;
    if (rec.state === 'recording') {
      setStatus('processing');
      setLevel(0);
      const r = await rec.stop();
      handleResult(rec, r);
      return r;
    }
    if (rec.state === 'preparing') {
      // Let go before the mic was ready: treat as a too-short tap.
      void rec.stop();
      handleResult(rec, TOO_SHORT);
      return TOO_SHORT;
    }
    return null;
  }, [handleResult]);

  const reset = useCallback(() => {
    setResult(null);
    setError(null);
    setElapsed(0);
    const rec = recRef.current;
    if (rec) setStatus(statusOf(rec));
  }, []);

  const release = useCallback(() => {
    const rec = recRef.current;
    if (!rec) return;
    rec.release();
    setLevel(0);
    setStatus(statusOf(rec));
  }, []);

  return {
    status,
    level: status === 'recording' ? level : 0,
    elapsed,
    remaining: Math.max(0, maxSeconds - elapsed),
    maxSeconds,
    result,
    error,
    prepare,
    start,
    stop,
    reset,
    release,
  };
}

export interface PlayClipOptions {
  /** Identifies what is playing (e.g. 'original'); exposed as `playingId`. */
  id?: string;
  onEnded?: (reason: PlaybackEndReason) => void;
}

export interface UsePlayback {
  /** Play a clip (stops anything else playing anywhere). No-op for a missing buffer. */
  play: (buffer: AudioBuffer | null | undefined, opts?: PlayClipOptions) => PlaybackHandle | null;
  /** Stop what this hook started. */
  stop: () => void;
  /** Play, or stop if this id is already playing. */
  toggle: (buffer: AudioBuffer | null | undefined, opts?: PlayClipOptions) => void;
  isPlaying: boolean;
  /** 0–1 progress of the current clip. */
  progress: number;
  /** `id` passed to play(), or null. */
  playingId: string | null;
}

export function usePlayback(): UsePlayback {
  const handleRef = useRef<PlaybackHandle | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const play = useCallback((buffer: AudioBuffer | null | undefined, opts: PlayClipOptions = {}) => {
    if (!buffer) return null;
    const key = opts.id ?? 'clip';
    let handle: PlaybackHandle | null = null;
    handle = playBuffer(buffer, {
      onProgress: (p) => {
        if (handleRef.current === handle) setProgress(p);
      },
      onEnded: (reason) => {
        if (handleRef.current === handle) {
          handleRef.current = null;
          setPlayingId(null);
          setProgress(0);
        }
        opts.onEnded?.(reason);
      },
    });
    handleRef.current = handle;
    if (handle) {
      setPlayingId(key);
      setProgress(0);
    }
    return handle;
  }, []);

  const stop = useCallback(() => {
    handleRef.current?.stop();
  }, []);

  const toggle = useCallback(
    (buffer: AudioBuffer | null | undefined, opts: PlayClipOptions = {}) => {
      const key = opts.id ?? 'clip';
      if (handleRef.current?.isPlaying() && playingId === key) stop();
      else play(buffer, opts);
    },
    [play, stop, playingId],
  );

  useEffect(
    () => () => {
      handleRef.current?.stop();
    },
    [],
  );

  return { play, stop, toggle, isPlaying: playingId !== null, progress, playingId };
}
