/**
 * Audio in and out of remote play. Up: an `AudioBuffer` becomes 16-bit mono WAV bytes at 24 kHz
 * (PRD, Audio). Down: WAV bytes become a playable `AudioBuffer` plus its reversed twin, decoded
 * with `decodeWav` so no `decodeAudioData` call (and no user gesture) is needed.
 *
 * Safe to import during SSR; Web Audio is only touched when a function runs.
 */
import { bufferFromSamples, reverseBuffer } from '@/audio/buffers';
import { getAudioContext } from '@/audio/context';
import { encodeWav, resampleLinear, samplesFromBuffer, type AudioBufferLike } from '@/audio/processing';
import { MAX_CLIP_BYTES, MAX_CLIP_SAMPLE_RATE, MIN_CLIP_SAMPLE_RATE, UPLOAD_SAMPLE_RATE } from '../types';
import { decodeWav, validateWav, type WavError } from '../wav';

/** A clip ready to play both ways. The same shape as an accepted `RecordingResult`. */
export interface DecodedClip {
  buffer: AudioBuffer;
  reversed: AudioBuffer;
}

export type EncodeResult =
  | { ok: true; bytes: Uint8Array; sampleRate: number; seconds: number }
  /** The take would be refused by the server (`too-short`, `too-long`, …). Nothing was sent. */
  | { ok: false; error: WavError };

/** Resolves to the resampled samples, or null when this browser cannot do it. */
export type Resampler = (samples: Float32Array, fromRate: number, toRate: number) => Promise<Float32Array | null>;

const WAV_HEADER_BYTES = 44;

type OfflineCtor = new (channels: number, length: number, sampleRate: number) => OfflineAudioContext;

function offlineCtor(): OfflineCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { OfflineAudioContext?: OfflineCtor; webkitOfflineAudioContext?: OfflineCtor };
  return w.OfflineAudioContext ?? w.webkitOfflineAudioContext ?? null;
}

function hasSound(samples: Float32Array): boolean {
  for (let i = 0; i < samples.length; i++) if (samples[i] !== 0) return true;
  return false;
}

/** Band-limited resampling with `OfflineAudioContext`. Null when it is missing or renders silence. */
export const resampleOffline: Resampler = async (samples, fromRate, toRate) => {
  const Ctor = offlineCtor();
  if (!Ctor || samples.length === 0) return null;
  const frames = Math.max(1, Math.ceil((samples.length * toRate) / fromRate));
  const ctx = new Ctor(1, frames, toRate);
  const source = ctx.createBuffer(1, samples.length, fromRate);
  source.getChannelData(0).set(samples);
  const node = ctx.createBufferSource();
  node.buffer = source;
  node.connect(ctx.destination);
  node.start(0);
  const rendered = await new Promise<AudioBuffer>((resolve, reject) => {
    // Older Safari only reports through `oncomplete`; current browsers also return a promise.
    ctx.oncomplete = (event) => resolve(event.renderedBuffer);
    const promise = ctx.startRendering() as Promise<AudioBuffer> | undefined;
    if (promise && typeof promise.then === 'function') promise.then(resolve, reject);
  });
  const out = rendered.getChannelData(0).slice();
  return hasSound(samples) && !hasSound(out) ? null : out;
};

function fitsAtDeviceRate(frames: number, sampleRate: number): boolean {
  return (
    Number.isInteger(sampleRate) &&
    sampleRate >= MIN_CLIP_SAMPLE_RATE &&
    sampleRate <= MAX_CLIP_SAMPLE_RATE &&
    WAV_HEADER_BYTES + frames * 2 <= MAX_CLIP_BYTES
  );
}

/**
 * Encode a take for upload: mono, 24 kHz, 16-bit WAV. If the browser cannot resample, the take is
 * sent at the device's own rate when the server accepts that rate and size (8 to 48 kHz, 512 KB),
 * and otherwise resampled here by linear interpolation. The result is checked with the server's
 * own `validateWav`, so a refusal is known before anything is uploaded.
 */
export async function encodeClip(buffer: AudioBufferLike, resample: Resampler = resampleOffline): Promise<EncodeResult> {
  const mono = samplesFromBuffer(buffer);
  let samples = mono;
  let sampleRate = buffer.sampleRate;

  if (sampleRate !== UPLOAD_SAMPLE_RATE) {
    let resampled: Float32Array | null = null;
    try {
      resampled = await resample(mono, sampleRate, UPLOAD_SAMPLE_RATE);
    } catch {
      resampled = null;
    }
    if (resampled && resampled.length > 0) {
      samples = resampled;
      sampleRate = UPLOAD_SAMPLE_RATE;
    } else if (!fitsAtDeviceRate(mono.length, sampleRate)) {
      samples = resampleLinear(mono, sampleRate, UPLOAD_SAMPLE_RATE);
      sampleRate = UPLOAD_SAMPLE_RATE;
    }
  }

  const bytes = new Uint8Array(encodeWav(samples, sampleRate));
  const check = validateWav(bytes);
  if (!check.ok) return { ok: false, error: check.error };
  return { ok: true, bytes, sampleRate: check.sampleRate, seconds: check.seconds };
}

/**
 * Decode downloaded WAV bytes for playback. Null when the bytes are not a WAV the game accepts,
 * or Web Audio is unavailable. Needs no user gesture; playing the result still does.
 */
export function decodeClip(bytes: ArrayBuffer | Uint8Array): DecodedClip | null {
  const wav = decodeWav(bytes);
  if (!wav) return null;
  let buffer: AudioBuffer;
  try {
    buffer = bufferFromSamples(wav.samples, wav.sampleRate);
  } catch {
    // A browser that refuses a buffer at the clip's rate gets one at its own rate instead.
    try {
      const rate = getAudioContext().sampleRate;
      buffer = bufferFromSamples(resampleLinear(wav.samples, wav.sampleRate, rate), rate);
    } catch {
      return null;
    }
  }
  try {
    return { buffer, reversed: reverseBuffer(buffer) };
  } catch {
    return null;
  }
}

/** A playable clip from a buffer already in memory (the player's own take). */
export function clipFromBuffer(buffer: AudioBuffer, reversed?: AudioBuffer): DecodedClip {
  return { buffer, reversed: reversed ?? reverseBuffer(buffer) };
}
