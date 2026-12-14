import {
  DEFAULT_ROUNDS,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MAX_ROUNDS,
  MIN_PLAYERS_PER_TEAM,
  MIN_ROUNDS,
  MIN_SOLO_PLAYERS,
  MIN_TEAM_PLAYERS,
} from './constants';
import type { GameSettings, Mode, Player, Team, TeamId } from './types';

const STORAGE_KEY = 'backtalk:lastSettings:v1';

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
    (v.mode === 'solo' || v.mode === 'teams') &&
    typeof v.rounds === 'number' &&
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

/** Last-used settings from localStorage (P12); null when absent, corrupt, invalid, or unavailable. */
export function loadLastSettings(): GameSettings | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return looksLikeSettings(parsed) && isValidSettings(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Persist (or clear, with null) last-used settings. Silently no-ops when storage is unavailable. */
export function saveLastSettings(settings: GameSettings | null): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    if (settings) storage.setItem(STORAGE_KEY, JSON.stringify(settings));
    else storage.removeItem(STORAGE_KEY);
  } catch {
    // quota / private mode: ignore
  }
}

export const LAST_SETTINGS_STORAGE_KEY = STORAGE_KEY;
