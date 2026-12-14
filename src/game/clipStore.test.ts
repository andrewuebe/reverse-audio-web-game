import { beforeEach, describe, expect, it } from 'vitest';
import { clearClips, getClip, getTurnClips, setClip } from './clipStore';
import { getClipByRef } from './clipStore';

const buf = (label: string) => ({ label }) as unknown as AudioBuffer;

describe('clipStore', () => {
  beforeEach(() => clearClips());

  it('stores per game/turn/kind', () => {
    const a = buf('a');
    setClip('game-1', 0, 'original', a);
    expect(getClip('game-1', 0, 'original')).toBe(a);
    expect(getClip('game-1', 0, 'reversed')).toBeUndefined();
    expect(getClip('game-1', 1, 'original')).toBeUndefined();
    expect(getClip('game-2', 0, 'original')).toBeUndefined();
  });

  it('getTurnClips returns what exists', () => {
    const o = buf('o');
    const r = buf('r');
    setClip('game-1', 2, 'original', o);
    setClip('game-1', 2, 'reversed', r);
    expect(getTurnClips('game-1', 2)).toEqual({ original: o, reversed: r });
    expect(getTurnClips('game-1', 3)).toEqual({});
  });

  it('clearClips(except) keeps only that game; clearClips() drops all', () => {
    setClip('game-1', 0, 'original', buf('1'));
    setClip('game-11', 0, 'original', buf('11'));
    setClip('game-2', 0, 'original', buf('2'));
    clearClips('game-1');
    expect(getClip('game-1', 0, 'original')).toBeDefined();
    expect(getClip('game-11', 0, 'original')).toBeUndefined();
    expect(getClip('game-2', 0, 'original')).toBeUndefined();
    clearClips();
    expect(getClip('game-1', 0, 'original')).toBeUndefined();
  });
});

describe('clipStore: getClipByRef', () => {
  beforeEach(() => clearClips());

  it('reads the clip a ClipRef points at', () => {
    const a = buf('imit');
    setClip('game-3', 1, 'imitation', a);
    expect(getClipByRef('game-3', { turnIndex: 1, kind: 'imitation' })).toBe(a);
    expect(getClipByRef('game-3', { turnIndex: 1, kind: 'reversed' })).toBeUndefined();
    expect(getClipByRef('game-4', { turnIndex: 1, kind: 'imitation' })).toBeUndefined();
    expect(getClipByRef('game-3', undefined)).toBeUndefined();
  });
});
