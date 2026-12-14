'use client';

import { useEffect } from 'react';
import { isMicFailure, stopAllPlayback, useRecorder, type UseRecorder } from '@/audio';
import { useGame } from '@/game';

export interface TurnRecorder {
  rec: UseRecorder;
  /** The last good take, or null. */
  take: { buffer: AudioBuffer; reversed: AudioBuffer; durationSec: number } | null;
  /** Friendly copy for a bad take / non-mic error, or null. */
  problem: string | null;
}

/** Friendly copy for recoverable recording failures (mic failures go to the primer instead). */
export function recordingProblem(reason: UseRecorder['error']): string | null {
  switch (reason) {
    case 'too-short':
      return 'Hold the button while you talk';
    case 'silent':
      return "Couldn't hear you, get closer";
    case 'error':
      return 'Oops, that take got lost. Try again!';
    default:
      return null;
  }
}

/**
 * `useRecorder()` for a turn screen: dispatches `MIC_LOST` when the mic itself
 * fails (denied / unplugged / unsupported) and maps bad takes to friendly copy.
 */
export function useTurnRecorder(): TurnRecorder {
  const { dispatch } = useGame();
  const rec = useRecorder({ maxSeconds: 5 });

  useEffect(() => {
    if (isMicFailure(rec.error)) dispatch({ type: 'MIC_LOST' });
  }, [rec.error, dispatch]);

  const take = rec.result?.ok ? rec.result : null;
  return { rec, take, problem: recordingProblem(rec.error) };
}

/** Stop whatever is playing when the screen unmounts. */
export function useStopPlaybackOnUnmount() {
  useEffect(() => () => stopAllPlayback(), []);
}
