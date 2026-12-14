import { MAX_LISTENS } from './constants';
import type { GameState, Player, Team, TeamId, Turn } from './types';

/** The turn being played, or undefined outside a game. */
export function getCurrentTurn(state: GameState): Turn | undefined {
  return state.settings ? state.turns[state.currentTurn] : undefined;
}

/** The turn after the current one, or undefined on the last turn / outside a game. */
export function getNextTurn(state: GameState): Turn | undefined {
  return state.settings ? state.turns[state.currentTurn + 1] : undefined;
}

export function isLastTurn(state: GameState): boolean {
  return state.turns.length > 0 && state.currentTurn >= state.turns.length - 1;
}

export function getPlayer(state: GameState, playerId: string | undefined): Player | undefined {
  if (!playerId) return undefined;
  return state.settings?.players.find((p) => p.id === playerId);
}

export function getTeam(state: GameState, teamId: TeamId | undefined): Team | undefined {
  if (!teamId) return undefined;
  return state.settings?.teams.find((t) => t.id === teamId);
}

/** Recorder, imitator and (teams mode) their team for a turn (default: current turn). */
export function getTurnPeople(
  state: GameState,
  turn: Turn | undefined = getCurrentTurn(state),
): { recorder?: Player; imitator?: Player; team?: Team } {
  if (!turn) return {};
  const recorder = getPlayer(state, turn.recorderId);
  const imitator = getPlayer(state, turn.imitatorId);
  return { recorder, imitator, team: getTeam(state, recorder?.teamId) };
}

/** Reversed-original plays left on a turn (P7). */
export function getListensLeft(turn: Turn | undefined): number {
  return turn ? Math.max(0, MAX_LISTENS - turn.listensUsed) : 0;
}

/** True for the very first turn of a game (pass screen is skipped, P8). */
export function isFirstTurn(state: GameState): boolean {
  return state.settings !== null && state.currentTurn === 0;
}
