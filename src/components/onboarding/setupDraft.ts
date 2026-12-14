import {
  DEFAULT_ROUNDS,
  MAX_PLAYERS,
  MIN_TEAM_PLAYERS,
  defaultTeams,
  makePlayer,
  totalTurns,
  withMode,
  type GameSettings,
  type Mode,
  type TeamId,
} from '@/game';

/**
 * Pure helpers for SetupScreen's local draft (a GameSettings that may be invalid
 * while being edited). Validation stays in the engine's `validateSettings`.
 */

const DEFAULT_NAME = /^Player (\d+)$/i;

/** Lowest "Player N" not already taken. */
export function nextDefaultName(players: { name: string }[]): string {
  const taken = new Set(players.map((p) => p.name.trim().toLowerCase()));
  let n = 1;
  while (taken.has(`player ${n}`)) n += 1;
  return `Player ${n}`;
}

export function isDefaultName(name: string): boolean {
  return DEFAULT_NAME.test(name.trim());
}

/** Start from the last game's settings (P12), else solo with two default players. */
export function initialDraft(last: GameSettings | null): GameSettings {
  if (last && last.players.length > 0) {
    return {
      ...last,
      players: last.players.map((p) => ({ ...p })),
      teams: last.teams.map((t) => ({ ...t })),
    };
  }
  return {
    mode: 'solo',
    players: [makePlayer('Player 1'), makePlayer('Player 2')],
    teams: [],
    rounds: DEFAULT_ROUNDS,
  };
}

/** Team with fewer players (A on ties). */
export function smallerTeam(draft: GameSettings): TeamId {
  const a = draft.players.filter((p) => p.teamId === 'A').length;
  const b = draft.players.filter((p) => p.teamId === 'B').length;
  return b < a ? 'B' : 'A';
}

/** Append a default-named player (no-op at MAX_PLAYERS). In teams mode joins the smaller team. */
export function addPlayer(draft: GameSettings, name?: string): GameSettings {
  if (draft.players.length >= MAX_PLAYERS) return draft;
  const player = makePlayer(name ?? nextDefaultName(draft.players), draft.mode === 'teams' ? smallerTeam(draft) : undefined);
  return { ...draft, players: [...draft.players, player] };
}

export function removePlayer(draft: GameSettings, id: string): GameSettings {
  return { ...draft, players: draft.players.filter((p) => p.id !== id) };
}

export function renamePlayer(draft: GameSettings, id: string, name: string): GameSettings {
  return { ...draft, players: draft.players.map((p) => (p.id === id ? { ...p, name } : p)) };
}

export function togglePlayerTeam(draft: GameSettings, id: string): GameSettings {
  return {
    ...draft,
    players: draft.players.map((p) =>
      p.id === id ? { ...p, teamId: (p.teamId === 'A' ? 'B' : 'A') as TeamId } : p,
    ),
  };
}

export function renameTeam(draft: GameSettings, teamId: TeamId, name: string): GameSettings {
  const teams = draft.teams.length === 2 ? draft.teams : defaultTeams();
  return { ...draft, teams: teams.map((t) => (t.id === teamId ? { ...t, name } : t)) };
}

/** Random balanced split (keeps list order, reassigns teamIds). */
export function shuffleTeams(draft: GameSettings, random: () => number = Math.random): GameSettings {
  const order = draft.players.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const teamOf = new Map<number, TeamId>();
  order.forEach((playerIndex, k) => teamOf.set(playerIndex, k % 2 === 0 ? 'A' : 'B'));
  return { ...draft, players: draft.players.map((p, i) => ({ ...p, teamId: teamOf.get(i) })) };
}

/** Switch mode; entering teams tops the list up to the minimum with default names. */
export function setMode(draft: GameSettings, mode: Mode): GameSettings {
  if (mode === draft.mode) return draft;
  let next = withMode(draft, mode);
  if (mode === 'teams') {
    while (next.players.length < MIN_TEAM_PLAYERS) next = addPlayer(next);
  }
  return next;
}

export function setRounds(draft: GameSettings, rounds: number): GameSettings {
  return { ...draft, rounds };
}

/** "2 rounds × 3 players = 6 turns · about 6 min" (≈1 min per turn). */
export function summarize(draft: GameSettings): string {
  const { rounds, mode, players } = draft;
  const units = mode === 'teams' ? 2 : players.length;
  const unitLabel = mode === 'teams' ? 'teams' : units === 1 ? 'player' : 'players';
  const turns = totalTurns(draft);
  return `${rounds} ${rounds === 1 ? 'round' : 'rounds'} × ${units} ${unitLabel} = ${turns} ${
    turns === 1 ? 'turn' : 'turns'
  } · about ${Math.max(1, turns)} min`;
}
