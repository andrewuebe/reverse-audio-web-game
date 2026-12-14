import { RECORDER_BONUS, VERDICT_POINTS } from './constants';
import { formatOf } from './settings';
import type { GameSettings, GameState, ScoreRow, TeamId, Turn } from './types';

export interface PointsAward {
  /** Player id (solo) or team id (teams). */
  id: string;
  points: number;
}

function teamOf(settings: GameSettings, playerId: string): TeamId | undefined {
  return settings.players.find((p) => p.id === playerId)?.teamId;
}

/**
 * Points earned in one turn. Empty until the turn has a verdict.
 * - Solo (P3): imitator gets 2/1/0 (always listed, even 0); recorder +1 on `correct`.
 * - Teams (P4): the recorder's team gets 2/1/0 (always listed).
 * - Chain (P18): never any points.
 */
export function getTurnPoints(turn: Turn, settings: GameSettings): PointsAward[] {
  if (formatOf(settings) === 'chain') return [];
  if (!turn.verdict) return [];
  const points = VERDICT_POINTS[turn.verdict];
  if (settings.mode === 'teams') {
    const team = teamOf(settings, turn.recorderId) ?? teamOf(settings, turn.imitatorId);
    return team ? [{ id: team, points }] : [];
  }
  const awards: PointsAward[] = [{ id: turn.imitatorId, points }];
  if (turn.verdict === 'correct') awards.push({ id: turn.recorderId, points: RECORDER_BONUS });
  return awards;
}

/**
 * Scoreboard: one row per player (solo) or per team (teams), sorted by points desc;
 * ties keep settings order. Empty when no game is set up.
 */
export function getScores(state: Pick<GameState, 'settings' | 'turns'>): ScoreRow[] {
  const { settings } = state;
  if (!settings) return [];
  const isTeam = settings.mode === 'teams';
  const rows: ScoreRow[] = isTeam
    ? settings.teams.map((t) => ({ id: t.id, name: t.name, points: 0, isTeam: true }))
    : settings.players.map((p) => ({ id: p.id, name: p.name, points: 0, isTeam: false }));
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const turn of state.turns) {
    for (const award of getTurnPoints(turn, settings)) {
      const row = byId.get(award.id);
      if (row) row.points += award.points;
    }
  }
  // Array.prototype.sort is stable (ES2019+).
  return rows.sort((a, b) => b.points - a.points);
}

/** Rows sharing the top score (ties allowed). Empty when there is no game. */
export function getWinners(state: Pick<GameState, 'settings' | 'turns'>): ScoreRow[] {
  const scores = getScores(state);
  if (scores.length === 0) return [];
  const top = scores[0].points;
  return scores.filter((r) => r.points === top);
}
