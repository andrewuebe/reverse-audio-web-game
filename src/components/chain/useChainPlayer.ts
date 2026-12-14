'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { playBuffer, playSequence, stopAllPlayback } from '@/audio';

/** How the active clip was started: a single tap, the headline auto-play, or "Play the whole chain". */
export type ChainPlayMode = 'single' | 'auto' | 'all';

export interface ChainClip {
  /** Clip identity (`refKey`): the same clip lights up everywhere it appears (tile and row). */
  key: string;
  buffer: AudioBuffer;
}

export interface ChainActive {
  key: string;
  mode: ChainPlayMode;
}

export interface ChainPlayer {
  active: ChainActive | null;
  /** Play one clip, cancelling anything else (including the rest of a sequence). */
  play(clip: ChainClip): void;
  /** Play clips in order with `gapSec` between them, marking each as it starts. */
  playSequence(clips: readonly ChainClip[], mode: Exclude<ChainPlayMode, 'single'>, gapSec: number): void;
  stop(): void;
}

function cancel(ref: { current: (() => void) | null }) {
  const s = ref.current;
  ref.current = null;
  s?.();
}

/**
 * Screen-wide, one-voice playback for the Chain reveal. Same token pattern as the recap's
 * `useReel`, which can't serve here: its "Play all" tags every clip with one turn index (so the
 * active row is unknowable) and has a fixed 0.35 s gap (the reveal wants 0.6 s / 0.5 s).
 * Stops everything on unmount.
 */
export function useChainPlayer(): ChainPlayer {
  const [active, setActive] = useState<ChainActive | null>(null);
  // Every new action bumps the token; callbacks from older playbacks are ignored.
  const token = useRef(0);
  const stopSeq = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    token.current++;
    cancel(stopSeq);
    stopAllPlayback();
    setActive(null);
  }, []);

  const play = useCallback((clip: ChainClip) => {
    const t = ++token.current;
    cancel(stopSeq);
    setActive({ key: clip.key, mode: 'single' });
    const handle = playBuffer(clip.buffer, {
      onEnded: () => {
        if (token.current === t) setActive(null);
      },
    });
    if (!handle && token.current === t) setActive(null);
  }, []);

  const playSeq = useCallback(
    (clips: readonly ChainClip[], mode: Exclude<ChainPlayMode, 'single'>, gapSec: number) => {
      const t = ++token.current;
      cancel(stopSeq);
      if (clips.length === 0) {
        stopAllPlayback();
        setActive(null);
        return;
      }
      stopSeq.current = playSequence(
        clips.map((c) => c.buffer),
        {
          gapSec,
          onIndex: (i) => {
            if (token.current === t) setActive({ key: clips[i].key, mode });
          },
          onDone: () => {
            if (token.current !== t) return;
            stopSeq.current = null;
            setActive(null);
          },
        },
      );
    },
    [],
  );

  useEffect(
    () => () => {
      token.current++;
      cancel(stopSeq);
      stopAllPlayback();
    },
    [],
  );

  return { active, play, playSequence: playSeq, stop };
}
