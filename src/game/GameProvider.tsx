'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type Dispatch,
  type ReactNode,
} from 'react';
import { track } from '@/lib/track';
import { clearClips } from './clipStore';
import { gameReducer, initialState } from './reducer';
import { getWinners } from './scoring';
import { getSelectedFormat } from './selectors';
import {
  formatOf,
  loadLastChainSettings,
  loadLastFormat,
  loadLastSettings,
  saveLastChainSettings,
  saveLastFormat,
  saveLastSettings,
} from './settings';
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
 * - hydrates `lastSettings`, `lastChainSettings` and `selectedFormat` from localStorage after
 *   mount and persists each whenever it changes (P12, T12; never writes null);
 * - drops clips of previous games whenever `gameId` changes;
 * - analytics: `game_started`, `turn_completed`, `game_completed` (P13); Chain adds
 *   `format_selected`, `chain_link_completed` and `game_completed` on `chainReveal`.
 */
export function GameProvider({ children, initial = initialState }: GameProviderProps) {
  const [state, engineDispatch] = useReducer(gameReducer, initial);
  const prev = useRef<GameState>(state);
  // Set by dispatch on SELECT_FORMAT so hydration / START_GAME never emit format_selected.
  const formatPicked = useRef(false);

  useEffect(() => {
    engineDispatch({ type: 'HYDRATE_LAST_SETTINGS', settings: loadLastSettings() });
    engineDispatch({ type: 'HYDRATE_CHAIN', settings: loadLastChainSettings(), format: loadLastFormat() });
  }, []);

  useEffect(() => {
    // Never write null: before hydration that would wipe the stored value.
    if (state.lastSettings) saveLastSettings(state.lastSettings);
  }, [state.lastSettings]);

  useEffect(() => {
    if (state.lastChainSettings) saveLastChainSettings(state.lastChainSettings);
  }, [state.lastChainSettings]);

  useEffect(() => {
    if (state.selectedFormat) saveLastFormat(state.selectedFormat);
  }, [state.selectedFormat]);

  useEffect(() => {
    clearClips(state.gameId);
  }, [state.gameId]);

  useEffect(() => {
    const before = prev.current;
    prev.current = state;
    const picked = formatPicked.current;
    formatPicked.current = false;
    if (before === state) return;
    const { settings, gameId } = state;
    const chain = settings !== null && formatOf(settings) === 'chain';

    if (picked && getSelectedFormat(state) !== getSelectedFormat(before)) {
      track('format_selected', { format: getSelectedFormat(state) });
    }

    if (gameId !== before.gameId && settings) {
      track('game_started', {
        gameId,
        mode: settings.mode,
        players: settings.players.length,
        rounds: settings.rounds,
        turns: state.turns.length,
        micReady: state.micReady,
        replay: before.phase === 'recap' || before.phase === 'chainReveal',
        format: formatOf(settings),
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
    if (chain && before.phase === 'imitate' && gameId === before.gameId && (state.phase === 'passToImitator' || state.phase === 'chainReveal')) {
      track('chain_link_completed', {
        gameId,
        link: before.currentTurn + 2,
        listensUsed: before.turns[before.currentTurn]?.listensUsed,
      });
    }
    if (chain && state.phase === 'chainReveal' && before.phase !== 'chainReveal') {
      track('game_completed', { gameId, format: 'chain', links: settings.players.length });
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

  // GameAction is a subset of the engine's action type, so passing it through is safe.
  const dispatch = useCallback<Dispatch<GameAction>>((action) => {
    if (action.type === 'SELECT_FORMAT') formatPicked.current = true;
    engineDispatch(action);
  }, []);
  const value = useMemo<GameContextValue>(() => ({ state, dispatch }), [state, dispatch]);

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

/** `{ state, dispatch }` of the surrounding `<GameProvider>`. Throws outside one. */
export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame() must be used inside <GameProvider>');
  return ctx;
}
