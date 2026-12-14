/**
 * Thin AudioBuffer wrappers around the pure helpers in `processing.ts`.
 * They need the shared AudioContext only to allocate buffers (called lazily, never at import).
 */
import { getAudioContext } from './context';
import { reverseSamples, samplesFromBuffer } from './processing';

/** Create a mono AudioBuffer holding `samples`. */
export function bufferFromSamples(samples: Float32Array, sampleRate: number): AudioBuffer {
  const ctx = getAudioContext();
  const buf = ctx.createBuffer(1, Math.max(1, samples.length), sampleRate);
  buf.getChannelData(0).set(samples);
  return buf;
}

/** A reversed mono copy of `buffer` (multi-channel input is mixed down). */
export function reverseBuffer(buffer: AudioBuffer): AudioBuffer {
  return bufferFromSamples(reverseSamples(samplesFromBuffer(buffer)), buffer.sampleRate);
}
