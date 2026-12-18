import type { Verdict } from './types';

/** Reversed-original plays allowed per turn (P7). */
export const MAX_LISTENS = 3;

export const MIN_ROUNDS = 1;
export const MAX_ROUNDS = 5;
export const DEFAULT_ROUNDS = 2;

export const MIN_SOLO_PLAYERS = 2;
export const MIN_TEAM_PLAYERS = 4;
export const MIN_PLAYERS_PER_TEAM = 2;
export const MAX_PLAYERS = 8;

export const MAX_NAME_LENGTH = 16;

/** Points for the imitator (solo) or the team (teams) per verdict (P3/P4). */
export const VERDICT_POINTS: Record<Verdict, number> = { correct: 2, close: 1, miss: 0 };

/** Solo-mode recorder bonus when the verdict is `correct` (P3). */
export const RECORDER_BONUS = 1;

/** Chain format (P21): 3–8 players (MAX_PLAYERS); two is blocked with a pointer to Classic. */
export const MIN_CHAIN_PLAYERS = 3;
export const DEFAULT_CHAIN_PLAYERS = 4;
/** One chain per game (P22). With `limitListens` on, MAX_LISTENS applies per link. */
export const CHAIN_ROUNDS = 1;
