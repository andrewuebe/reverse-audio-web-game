import type { ClipKind, ClipRef } from './types';

/**
 * In-memory home for decoded recordings (T2, P12). Lives outside React so
 * `AudioBuffer`s never enter reducer state. Memory-only: a refresh drops everything.
 */
const clips = new Map<string, AudioBuffer>();

const CLIP_KINDS: ClipKind[] = ['original', 'reversed', 'imitation', 'imitationReversed'];

const keyOf = (gameId: string, turnIndex: number, kind: ClipKind) => `${gameId}:${turnIndex}:${kind}`;

export function setClip(gameId: string, turnIndex: number, kind: ClipKind, buffer: AudioBuffer): void {
  clips.set(keyOf(gameId, turnIndex, kind), buffer);
}

export function getClip(gameId: string, turnIndex: number, kind: ClipKind): AudioBuffer | undefined {
  return clips.get(keyOf(gameId, turnIndex, kind));
}

/** `getClip` addressed by a selector's ClipRef (e.g. `getListenSource`, `getChainLinks`). */
export function getClipByRef(gameId: string, ref: ClipRef | undefined): AudioBuffer | undefined {
  return ref ? getClip(gameId, ref.turnIndex, ref.kind) : undefined;
}

/** All clips stored for one turn (missing kinds are absent). */
export function getTurnClips(gameId: string, turnIndex: number): Partial<Record<ClipKind, AudioBuffer>> {
  const out: Partial<Record<ClipKind, AudioBuffer>> = {};
  for (const kind of CLIP_KINDS) {
    const buffer = clips.get(keyOf(gameId, turnIndex, kind));
    if (buffer) out[kind] = buffer;
  }
  return out;
}

/** Drop every clip, or every clip not belonging to `exceptGameId`. */
export function clearClips(exceptGameId?: string): void {
  if (exceptGameId === undefined) {
    clips.clear();
    return;
  }
  const keep = `${exceptGameId}:`;
  for (const key of [...clips.keys()]) {
    if (!key.startsWith(keep)) clips.delete(key);
  }
}
