/**
 * WAV checks for remote play uploads. The server validates the container and never decodes or
 * transcodes; the client decodes what it downloads. Only 16-bit mono PCM is accepted, which is
 * what `encodeWav` in `@/audio` writes. Pure: runs in node and in the browser.
 */
import {
  MAX_CLIP_BYTES,
  MAX_CLIP_SAMPLE_RATE,
  MAX_CLIP_SECONDS,
  MIN_CLIP_SAMPLE_RATE,
  MIN_CLIP_SECONDS,
} from './types';

export type WavError =
  | 'too-large'
  | 'not-wav'
  | 'unsupported-format'
  | 'bad-sample-rate'
  | 'no-audio'
  | 'truncated'
  | 'too-short'
  | 'too-long';

export interface WavInfo {
  sampleRate: number;
  /** Number of samples. */
  frames: number;
  seconds: number;
  /** Byte offset of the first sample. */
  dataOffset: number;
}

export type WavCheck = ({ ok: true } & WavInfo) | { ok: false; error: WavError };

type Bytes = ArrayBuffer | Uint8Array;

function viewOf(data: Bytes): DataView {
  return data instanceof Uint8Array
    ? new DataView(data.buffer, data.byteOffset, data.byteLength)
    : new DataView(data);
}

function tag(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
}

/**
 * Check an upload: size cap, RIFF/WAVE container, 16-bit mono PCM, a sane sample rate, a data
 * chunk that is really all there, and a duration inside the recorder's limits.
 */
export function validateWav(data: Bytes): WavCheck {
  const view = viewOf(data);
  const length = view.byteLength;
  if (length > MAX_CLIP_BYTES) return { ok: false, error: 'too-large' };
  if (length < 12 || tag(view, 0) !== 'RIFF' || tag(view, 8) !== 'WAVE') return { ok: false, error: 'not-wav' };

  let offset = 12;
  let sampleRate = 0;
  let sawFormat = false;
  while (offset + 8 <= length) {
    const id = tag(view, offset);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;

    if (id === 'fmt ') {
      if (size < 16 || body + 16 > length) return { ok: false, error: 'not-wav' };
      const pcm = view.getUint16(body, true) === 1;
      const mono = view.getUint16(body + 2, true) === 1;
      const bits16 = view.getUint16(body + 14, true) === 16;
      if (!pcm || !mono || !bits16) return { ok: false, error: 'unsupported-format' };
      sampleRate = view.getUint32(body + 4, true);
      if (sampleRate < MIN_CLIP_SAMPLE_RATE || sampleRate > MAX_CLIP_SAMPLE_RATE) {
        return { ok: false, error: 'bad-sample-rate' };
      }
      sawFormat = true;
    } else if (id === 'data') {
      if (!sawFormat) return { ok: false, error: 'not-wav' };
      if (body + size > length) return { ok: false, error: 'truncated' };
      const frames = Math.floor(size / 2);
      const seconds = frames / sampleRate;
      if (seconds < MIN_CLIP_SECONDS) return { ok: false, error: 'too-short' };
      if (seconds > MAX_CLIP_SECONDS) return { ok: false, error: 'too-long' };
      return { ok: true, sampleRate, frames, seconds, dataOffset: body };
    }

    offset = body + size + (size % 2);
  }
  return { ok: false, error: sawFormat ? 'no-audio' : 'not-wav' };
}

export interface DecodedWav {
  samples: Float32Array;
  sampleRate: number;
}

/** Samples of a WAV that passes `validateWav`, as floats in [-1, 1). Null for anything else. */
export function decodeWav(data: Bytes): DecodedWav | null {
  const info = validateWav(data);
  if (!info.ok) return null;
  const view = viewOf(data);
  const samples = new Float32Array(info.frames);
  for (let i = 0; i < info.frames; i++) {
    samples[i] = view.getInt16(info.dataOffset + i * 2, true) / 0x8000;
  }
  return { samples, sampleRate: info.sampleRate };
}
