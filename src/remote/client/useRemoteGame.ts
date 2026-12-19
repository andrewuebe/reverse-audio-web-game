'use client';

/**
 * React bindings for remote play. `useRemoteGame` drives one open game; the smaller hooks read
 * what this device remembers. All of them render the same thing on the server and on the first
 * client render (loading, and an empty device), so there is no hydration mismatch.
 */
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { Seat } from '../types';
import type { ClipResult } from './clipCache';
import { listGames, seatStore, type DeviceState, type GameListEntry, type StoredGame } from './seatStore';
import {
  LOADING_STATE,
  createRemoteGameSession,
  type EndResult,
  type RemoteGameState,
  type SendInput,
  type SendOriginalInput,
  type SendResult,
} from './session';

export interface UseRemoteGame extends RemoteGameState {
  /** Fetch the view now (the hook already does so on mount, focus, visibility, reconnect and a timer). */
  refresh(): Promise<void>;
  /** Upload this browser's copy of the sound in play (`view.toCopy`). Final. Claims seat 2 if open. */
  sendAttempt(input: SendInput): Promise<SendResult>;
  /** Upload the next sound while `view.phase === 'open'`. */
  sendOriginal(input: SendOriginalInput): Promise<SendResult>;
  /** "That's me, on a new browser" / "Sent this yourself?": move `seat` to this browser. */
  moveSeat(seat: Seat): Promise<SendResult>;
  /** End game and delete. On success `status` becomes `gone`. */
  endGame(): Promise<EndResult>;
  /** A clip of this game (`RoundView.original` / `.attempt`), decoded for playback and cached. */
  loadClip(clipId: string): Promise<ClipResult>;
}

const getLoadingState = () => LOADING_STATE;

/**
 * Open a game by id (the `<id>` of `/r/<id>`). Loads the view, keeps it fresh while mounted and
 * returns the actions. The actions never throw: each resolves to `{ ok: true, … }` or
 * `{ ok: false, error }`, and has already updated `view` (also from a conflict) when it resolves.
 */
export function useRemoteGame(gameId: string): UseRemoteGame {
  const session = useMemo(() => createRemoteGameSession(gameId), [gameId]);

  useEffect(() => {
    session.start();
    return () => session.stop();
  }, [session]);

  const state = useSyncExternalStore(session.subscribe, session.getState, getLoadingState);

  return useMemo(
    () => ({
      ...state,
      refresh: session.refresh,
      sendAttempt: session.sendAttempt,
      sendOriginal: session.sendOriginal,
      moveSeat: session.moveSeat,
      endGame: session.endGame,
      loadClip: session.loadClip,
    }),
    [state, session],
  );
}

/** Everything this device remembers about remote play: name, notice flag and games. */
export function useRemoteDevice(): DeviceState {
  return useSyncExternalStore(seatStore.subscribe, seatStore.getSnapshot, seatStore.getServerSnapshot);
}

/** Home's "Your games": most recent first, empty on the server and before hydration. */
export function useYourGames(): GameListEntry[] {
  const device = useRemoteDevice();
  return useMemo(() => listGames(device), [device]);
}

/** This device's saved entry for one game (seat, names, guesses), if any. */
export function useStoredGame(gameId: string): StoredGame | undefined {
  return useRemoteDevice().games[gameId];
}
