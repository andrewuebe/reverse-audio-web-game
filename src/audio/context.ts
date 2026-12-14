/**
 * Lazy shared AudioContext. Nothing here touches browser APIs at import time (SSR-safe).
 */

type AudioContextCtor = typeof AudioContext;

let ctx: AudioContext | null = null;
let visibilityHooked = false;

function getCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/** True when Web Audio exists in this environment. */
export function isAudioSupported(): boolean {
  return getCtor() !== null;
}

/** The shared context if it has been created, else null. Never creates one. */
export function peekAudioContext(): AudioContext | null {
  return ctx;
}

/** Get (creating on first call) the shared AudioContext. Throws if Web Audio is unavailable. */
export function getAudioContext(): AudioContext {
  if (ctx && ctx.state !== 'closed') return ctx;
  const Ctor = getCtor();
  if (!Ctor) throw new Error('Web Audio is not supported in this environment');
  ctx = new Ctor({ latencyHint: 'interactive' });
  hookVisibility();
  return ctx;
}

function needsResume(c: AudioContext): boolean {
  // iOS can report the non-standard 'interrupted' state.
  return (c.state as string) !== 'running' && c.state !== 'closed';
}

/** Resume the shared context if it exists and is not running. Safe to call any time. */
export async function resumeAudio(): Promise<void> {
  const c = ctx;
  if (!c || !needsResume(c)) return;
  try {
    await c.resume();
  } catch {
    // ignore: will retry on the next gesture
  }
}

function hookVisibility(): void {
  if (visibilityHooked || typeof document === 'undefined') return;
  visibilityHooked = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void resumeAudio();
  });
}

/**
 * Call synchronously inside a user gesture (tap handler) before any audio is needed.
 * Creates/resumes the shared context and plays a 1-sample silent buffer (iOS unlock).
 * Never throws; resolves once the resume attempt settles.
 */
export function unlockAudio(): Promise<void> {
  let c: AudioContext;
  try {
    c = getAudioContext();
  } catch {
    return Promise.resolve();
  }
  // Kick resume and the silent buffer in the same tick as the gesture.
  const resumed = needsResume(c) ? c.resume().catch(() => undefined) : Promise.resolve();
  try {
    const buf = c.createBuffer(1, 1, c.sampleRate);
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(c.destination);
    src.start(0);
    src.onended = () => src.disconnect();
  } catch {
    // ignore
  }
  return resumed.then(() => undefined);
}

export type AudioSessionType = 'auto' | 'playback' | 'play-and-record' | 'ambient' | 'transient' | 'transient-solo';

/**
 * iOS Safari 17+: route audio sensibly (T5). `play-and-record` while a mic is open,
 * `playback` otherwise. No-op where `navigator.audioSession` is missing.
 */
export function setAudioSessionType(type: AudioSessionType): void {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  try {
    if (nav.audioSession && nav.audioSession.type !== type) nav.audioSession.type = type;
  } catch {
    // ignore
  }
}
