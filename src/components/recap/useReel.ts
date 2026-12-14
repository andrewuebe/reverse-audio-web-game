'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { playBuffer, playSequence, stopAllPlayback } from '@/audio';
import type { ClipKind } from '@/game';

export interface ReelActive {
  turnIndex: number;
  kind: ClipKind;
  /** True while a "Play all" sequence is running for this turn. */
  all: boolean;
}

export interface ReelClip {
  kind: ClipKind;
  buffer: AudioBuffer;
}

export interface Reel {
  active: ReelActive | null;
  /** Play one clip (stops anything else). Tapping the active clip again should call stop(). */
  playClip(turnIndex: number, clip: ReelClip): void;
  /** Play the given clips in order, highlighting each as it starts. */
  playAll(turnIndex: number, clips: readonly ReelClip[]): void;
  stop(): void;
}

function cancelSequence(ref: { current: (() => void) | null }) {
  const s = ref.current;
  ref.current = null;
  s?.();
}

/**
 * Screen-wide playback controller for the highlight reel: exactly one chip or one
 * "Play all" is active at a time. Stops everything on unmount.
 */
export function useReel(): Reel {
  const [active, setActive] = useState<ReelActive | null>(null);
  // Every new action bumps the token; callbacks from older playbacks are ignored.
  const token = useRef(0);
  const stopSeq = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    token.current++;
    cancelSequence(stopSeq);
    stopAllPlayback();
    setActive(null);
  }, []);

  const playClip = useCallback((turnIndex: number, clip: ReelClip) => {
    const t = ++token.current;
    cancelSequence(stopSeq);
    setActive({ turnIndex, kind: clip.kind, all: false });
    const handle = playBuffer(clip.buffer, {
      onEnded: () => {
        if (token.current === t) setActive(null);
      },
    });
    if (!handle && token.current === t) setActive(null);
  }, []);

  const playAll = useCallback((turnIndex: number, clips: readonly ReelClip[]) => {
    const t = ++token.current;
    cancelSequence(stopSeq);
    if (clips.length === 0) {
      stopAllPlayback();
      setActive(null);
      return;
    }
    stopSeq.current = playSequence(
      clips.map((c) => c.buffer),
      {
        onIndex: (i) => {
          if (token.current === t) setActive({ turnIndex, kind: clips[i].kind, all: true });
        },
        onDone: () => {
          if (token.current !== t) return;
          stopSeq.current = null;
          setActive(null);
        },
      },
    );
  }, []);

  useEffect(
    () => () => {
      token.current++;
      cancelSequence(stopSeq);
      stopAllPlayback();
    },
    [],
  );

  return { active, playClip, playAll, stop };
}
