import { afterEach, describe, expect, it, vi } from 'vitest';
import { resampleLinear } from '@/audio/processing';
import { MAX_CLIP_BYTES, UPLOAD_SAMPLE_RATE } from '../types';
import { decodeWav, validateWav } from '../wav';
import { clipFromBuffer, decodeClip, encodeClip, resampleOffline, type Resampler } from './codec';
import { toneBuffer, toneWav } from './testServer';

const noResampler: Resampler = async () => null;

function stereo(seconds: number, sampleRate: number): AudioBuffer {
  const n = Math.round(seconds * sampleRate);
  const left = new Float32Array(n).fill(0.5);
  const right = new Float32Array(n).fill(-0.25);
  return {
    numberOfChannels: 2,
    sampleRate,
    length: n,
    getChannelData: (channel: number) => (channel === 0 ? left : right),
  } as unknown as AudioBuffer;
}

describe('encodeClip', () => {
  it('encodes a 24 kHz take as a WAV the server accepts, without resampling', async () => {
    const resample = vi.fn(noResampler);
    const result = await encodeClip(toneBuffer(1.5), resample);
    expect(resample).not.toHaveBeenCalled();
    expect(result).toMatchObject({ ok: true, sampleRate: 24000, seconds: 1.5 });
    if (result.ok) {
      expect(validateWav(result.bytes)).toMatchObject({ ok: true, sampleRate: 24000, frames: 36000 });
      expect(result.bytes).toEqual(toneWav(1.5));
    }
  });

  it('resamples other rates to 24 kHz and mixes to mono', async () => {
    const resample: Resampler = async (samples, from, to) => resampleLinear(samples, from, to);
    const result = await encodeClip(stereo(2, 48000), resample);
    expect(result).toMatchObject({ ok: true, sampleRate: UPLOAD_SAMPLE_RATE, seconds: 2 });
    if (result.ok) {
      expect(result.bytes.byteLength).toBe(44 + 48000 * 2);
      const decoded = decodeWav(result.bytes);
      expect(decoded?.samples[100]).toBeCloseTo(0.125, 3);
    }
  });

  it('falls back to the device rate when resampling is unavailable (as in node)', async () => {
    for (const resample of [undefined, noResampler, (async () => Promise.reject(new Error('boom'))) as Resampler]) {
      const result = await encodeClip(toneBuffer(1, 44100), resample);
      expect(result).toMatchObject({ ok: true, sampleRate: 44100, seconds: 1 });
    }
  });

  it('resamples by interpolation when the device rate or size is outside the server limits', async () => {
    const high = await encodeClip(toneBuffer(1, 96000), noResampler);
    expect(high).toMatchObject({ ok: true, sampleRate: 24000, seconds: 1 });

    // 5.48 s at 48 kHz is over the 512 KB cap as-is, but fine at 24 kHz.
    const long = await encodeClip(toneBuffer(5.48, 48000), noResampler);
    expect(long).toMatchObject({ ok: true, sampleRate: 24000 });
    if (long.ok) expect(long.bytes.byteLength).toBeLessThanOrEqual(MAX_CLIP_BYTES);
  });

  it('reports a take the server would refuse instead of uploading it', async () => {
    expect(await encodeClip(toneBuffer(0.1))).toEqual({ ok: false, error: 'too-short' });
    expect(await encodeClip(toneBuffer(6))).toEqual({ ok: false, error: 'too-long' });
  });
});

describe('resampleOffline', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is unavailable outside a browser', async () => {
    expect(await resampleOffline(new Float32Array(100), 48000, 24000)).toBeNull();
  });

  function stubOffline(render: (frames: number) => Float32Array, mode: 'promise' | 'callback') {
    class FakeOffline {
      oncomplete: ((event: { renderedBuffer: unknown }) => void) | null = null;
      destination = {};
      constructor(
        readonly channels: number,
        readonly frames: number,
        readonly sampleRate: number,
      ) {}
      createBuffer(_channels: number, length: number) {
        const data = new Float32Array(length);
        return { getChannelData: () => data };
      }
      createBufferSource() {
        return { buffer: null, connect: () => undefined, start: () => undefined };
      }
      startRendering() {
        const rendered = { getChannelData: () => render(this.frames) };
        if (mode === 'promise') return Promise.resolve(rendered);
        setTimeout(() => this.oncomplete?.({ renderedBuffer: rendered }), 0);
        return undefined;
      }
    }
    vi.stubGlobal('window', { OfflineAudioContext: FakeOffline });
  }

  it('renders through OfflineAudioContext, promise or callback style', async () => {
    const input = new Float32Array(48000).fill(0.3);
    for (const mode of ['promise', 'callback'] as const) {
      stubOffline((frames) => new Float32Array(frames).fill(0.3), mode);
      const out = await resampleOffline(input, 48000, 24000);
      expect(out).toHaveLength(24000);
      expect(out?.[10]).toBeCloseTo(0.3);
    }
  });

  it('gives up when the browser renders silence from real sound', async () => {
    stubOffline((frames) => new Float32Array(frames), 'promise');
    expect(await resampleOffline(new Float32Array(48000).fill(0.3), 48000, 24000)).toBeNull();
    const encoded = await encodeClip(toneBuffer(1, 48000));
    expect(encoded).toMatchObject({ ok: true, sampleRate: 48000 });
  });
});

describe('decodeClip', () => {
  // The audio module keeps one shared context; closing the fake makes the next test get a new one.
  const contexts: { state: string }[] = [];
  afterEach(() => {
    for (const context of contexts.splice(0)) context.state = 'closed';
    vi.unstubAllGlobals();
  });

  function stubAudioContext(options: { refuseRate?: number; sampleRate?: number } = {}) {
    class FakeContext {
      state = 'running';
      sampleRate = options.sampleRate ?? 48000;
      constructor() {
        contexts.push(this);
      }
      createBuffer(channels: number, length: number, sampleRate: number) {
        if (sampleRate === options.refuseRate) throw new Error('NotSupportedError');
        const data = new Float32Array(length);
        return { numberOfChannels: channels, length, sampleRate, getChannelData: () => data };
      }
    }
    vi.stubGlobal('window', { AudioContext: FakeContext });
  }

  it('turns WAV bytes into a forward buffer and its reverse, at the clip rate', () => {
    stubAudioContext();
    const bytes = toneWav(0.5);
    const clip = decodeClip(bytes);
    expect(clip).not.toBeNull();
    const forward = clip!.buffer.getChannelData(0);
    const backward = clip!.reversed.getChannelData(0);
    expect(clip!.buffer.sampleRate).toBe(24000);
    expect(forward).toHaveLength(12000);
    expect(forward).toEqual(decodeWav(bytes)!.samples);
    expect(Array.from(backward)).toEqual(Array.from(forward).reverse());
    // Also accepts a plain ArrayBuffer.
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    expect(decodeClip(copy.buffer)?.buffer.length).toBe(12000);
  });

  it('falls back to the context rate when the browser refuses a 24 kHz buffer', () => {
    stubAudioContext({ refuseRate: 24000, sampleRate: 44100 });
    const clip = decodeClip(toneWav(1));
    expect(clip?.buffer.sampleRate).toBe(44100);
    expect(clip?.buffer.length).toBe(44100);
  });

  it('returns null for bytes that are not an accepted WAV, and where Web Audio is missing', () => {
    stubAudioContext();
    expect(decodeClip(new TextEncoder().encode('<html>'))).toBeNull();
    for (const context of contexts.splice(0)) context.state = 'closed';
    vi.unstubAllGlobals();
    expect(decodeClip(toneWav(1))).toBeNull();
  });

  it('wraps an in-memory take, reversing it only when needed', () => {
    stubAudioContext();
    const buffer = toneBuffer(0.3);
    const given = toneBuffer(0.3);
    expect(clipFromBuffer(buffer, given)).toEqual({ buffer, reversed: given });
    const made = clipFromBuffer(buffer);
    expect(made.reversed.getChannelData(0)[0]).toBe(buffer.getChannelData(0)[buffer.length - 1]);
  });
});
