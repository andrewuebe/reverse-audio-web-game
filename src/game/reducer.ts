import { DEFAULT_ROUNDS, MAX_LISTENS } from './constants';
import { defaultQuickPlaySettings, isValidSettings, normalizeSettings } from './settings';
import { buildTurns } from './turnPlan';
import type { GameAction, GameSettings, GameState, Phase, Turn } from './types';

/**
 * Engine-internal action (not part of the public GameAction contract): the provider
 * dispatches it once after mount with the value read from localStorage.
 */
export type HydrateAction = { type: 'HYDRATE_LAST_SETTINGS'; settings: GameSettings | null };
export type EngineAction = GameAction | HydrateAction;

export const initialState: GameState = {
  phase: 'home',
  gameId: 'game-0',
  settings: null,
  turns: [],
  currentTurn: 0,
  micReady: false,
  lastSettings: null,
};

/** Deterministic successor id ("game-0" → "game-1"), keeps the reducer pure. */
export function nextGameId(prev: string): string {
  const n = Number(prev.slice(prev.lastIndexOf('-') + 1));
  return `game-${Number.isFinite(n) ? n + 1 : 1}`;
}

function startGame(state: GameState, settings: GameSettings, firstPhase?: Phase): GameState {
  return {
    ...state,
    gameId: nextGameId(state.gameId),
    settings,
    turns: buildTurns(settings),
    currentTurn: 0,
    phase: firstPhase ?? (state.micReady ? 'record' : 'micPrimer'),
    lastSettings: settings,
  };
}

/** Quick play (P8): reuse last names only if the last game was a 2-player solo game. */
function quickPlaySettings(last: GameSettings | null): GameSettings {
  const defaults = defaultQuickPlaySettings();
  if (last && last.mode === 'solo' && last.players.length === 2) {
    const players = last.players.map(({ id, name }) => ({ id, name }));
    const candidate: GameSettings = { ...defaults, players, rounds: DEFAULT_ROUNDS };
    if (isValidSettings(candidate)) return candidate;
  }
  return defaults;
}

function updateTurn(state: GameState, patch: (turn: Turn) => Turn): GameState {
  const turn = state.turns[state.currentTurn];
  if (!turn) return state;
  const turns = state.turns.slice();
  turns[state.currentTurn] = patch(turn);
  return { ...state, turns };
}

/** Where to go once the mic is (again) available, for the current turn. */
function resumePhase(state: GameState): Phase {
  const turn = state.turns[state.currentTurn];
  return turn?.hasOriginal ? 'imitate' : 'record';
}

/**
 * Pure game reducer. Actions that make no sense in the current phase are ignored
 * (the same state object is returned).
 */
export function gameReducer(state: GameState, action: EngineAction): GameState {
  const { phase } = state;

  switch (action.type) {
    case 'HYDRATE_LAST_SETTINGS':
      // A game started before hydration already wrote fresher settings.
      if (state.lastSettings || !action.settings) return state;
      return { ...state, lastSettings: action.settings };

    case 'OPEN_SETUP':
      return phase === 'home' ? { ...state, phase: 'setup' } : state;

    case 'QUICK_PLAY':
      return phase === 'home' ? startGame(state, quickPlaySettings(state.lastSettings)) : state;

    case 'START_GAME': {
      if (phase !== 'setup' && phase !== 'home') return state;
      const settings = normalizeSettings(action.settings);
      return isValidSettings(settings) ? startGame(state, settings) : state;
    }

    case 'MIC_READY':
      if (phase === 'micPrimer') return { ...state, micReady: true, phase: resumePhase(state) };
      return state.micReady ? state : { ...state, micReady: true };

    case 'MIC_LOST':
      return phase === 'record' || phase === 'imitate'
        ? { ...state, micReady: false, phase: 'micPrimer' }
        : state;

    case 'SET_PROMPT':
      if (phase !== 'record') return state;
      return updateTurn(state, (t) => {
        const next = { ...t };
        const text = action.text?.trim();
        if (text) next.promptText = text;
        else delete next.promptText;
        return next;
      });

    case 'ORIGINAL_RECORDED':
      if (phase !== 'record') return state;
      return { ...updateTurn(state, (t) => ({ ...t, hasOriginal: true })), phase: 'passToImitator' };

    case 'PASS_CONFIRMED':
      if (phase === 'passToRecorder') return { ...state, phase: state.micReady ? 'record' : 'micPrimer' };
      if (phase === 'passToImitator') return { ...state, phase: state.micReady ? 'imitate' : 'micPrimer' };
      return state;

    case 'LISTEN_USED': {
      const turn = state.turns[state.currentTurn];
      if (phase !== 'imitate' || !turn || turn.listensUsed >= MAX_LISTENS) return state;
      return updateTurn(state, (t) => ({ ...t, listensUsed: t.listensUsed + 1 }));
    }

    case 'IMITATION_RECORDED':
      if (phase !== 'imitate') return state;
      return { ...updateTurn(state, (t) => ({ ...t, hasImitation: true })), phase: 'reveal' };

    case 'JUDGE':
      if (phase !== 'reveal') return state;
      return { ...updateTurn(state, (t) => ({ ...t, verdict: action.verdict })), phase: 'turnResult' };

    case 'NEXT_TURN':
      if (phase !== 'turnResult') return state;
      if (state.currentTurn >= state.turns.length - 1) return { ...state, phase: 'recap' };
      return { ...state, currentTurn: state.currentTurn + 1, phase: 'passToRecorder' };

    case 'PLAY_AGAIN':
      return phase === 'recap' && state.settings
        ? startGame(state, state.settings, 'passToRecorder')
        : state;

    case 'NEW_GAME':
      return phase === 'recap'
        ? { ...state, phase: 'setup', settings: null, turns: [], currentTurn: 0 }
        : state;

    case 'QUIT':
      return phase === 'home'
        ? state
        : { ...state, phase: 'home', settings: null, turns: [], currentTurn: 0 };

    default:
      return state;
  }
}
