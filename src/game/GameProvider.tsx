'use client';

import { createContext, useContext, useEffect, useMemo, useReducer, useRef, type Dispatch, type ReactNode } from 'react';
import { track } from '@/lib/track';
import { clearClips } from './clipStore';
import { gameReducer, initialState } from './reducer';
import { getWinners } from './scoring';
import { loadLastSettings, saveLastSettings } from './settings';
import type { GameAction, GameState } from './types';

export interface GameContextValue {
  state: GameState;
  dispatch: Dispatch<GameAction>;
}

const GameContext = createContext<GameContextValue | null>(null);

export interface GameProviderProps {
  children: ReactNode;
  /** Optional starting state (tests / previews). Defaults to `initialState`. */
  initial?: GameState;
}

/**
 * Owns the game reducer. Side effects:
 * - hydrates `lastSettings` from localStorage after mount, persists it whenever it changes (P12);
 * - drops clips of previous games whenever `gameId` changes;
 * - analytics: `game_started`, `turn_completed`, `game_completed` (P13).
 */
export function GameProvider({ children, initial = initialState }: GameProviderProps) {
  const [state, engineDispatch] = useReducer(gameReducer, initial);
  const prev = useRef<GameState>(state);

  useEffect(() => {
    engineDispatch({ type: 'HYDRATE_LAST_SETTINGS', settings: loadLastSettings() });
  }, []);

  useEffect(() => {
    // Never write null: before hydration that would wipe the stored value.
    if (state.lastSettings) saveLastSettings(state.lastSettings);
  }, [state.lastSettings]);

  useEffect(() => {
    clearClips(state.gameId);
  }, [state.gameId]);

  useEffect(() => {
    const before = prev.current;
    prev.current = state;
    if (before === state) return;
    const { settings, gameId } = state;

    if (gameId !== before.gameId && settings) {
      track('game_started', {
        gameId,
        mode: settings.mode,
        players: settings.players.length,
        rounds: settings.rounds,
        turns: state.turns.length,
        micReady: state.micReady,
        replay: before.phase === 'recap',
      });
    }
    if (state.phase === 'turnResult' && before.phase !== 'turnResult') {
      const turn = state.turns[state.currentTurn];
      track('turn_completed', {
        gameId,
        turn: state.currentTurn,
        verdict: turn?.verdict,
        listensUsed: turn?.listensUsed,
        hasPrompt: Boolean(turn?.promptText),
      });
    }
    if (state.phase === 'recap' && before.phase !== 'recap') {
      track('game_completed', {
        gameId,
        turns: state.turns.length,
        mode: settings?.mode,
        winners: getWinners(state).length,
      });
    }
  }, [state]);

  // GameAction is a subset of the engine's action type, so this narrowing is safe.
  const dispatch = engineDispatch as Dispatch<GameAction>;
  const value = useMemo<GameContextValue>(() => ({ state, dispatch }), [state, dispatch]);

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

/** `{ state, dispatch }` of the surrounding `<GameProvider>`. Throws outside one. */
export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame() must be used inside <GameProvider>');
  return ctx;
}
