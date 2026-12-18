import { MAX_LISTENS } from './constants';
import { formatOf } from './settings';
import type { ClipRef, GameFormat, GameState, Player, Team, TeamId, Turn } from './types';

export type { ClipRef } from './types';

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

/** True when this game caps listens at MAX_LISTENS per turn (P26). Off by default. */
export function isListenLimited(state: Pick<GameState, 'settings'>): boolean {
  return state.settings?.limitListens === true;
}

/**
 * Plays of the clip to copy left on a turn (P7, P26). `limited` is the game's
 * `limitListens` setting; without it listens never run out (Infinity).
 */
export function getListensLeft(turn: Turn | undefined, limited = false): number {
  if (!turn) return 0;
  return limited ? Math.max(0, MAX_LISTENS - turn.listensUsed) : Infinity;
}

/** True for the very first turn of a game (pass screen is skipped, P8). */
export function isFirstTurn(state: GameState): boolean {
  return state.settings !== null && state.currentTurn === 0;
}

// ---------------------------------------------------------------------------
// Chain format (ARCHITECTURE.md "Chain format"). All pure; Classic is unaffected.
// Vocabulary: N players = N links; hop k (Turn k) = players[k] → players[k+1].
// ---------------------------------------------------------------------------

/** True while a Chain game is set up (settings present with format 'chain'). */
export function isChain(state: GameState): boolean {
  return state.settings !== null && formatOf(state.settings) === 'chain';
}

/** Home's format choice; 'classic' until chosen or hydrated (P14). */
export function getSelectedFormat(state: GameState): GameFormat {
  return state.selectedFormat ?? 'classic';
}

/**
 * What the imitator of `turn` (default: current turn) listens to (P15, T11).
 * Classic and Chain hop 0: that turn's `reversed`. Chain hop k ≥ 1: hop k-1's raw `imitation`.
 */
export function getListenSource(state: GameState, turn: Turn | undefined = getCurrentTurn(state)): ClipRef | undefined {
  if (!turn) return undefined;
  if (!isChain(state) || turn.index === 0) return { turnIndex: turn.index, kind: 'reversed' };
  return { turnIndex: turn.index - 1, kind: 'imitation' };
}

export interface ChainLink {
  /** 1-based link number (1 = the starter). */
  position: number;
  playerId: string;
  /**
   * What the room hears for this link at the reveal: link 1 → hop 0 `reversed` (the target);
   * link i ≥ 2 → hop i-2 `imitation` (raw).
   */
  take: ClipRef;
}

/** All N links in chain order; empty outside a Chain game. */
export function getChainLinks(state: GameState): ChainLink[] {
  if (!isChain(state) || state.turns.length === 0) return [];
  const first = state.turns[0];
  return [
    { position: 1, playerId: first.recorderId, take: { turnIndex: 0, kind: 'reversed' } },
    ...state.turns.map((t) => ({
      position: t.index + 2,
      playerId: t.imitatorId,
      take: { turnIndex: t.index, kind: 'imitation' } as ClipRef,
    })),
  ];
}

/** Reveal headline (P16): [reversed original (the target), last link's raw take]. */
export function getChainHeadline(state: GameState): [ClipRef, ClipRef] | undefined {
  if (!isChain(state) || state.turns.length === 0) return undefined;
  return [
    { turnIndex: 0, kind: 'reversed' },
    { turnIndex: state.turns.length - 1, kind: 'imitation' },
  ];
}

/** "Play the whole chain": every link's take in order (target, link 2 … link N raw). */
export function getChainPlaylist(state: GameState): ClipRef[] {
  return getChainLinks(state).map((l) => l.take);
}

/** Share WAV order (P23): the original forwards, then `getChainPlaylist`. Empty outside Chain. */
export function getChainShareOrder(state: GameState): ClipRef[] {
  const playlist = getChainPlaylist(state);
  return playlist.length ? [{ turnIndex: 0, kind: 'original' }, ...playlist] : [];
}

/**
 * Header counter (P25). record / passToRecorder (hop 0) → link 1; passToImitator / imitate on
 * hop k → link k+2; micPrimer follows the phase it will resume to. Undefined outside these
 * phases and outside Chain. `total` = number of links (players).
 */
export function getLinkPosition(state: GameState): { position: number; total: number } | undefined {
  const turn = getCurrentTurn(state);
  if (!isChain(state) || !turn) return undefined;
  const total = state.turns.length + 1;
  const starter = { position: 1, total };
  const copier = { position: turn.index + 2, total };
  switch (state.phase) {
    case 'passToRecorder':
    case 'record':
      return starter;
    case 'passToImitator':
    case 'imitate':
      return copier;
    case 'micPrimer':
      return turn.index === 0 && !turn.hasOriginal ? starter : copier;
    default:
      return undefined;
  }
}
