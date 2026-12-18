import {
  CHAIN_ROUNDS,
  DEFAULT_CHAIN_PLAYERS,
  DEFAULT_ROUNDS,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MAX_ROUNDS,
  MIN_CHAIN_PLAYERS,
  MIN_PLAYERS_PER_TEAM,
  MIN_ROUNDS,
  MIN_SOLO_PLAYERS,
  MIN_TEAM_PLAYERS,
} from './constants';
import type { GameFormat, GameSettings, Mode, Player, Team, TeamId } from './types';

const STORAGE_KEY = 'backtalk:lastSettings:v1';
const CHAIN_STORAGE_KEY = 'backtalk:lastChainSettings:v1';
const FORMAT_STORAGE_KEY = 'backtalk:lastFormat:v1';

/** Format of a settings object (T10): absent = 'classic'. */
export const formatOf = (s: Pick<GameSettings, 'format'>): GameFormat => s.format ?? 'classic';

let playerSeq = 0;
const SESSION = Math.random().toString(36).slice(2, 7);

/** New player with a unique id. Name is stored as given (trim happens in `normalizeSettings`). */
export function makePlayer(name: string, teamId?: TeamId): Player {
  playerSeq += 1;
  const player: Player = { id: `p-${SESSION}-${playerSeq}`, name };
  if (teamId) player.teamId = teamId;
  return player;
}

export function defaultTeams(): Team[] {
  return [
    { id: 'A', name: 'Team A' },
    { id: 'B', name: 'Team B' },
  ];
}

/** P8: two players "Player 1" / "Player 2", solo, 2 rounds. */
export function defaultQuickPlaySettings(): GameSettings {
  return {
    mode: 'solo',
    players: [
      { id: 'p1', name: 'Player 1' },
      { id: 'p2', name: 'Player 2' },
    ],
    teams: [],
    rounds: DEFAULT_ROUNDS,
  };
}

/** Chain defaults (P21): Player 1..4 in chain order, solo, one round, format 'chain'. */
export function defaultChainSettings(): GameSettings {
  return {
    format: 'chain',
    mode: 'solo',
    players: Array.from({ length: DEFAULT_CHAIN_PLAYERS }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}` })),
    teams: [],
    rounds: CHAIN_ROUNDS,
  };
}

/** Same players, next starter (P22): [a, b, c] → [b, c, a]. Returns a new settings object. */
export function rotateStarter(settings: GameSettings): GameSettings {
  const [first, ...rest] = settings.players;
  return { ...settings, players: first ? [...rest, first] : [] };
}

/** Assign players alternately to A, B, A, B… (keeps order). Returns new player objects. */
export function splitIntoTeams(players: Player[]): Player[] {
  return players.map((p, i) => ({ ...p, teamId: (i % 2 === 0 ? 'A' : 'B') as TeamId }));
}

/** Players of one team, in settings order. */
export function teamMembers(settings: GameSettings, teamId: TeamId): Player[] {
  return settings.players.filter((p) => p.teamId === teamId);
}

/**
 * Convert settings to another mode: solo drops teamIds and teams; teams auto-splits
 * players lacking a valid teamId and adds default teams if missing.
 */
export function withMode(settings: GameSettings, mode: Mode): GameSettings {
  if (mode === 'solo') {
    return {
      ...settings,
      mode,
      teams: [],
      players: settings.players.map(({ id, name }) => ({ id, name })),
    };
  }
  const allAssigned = settings.players.every((p) => p.teamId === 'A' || p.teamId === 'B');
  return {
    ...settings,
    mode,
    teams: settings.teams.length === 2 ? settings.teams : defaultTeams(),
    players: allAssigned ? settings.players : splitIntoTeams(settings.players),
  };
}

/** Trim player/team names. */
export function normalizeSettings(settings: GameSettings): GameSettings {
  return {
    ...settings,
    players: settings.players.map((p) => ({ ...p, name: p.name.trim() })),
    teams: settings.teams.map((t) => ({ ...t, name: t.name.trim() })),
  };
}

/** Human-readable problems; empty array = valid. */
export function validateSettings(settings: GameSettings): string[] {
  if (formatOf(settings) === 'chain') return validateChain(settings);
  const problems: string[] = [];
  const { players, mode, teams, rounds } = settings;

  if (!Number.isInteger(rounds) || rounds < MIN_ROUNDS || rounds > MAX_ROUNDS) {
    problems.push(`Pick between ${MIN_ROUNDS} and ${MAX_ROUNDS} rounds.`);
  }

  if (mode === 'solo' && players.length < MIN_SOLO_PLAYERS) {
    problems.push(`You need at least ${MIN_SOLO_PLAYERS} players.`);
  }
  if (mode === 'teams' && players.length < MIN_TEAM_PLAYERS) {
    problems.push(`Teams need at least ${MIN_TEAM_PLAYERS} players.`);
  }
  if (players.length > MAX_PLAYERS) {
    problems.push(`${MAX_PLAYERS} players max.`);
  }

  problems.push(...validatePlayerNames(players));

  if (mode === 'teams') {
    const ids = teams.map((t) => t.id).sort().join(',');
    if (teams.length !== 2 || ids !== 'A,B') {
      problems.push('Teams mode needs exactly two teams.');
    } else {
      if (teams.some((t) => !t.name.trim())) problems.push('Every team needs a name.');
      if (players.some((p) => p.teamId !== 'A' && p.teamId !== 'B')) {
        problems.push('Every player needs a team.');
      }
      for (const t of teams) {
        const count = players.filter((p) => p.teamId === t.id).length;
        if (count < MIN_PLAYERS_PER_TEAM) {
          problems.push(`${t.name.trim() || `Team ${t.id}`} needs at least ${MIN_PLAYERS_PER_TEAM} players.`);
        }
      }
    }
  }

  return problems;
}

/** Name and id rules shared by both formats (same messages as Classic always had). */
function validatePlayerNames(players: Player[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  let reportedEmpty = false;
  let reportedLong = false;
  const dupes = new Set<string>();
  for (const p of players) {
    const name = p.name.trim();
    if (!name) {
      if (!reportedEmpty) problems.push('Every player needs a name.');
      reportedEmpty = true;
      continue;
    }
    if (name.length > MAX_NAME_LENGTH && !reportedLong) {
      problems.push(`Names can be up to ${MAX_NAME_LENGTH} letters.`);
      reportedLong = true;
    }
    const key = name.toLowerCase();
    if (seen.has(key)) dupes.add(name);
    seen.add(key);
  }
  for (const name of dupes) problems.push(`Two players are called "${name}".`);

  if (new Set(players.map((p) => p.id)).size !== players.length) {
    problems.push('Player ids must be unique.');
  }
  return problems;
}

/** Message shown when a chain has fewer than MIN_CHAIN_PLAYERS (R9 / PRD S2). */
export const CHAIN_TOO_FEW_MESSAGE = 'Chains need 3 or more players. Two of you? Try Classic.';

/** Chain rules (P21): solo, no teams, one round, 3–8 players, Classic name rules. */
export function validateChain(settings: GameSettings): string[] {
  const problems: string[] = [];
  const { players, mode, teams, rounds } = settings;
  if (mode !== 'solo' || teams.length > 0) problems.push('Chains are played without teams.');
  if (rounds !== CHAIN_ROUNDS) problems.push('A chain is one round.');
  if (players.length < MIN_CHAIN_PLAYERS) problems.push(CHAIN_TOO_FEW_MESSAGE);
  if (players.length > MAX_PLAYERS) problems.push(`${MAX_PLAYERS} players max.`);
  problems.push(...validatePlayerNames(players));
  return problems;
}

export function isValidSettings(settings: GameSettings): boolean {
  return validateSettings(settings).length === 0;
}

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function looksLikeSettings(value: unknown): value is GameSettings {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    (v.format === undefined || v.format === 'classic' || v.format === 'chain') &&
    (v.mode === 'solo' || v.mode === 'teams') &&
    typeof v.rounds === 'number' &&
    (v.limitListens === undefined || typeof v.limitListens === 'boolean') &&
    Array.isArray(v.teams) &&
    Array.isArray(v.players) &&
    v.players.every(
      (p) => p && typeof p === 'object' && typeof p.id === 'string' && typeof p.name === 'string',
    ) &&
    v.teams.every(
      (t) => t && typeof t === 'object' && (t.id === 'A' || t.id === 'B') && typeof t.name === 'string',
    )
  );
}

function loadSettings(key: string, format: GameFormat): GameSettings | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return looksLikeSettings(parsed) && formatOf(parsed) === format && isValidSettings(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function saveValue(key: string, value: unknown): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    if (value) storage.setItem(key, JSON.stringify(value));
    else storage.removeItem(key);
  } catch {
    // quota / private mode: ignore
  }
}

/**
 * Last-used Classic settings from localStorage (P12); null when absent, corrupt, invalid,
 * unavailable, or Chain data (T12).
 */
export function loadLastSettings(): GameSettings | null {
  return loadSettings(STORAGE_KEY, 'classic');
}

/** Persist (or clear, with null) last-used settings. Silently no-ops when storage is unavailable. */
export function saveLastSettings(settings: GameSettings | null): void {
  saveValue(STORAGE_KEY, settings);
}

/** Last-used Chain settings (T12); null unless a valid `format: 'chain'` value is stored. */
export function loadLastChainSettings(): GameSettings | null {
  return loadSettings(CHAIN_STORAGE_KEY, 'chain');
}

/** Persist (or clear, with null) last-used Chain settings. */
export function saveLastChainSettings(settings: GameSettings | null): void {
  saveValue(CHAIN_STORAGE_KEY, settings);
}

/** Format last selected on Home or last played (P14); null when absent or junk. */
export function loadLastFormat(): GameFormat | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(FORMAT_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed === 'classic' || parsed === 'chain' ? parsed : null;
  } catch {
    return null;
  }
}

/** Persist (or clear, with null) the selected format. */
export function saveLastFormat(format: GameFormat | null): void {
  saveValue(FORMAT_STORAGE_KEY, format);
}

export const LAST_SETTINGS_STORAGE_KEY = STORAGE_KEY;
export const LAST_CHAIN_SETTINGS_STORAGE_KEY = CHAIN_STORAGE_KEY;
export const LAST_FORMAT_STORAGE_KEY = FORMAT_STORAGE_KEY;
