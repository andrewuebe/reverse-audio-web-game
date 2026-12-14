import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Minimal fake Web Audio, enough for playBuffer. */
class FakeNode {
  connect<T>(n: T): T {
    return n;
  }
  disconnect() {}
}
class FakeSource extends FakeNode {
  buffer: unknown = null;
  onended: (() => void) | null = null;
  start() {
    if (FakeCtx.failStart) throw new Error('start failed');
  }
  stop() {}
}
class FakeCtx {
  static initialState: string = 'running';
  static resumeWorks = true;
  static failStart = false;
  state: string = FakeCtx.initialState;
  currentTime = 0;
  sampleRate = 48000;
  destination = new FakeNode();
  createBufferSource() {
    return new FakeSource();
  }
  createGain() {
    return Object.assign(new FakeNode(), { gain: { value: 1 } });
  }
  async resume() {
    if (FakeCtx.resumeWorks) this.state = 'running';
  }
}

const buffer = { duration: 1 } as AudioBuffer;

async function loadPlayer() {
  vi.resetModules();
  return import('./player');
}

beforeEach(() => {
  FakeCtx.initialState = 'running';
  FakeCtx.resumeWorks = true;
  FakeCtx.failStart = false;
  vi.stubGlobal('window', { AudioContext: FakeCtx });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('playBuffer().started', () => {
  it('resolves true when the context is running', async () => {
    const { playBuffer } = await loadPlayer();
    const h = playBuffer(buffer);
    expect(h).not.toBeNull();
    await expect(h!.started).resolves.toBe(true);
  });

  it('resolves true after a suspended context resumes', async () => {
    FakeCtx.initialState = 'suspended';
    const { playBuffer } = await loadPlayer();
    await expect(playBuffer(buffer)!.started).resolves.toBe(true);
  });

  it('resolves false when the context cannot resume', async () => {
    FakeCtx.initialState = 'suspended';
    FakeCtx.resumeWorks = false;
    const { playBuffer } = await loadPlayer();
    await expect(playBuffer(buffer)!.started).resolves.toBe(false);
  });

  it('resolves false when stopped synchronously (e.g. StrictMode remount)', async () => {
    const { playBuffer } = await loadPlayer();
    const h = playBuffer(buffer)!;
    h.stop();
    await expect(h.started).resolves.toBe(false);
  });

  it('resolves false for a clip replaced by another', async () => {
    const { playBuffer } = await loadPlayer();
    const first = playBuffer(buffer)!;
    const second = playBuffer(buffer)!;
    await expect(first.started).resolves.toBe(false);
    await expect(second.started).resolves.toBe(true);
  });

  it('returns null when the source fails to start', async () => {
    FakeCtx.failStart = true;
    const { playBuffer } = await loadPlayer();
    expect(playBuffer(buffer)).toBeNull();
  });
});
