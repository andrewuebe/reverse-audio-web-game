/**
 * Single-voice playback of pre-decoded AudioBuffers: starting a clip stops the previous one.
 * No decoding at play time, so playback starts immediately (<300 ms).
 */
import { getAudioContext, resumeAudio, setAudioSessionType } from './context';

export type PlaybackEndReason = 'ended' | 'stopped';

export interface PlayOptions {
  /** Fired once when this clip stops: `ended` = played to the end, `stopped` = stop() or replaced. */
  onEnded?: (reason: PlaybackEndReason) => void;
  /** Fired every animation frame with progress 0–1. */
  onProgress?: (progress: number) => void;
  /** Gain 0–1 (default 1). */
  volume?: number;
}

export interface PlaybackHandle {
  /** Unique id of this playback. */
  readonly id: number;
  readonly duration: number;
  /** Stop this clip (no-op if it already ended). */
  stop(): void;
  /** True until the clip ends or is stopped. */
  isPlaying(): boolean;
  /** Resolves with the end reason. */
  readonly finished: Promise<PlaybackEndReason>;
  /**
   * Resolves true once audio is actually running for this clip (context resumed while the
   * clip is still playing), false if it was stopped/replaced first. Always async.
   */
  readonly started: Promise<boolean>;
}

let current: { handle: PlaybackHandle; end: (reason: PlaybackEndReason) => void } | null = null;
let nextId = 1;

/** Play `buffer` now, stopping anything else that is playing. Returns null if Web Audio is unavailable. */
export function playBuffer(buffer: AudioBuffer, opts: PlayOptions = {}): PlaybackHandle | null {
  stopAllPlayback();
  let ctx: AudioContext;
  try {
    ctx = getAudioContext();
  } catch {
    return null;
  }
  setAudioSessionType('playback');

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = opts.volume ?? 1;
  src.connect(gain).connect(ctx.destination);

  const id = nextId++;
  const duration = buffer.duration;
  let playing = true;
  let raf = 0;
  let startTime = ctx.currentTime;
  let resolveFinished!: (r: PlaybackEndReason) => void;
  const finished = new Promise<PlaybackEndReason>((r) => (resolveFinished = r));

  const end = (reason: PlaybackEndReason) => {
    if (!playing) return;
    playing = false;
    if (raf && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(raf);
    src.onended = null;
    try {
      src.stop();
    } catch {
      // already stopped
    }
    src.disconnect();
    gain.disconnect();
    if (current?.handle.id === id) current = null;
    if (reason === 'ended') opts.onProgress?.(1);
    opts.onEnded?.(reason);
    resolveFinished(reason);
  };

  // resumeAudio() is kicked off synchronously here (still inside the tap's call stack).
  const started = (async () => {
    await resumeAudio();
    return playing && (ctx.state as string) === 'running';
  })();

  const handle: PlaybackHandle = {
    id,
    duration,
    stop: () => end('stopped'),
    isPlaying: () => playing,
    finished,
    started,
  };

  src.onended = () => end('ended');
  startTime = ctx.currentTime;
  try {
    src.start(0);
  } catch {
    playing = false;
    src.disconnect();
    gain.disconnect();
    return null;
  }
  current = { handle, end };

  if (opts.onProgress && typeof requestAnimationFrame !== 'undefined') {
    const tick = () => {
      if (!playing) return;
      // If the context was still resuming, currentTime is frozen and progress stays 0.
      const p = duration > 0 ? Math.min(1, Math.max(0, (ctx.currentTime - startTime) / duration)) : 1;
      opts.onProgress?.(p);
      raf = requestAnimationFrame(tick);
    };
    opts.onProgress(0);
    raf = requestAnimationFrame(tick);
  }
  return handle;
}

/** Stop whatever is playing (fires its onEnded with `stopped`). */
export function stopAllPlayback(): void {
  current?.end('stopped');
  current = null;
}

/** Id of the playback currently running, or null. */
export function currentPlaybackId(): number | null {
  return current?.handle.id ?? null;
}

/**
 * Play buffers one after another (e.g. "Play all"). `onIndex` fires as each starts,
 * `onDone(completed)` once at the end (`completed` false if interrupted). Returns a stop function.
 */
export function playSequence(
  buffers: readonly AudioBuffer[],
  opts: { gapSec?: number; onIndex?: (index: number) => void; onDone?: (completed: boolean) => void } = {},
): () => void {
  const { gapSec = 0.35 } = opts;
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let handle: PlaybackHandle | null = null;
  let finished = false;
  const done = (completed: boolean) => {
    if (finished) return;
    finished = true;
    opts.onDone?.(completed);
  };
  const playAt = (i: number) => {
    if (cancelled) return;
    if (i >= buffers.length) return done(true);
    opts.onIndex?.(i);
    handle = playBuffer(buffers[i], {
      onEnded: (reason) => {
        if (reason !== 'ended' || cancelled) return done(false);
        timer = setTimeout(() => {
          // Something else started playing during the gap: give way.
          if (currentPlaybackId() !== null) return done(false);
          playAt(i + 1);
        }, gapSec * 1000);
      },
    });
    if (!handle) done(false);
  };
  playAt(0);
  return () => {
    cancelled = true;
    if (timer) clearTimeout(timer);
    handle?.stop();
    done(false);
  };
}
