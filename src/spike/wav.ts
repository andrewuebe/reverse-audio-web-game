/**
 * R0 SPIKE (throwaway, docs/remote-play/PRD.md). Pure WAV helpers shared by the spike page
 * and its two route handlers. Delete with the rest of `src/spike/` once the spike is read.
 */
import { encodeWav } from '@/audio/processing';

export const SPIKE_RATE = 24000;
export const SPIKE_MAX_BYTES = 512 * 1024;

export interface DecodedWav {
  samples: Float32Array;
  sampleRate: number;
}

function tag(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
}

/** Parse a 16-bit mono PCM WAV. Returns null for anything else. */
export function decodeWav(data: ArrayBuffer): DecodedWav | null {
  if (data.byteLength < 44) return null;
  const view = new DataView(data);
  if (tag(view, 0) !== 'RIFF' || tag(view, 8) !== 'WAVE') return null;
  let offset = 12;
  let sampleRate = 0;
  let formatOk = false;
  while (offset + 8 <= data.byteLength) {
    const id = tag(view, offset);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === 'fmt ') {
      if (body + 16 > data.byteLength) return null;
      const pcm = view.getUint16(body, true) === 1;
      const mono = view.getUint16(body + 2, true) === 1;
      const bits16 = view.getUint16(body + 14, true) === 16;
      sampleRate = view.getUint32(body + 4, true);
      formatOk = pcm && mono && bits16;
    } else if (id === 'data') {
      if (!formatOk || sampleRate <= 0) return null;
      const end = Math.min(data.byteLength, body + size);
      const count = Math.floor((end - body) / 2);
      const samples = new Float32Array(count);
      for (let i = 0; i < count; i++) samples[i] = view.getInt16(body + i * 2, true) / 0x8000;
      return { samples, sampleRate };
    }
    offset = body + size + (size % 2);
  }
  return null;
}

/** A 1.2 s rising chirp: played reversed it clearly falls, so a listener can tell it was flipped. */
export function makeSampleWav(): ArrayBuffer {
  const seconds = 1.2;
  const total = Math.round(SPIKE_RATE * seconds);
  const samples = new Float32Array(total);
  let phase = 0;
  for (let i = 0; i < total; i++) {
    const t = i / total;
    const freq = 300 + 900 * t;
    phase += (2 * Math.PI * freq) / SPIKE_RATE;
    const fade = Math.min(1, i / 600, (total - i) / 600);
    samples[i] = Math.sin(phase) * 0.5 * fade;
  }
  return encodeWav(samples, SPIKE_RATE);
}
