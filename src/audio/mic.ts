/**
 * Microphone permission, acquisition and the `?fakemic=1` synthetic stream (T5, T6).
 * SSR-safe: every browser API is touched inside functions only.
 */
import { getAudioContext, resumeAudio } from './context';

export type MicPermission = 'granted' | 'prompt' | 'denied' | 'unsupported';
export type MicErrorReason = 'denied' | 'unsupported' | 'no-device' | 'error';
export type MicResult = { ok: true } | { ok: false; reason: MicErrorReason };

export interface MicStream {
  stream: MediaStream;
  /** True for the `?fakemic=1` synthetic stream. */
  fake: boolean;
  /** Stop all tracks (and the synthetic graph). Idempotent. */
  release(): void;
}

export type AcquireResult = { ok: true; mic: MicStream } | { ok: false; reason: MicErrorReason };

export const MIC_CONSTRAINTS: MediaStreamConstraints = {
  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  video: false,
};

/** Pure: does a `location.search` string enable the fake mic? */
export function isFakeMicSearch(search: string): boolean {
  return new URLSearchParams(search).get('fakemic') === '1';
}

/** True when the page URL has `?fakemic=1`. */
export function isFakeMic(): boolean {
  if (typeof window === 'undefined') return false;
  return isFakeMicSearch(window.location.search);
}

/** Pure: map a getUserMedia error to a reason. */
export function mapMicError(err: unknown): MicErrorReason {
  const name = typeof err === 'object' && err !== null && 'name' in err ? String((err as { name: unknown }).name) : '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'denied';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
    case 'ConstraintNotSatisfiedError':
      return 'no-device';
    case 'NotSupportedError':
      return 'unsupported';
    default:
      return 'error';
  }
}

function hasGetUserMedia(): boolean {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  if (window.isSecureContext === false) return false;
  return typeof navigator.mediaDevices?.getUserMedia === 'function';
}

/** Current permission without prompting. `unsupported` = no mediaDevices (e.g. insecure origin). */
export async function getMicPermission(): Promise<MicPermission> {
  if (isFakeMic()) return 'granted';
  if (!hasGetUserMedia()) return 'unsupported';
  try {
    const status = await navigator.permissions?.query({ name: 'microphone' as PermissionName });
    if (status) {
      if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') return status.state;
    }
  } catch {
    // Permissions API missing or 'microphone' not queryable (older Safari/Firefox)
  }
  return 'prompt';
}

/** Acquire a mic stream (or the synthetic one with `?fakemic=1`). Caller must `release()` it. */
export async function acquireMicStream(): Promise<AcquireResult> {
  if (isFakeMic()) {
    try {
      return { ok: true, mic: createFakeMicStream() };
    } catch {
      return { ok: false, reason: 'unsupported' };
    }
  }
  if (!hasGetUserMedia()) return { ok: false, reason: 'unsupported' };
  try {
    const stream = await navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS);
    let released = false;
    return {
      ok: true,
      mic: {
        stream,
        fake: false,
        release() {
          if (released) return;
          released = true;
          stream.getTracks().forEach((t) => t.stop());
        },
      },
    };
  } catch (err) {
    return { ok: false, reason: mapMicError(err) };
  }
}

/** Trigger the system permission prompt, then release the stream straight away. */
export async function requestMic(): Promise<MicResult> {
  const r = await acquireMicStream();
  if (!r.ok) return r;
  r.mic.release();
  return { ok: true };
}

/**
 * Synthetic "voice": a triangle oscillator with a pitch sweep and syllable-like
 * amplitude wobble, routed to a MediaStreamAudioDestinationNode (T6).
 */
export function createFakeMicStream(): MicStream {
  const ctx = getAudioContext();
  void resumeAudio();
  const now = ctx.currentTime;

  const voice = ctx.createOscillator();
  voice.type = 'triangle';
  voice.frequency.value = 260;

  // Pitch sweep: slow LFO on frequency.
  const pitchLfo = ctx.createOscillator();
  pitchLfo.frequency.value = 0.9;
  const pitchDepth = ctx.createGain();
  pitchDepth.gain.value = 90;
  pitchLfo.connect(pitchDepth).connect(voice.frequency);

  // Amplitude wobble (~4 "syllables"/s) around a speech-ish level.
  const amp = ctx.createGain();
  amp.gain.value = 0.15;
  const ampLfo = ctx.createOscillator();
  ampLfo.frequency.value = 4;
  const ampDepth = ctx.createGain();
  ampDepth.gain.value = 0.13;
  ampLfo.connect(ampDepth).connect(amp.gain);

  const dest = ctx.createMediaStreamDestination();
  voice.connect(amp).connect(dest);
  const oscs = [voice, pitchLfo, ampLfo];
  oscs.forEach((o) => o.start(now));

  let released = false;
  return {
    stream: dest.stream,
    fake: true,
    release() {
      if (released) return;
      released = true;
      oscs.forEach((o) => {
        try {
          o.stop();
        } catch {
          // already stopped
        }
        o.disconnect();
      });
      amp.disconnect();
      pitchDepth.disconnect();
      ampDepth.disconnect();
      dest.stream.getTracks().forEach((t) => t.stop());
    },
  };
}
