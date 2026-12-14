/**
 * Pure DSP helpers on Float32Array (no Web Audio), unit-tested in node.
 * Thin AudioBuffer wrappers live in `buffers.ts`.
 */

/** Minimal shape of an AudioBuffer that the pure helpers need (lets tests pass fakes). */
export interface AudioBufferLike {
  readonly numberOfChannels: number;
  readonly sampleRate: number;
  readonly length: number;
  getChannelData(channel: number): Float32Array;
}

/** New array with the samples in reverse order. `reverseSamples(reverseSamples(x))` equals `x`. */
export function reverseSamples(samples: Float32Array): Float32Array {
  const n = samples.length;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = samples[n - 1 - i];
  return out;
}

/** Average the channels into one. A single channel is copied. */
export function mixToMono(channels: readonly Float32Array[]): Float32Array {
  if (channels.length === 0) return new Float32Array(0);
  const n = Math.min(...channels.map((c) => c.length));
  const out = new Float32Array(n);
  for (const ch of channels) {
    for (let i = 0; i < n; i++) out[i] += ch[i];
  }
  if (channels.length > 1) {
    const k = 1 / channels.length;
    for (let i = 0; i < n; i++) out[i] *= k;
  }
  return out;
}

/** Mono samples from an AudioBuffer(-like), mixing down if needed. */
export function samplesFromBuffer(buffer: AudioBufferLike): Float32Array {
  const chans: Float32Array[] = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) chans.push(buffer.getChannelData(c));
  return mixToMono(chans);
}

export function peak(samples: Float32Array): number {
  let p = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > p) p = a;
  }
  return p;
}

export function rms(samples: Float32Array, start = 0, end = samples.length): number {
  const n = end - start;
  if (n <= 0) return 0;
  let sum = 0;
  for (let i = start; i < end; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / n);
}

/** RMS of consecutive windows of `windowSize` samples (last window may be shorter). */
export function windowedRms(samples: Float32Array, windowSize: number): Float32Array {
  const size = Math.max(1, Math.floor(windowSize));
  const count = Math.ceil(samples.length / size);
  const out = new Float32Array(count);
  for (let w = 0; w < count; w++) {
    out[w] = rms(samples, w * size, Math.min(samples.length, (w + 1) * size));
  }
  return out;
}

export interface SilenceOptions {
  /** Window length in seconds (default 0.02). */
  windowSec?: number;
  /** Window RMS below this everywhere = silent (default 0.012). */
  threshold?: number;
}

/** True when no window rises above the threshold (nothing worth playing). */
export function isSilent(samples: Float32Array, sampleRate: number, opts: SilenceOptions = {}): boolean {
  const { windowSec = 0.02, threshold = 0.012 } = opts;
  if (samples.length === 0) return true;
  const w = windowedRms(samples, sampleRate * windowSec);
  for (let i = 0; i < w.length; i++) if (w[i] >= threshold) return false;
  return true;
}

export interface TrimOptions {
  /** Window length in seconds (default 0.01). */
  windowSec?: number;
  /** Absolute floor for the threshold (default 0.008). */
  minThreshold?: number;
  /** Threshold relative to the loudest window (default 0.08). */
  relativeThreshold?: number;
  /** Padding kept on each side, seconds (default 0.08). */
  paddingSec?: number;
}

/**
 * Remove leading/trailing quiet using an RMS window threshold
 * (max(minThreshold, relativeThreshold × loudest window)), keeping padding each side.
 * Returns a copy of the original if everything would be trimmed.
 */
export function trimSilence(samples: Float32Array, sampleRate: number, opts: TrimOptions = {}): Float32Array {
  const { windowSec = 0.01, minThreshold = 0.008, relativeThreshold = 0.08, paddingSec = 0.08 } = opts;
  const size = Math.max(1, Math.floor(sampleRate * windowSec));
  const w = windowedRms(samples, size);
  if (w.length === 0) return samples.slice();
  const threshold = Math.max(minThreshold, relativeThreshold * peak(w));
  let first = -1;
  let last = -1;
  for (let i = 0; i < w.length; i++) {
    if (w[i] >= threshold) {
      if (first < 0) first = i;
      last = i;
    }
  }
  if (first < 0) return samples.slice();
  const pad = Math.floor(sampleRate * paddingSec);
  const start = Math.max(0, first * size - pad);
  const end = Math.min(samples.length, (last + 1) * size + pad);
  return samples.slice(start, end);
}

export interface NormalizeOptions {
  /** Target peak (default 0.9). */
  target?: number;
  /** Below this peak the input is treated as silence and only copied (default 0.01). */
  minPeak?: number;
  /** Maximum gain applied (default 30). */
  maxGain?: number;
}

/** Scale so the loudest sample hits `target`. Near-silent input is returned unchanged (copied). */
export function peakNormalize(samples: Float32Array, opts: NormalizeOptions = {}): Float32Array {
  const { target = 0.9, minPeak = 0.01, maxGain = 30 } = opts;
  const p = peak(samples);
  const out = samples.slice();
  if (p < minPeak) return out;
  const gain = Math.min(maxGain, target / p);
  for (let i = 0; i < out.length; i++) out[i] *= gain;
  return out;
}

/**
 * Join parts with `gapSamples` of silence between consecutive parts.
 * If `filler` is given (e.g. a blip) it is centred inside each gap (truncated to fit).
 * Length = sum(parts) + gapSamples × (parts − 1).
 */
export function concatWithGaps(
  parts: readonly Float32Array[],
  gapSamples: number,
  filler?: Float32Array,
): Float32Array {
  const gap = Math.max(0, Math.floor(gapSamples));
  if (parts.length === 0) return new Float32Array(0);
  const total = parts.reduce((s, p) => s + p.length, 0) + gap * (parts.length - 1);
  const out = new Float32Array(total);
  const fill = filler ? filler.subarray(0, Math.min(filler.length, gap)) : null;
  let pos = 0;
  parts.forEach((p, i) => {
    out.set(p, pos);
    pos += p.length;
    if (i < parts.length - 1) {
      if (fill && fill.length > 0) out.set(fill, pos + Math.floor((gap - fill.length) / 2));
      pos += gap;
    }
  });
  return out;
}

/** A short soft sine blip with a smooth (Hann) envelope. */
export function makeBlip(sampleRate: number, durationSec = 0.08, freq = 880, amplitude = 0.2): Float32Array {
  const n = Math.max(1, Math.floor(sampleRate * durationSec));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const env = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / Math.max(1, n - 1));
    out[i] = amplitude * env * Math.sin((2 * Math.PI * freq * i) / sampleRate);
  }
  return out;
}

/** Linear-interpolation resample (only used if clips somehow differ in rate). */
export function resampleLinear(samples: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate || samples.length === 0) return samples.slice();
  const outLen = Math.max(1, Math.round((samples.length * toRate) / fromRate));
  const out = new Float32Array(outLen);
  const ratio = fromRate / toRate;
  for (let i = 0; i < outLen; i++) {
    const x = i * ratio;
    const i0 = Math.floor(x);
    const i1 = Math.min(samples.length - 1, i0 + 1);
    const t = x - i0;
    out[i] = (samples[Math.min(i0, samples.length - 1)] ?? 0) * (1 - t) + samples[i1] * t;
  }
  return out;
}

/** Encode mono samples as a 16-bit PCM WAV file (44-byte RIFF header). */
export function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const bytesPerSample = 2;
  const dataSize = samples.length * bytesPerSample;
  const buf = new ArrayBuffer(44 + dataSize);
  const v = new DataView(buf);
  const str = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };
  const rate = Math.round(sampleRate);
  str(0, 'RIFF');
  v.setUint32(4, 36 + dataSize, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true); // fmt chunk size
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * bytesPerSample, true); // byte rate
  v.setUint16(32, bytesPerSample, true); // block align
  v.setUint16(34, 16, true); // bits per sample
  str(36, 'data');
  v.setUint32(40, dataSize, true);
  let off = 44;
  for (let i = 0; i < samples.length; i++, off += 2) {
    const s = Math.max(-1, Math.min(1, samples[i] || 0));
    v.setInt16(off, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true);
  }
  return buf;
}

/** Map an RMS reading to a 0–1 meter level (roughly: speech fills most of the range). */
export function levelFromRms(value: number): number {
  if (!(value > 0)) return 0;
  // ~-50 dBFS → 0, ~-10 dBFS → 1
  const db = 20 * Math.log10(value);
  return Math.max(0, Math.min(1, (db + 50) / 40));
}

/** Max |sample| per bucket, for static waveform bars. Values 0–1. */
export function computePeaks(samples: Float32Array, bars: number): Float32Array {
  const count = Math.max(1, Math.floor(bars));
  const out = new Float32Array(count);
  if (samples.length === 0) return out;
  const size = samples.length / count;
  for (let b = 0; b < count; b++) {
    const start = Math.floor(b * size);
    const end = Math.max(start + 1, Math.floor((b + 1) * size));
    let p = 0;
    for (let i = start; i < end && i < samples.length; i++) {
      const a = Math.abs(samples[i]);
      if (a > p) p = a;
    }
    out[b] = Math.min(1, p);
  }
  return out;
}

export type ProcessFailReason = 'too-short' | 'silent';

export type ProcessResult =
  | { ok: true; samples: Float32Array; reversed: Float32Array; durationSec: number }
  | { ok: false; reason: ProcessFailReason };

export interface ProcessOptions {
  /** Minimum raw length in seconds (default 0.4, P9). */
  minSeconds?: number;
  /** Minimum length after trimming, padding included, in seconds (default 0.25). */
  minTrimmedSeconds?: number;
}

/**
 * The full post-capture pipeline on decoded channels:
 * mono → too-short check → silence check → trim → normalise → precompute reversed (T3).
 */
export function processRecording(
  channels: readonly Float32Array[],
  sampleRate: number,
  opts: ProcessOptions = {},
): ProcessResult {
  const { minSeconds = 0.4, minTrimmedSeconds = 0.25 } = opts;
  const mono = mixToMono(channels);
  if (mono.length < minSeconds * sampleRate) return { ok: false, reason: 'too-short' };
  if (isSilent(mono, sampleRate)) return { ok: false, reason: 'silent' };
  const trimmed = trimSilence(mono, sampleRate);
  if (trimmed.length < minTrimmedSeconds * sampleRate) return { ok: false, reason: 'too-short' };
  const samples = peakNormalize(trimmed);
  return { ok: true, samples, reversed: reverseSamples(samples), durationSec: samples.length / sampleRate };
}
