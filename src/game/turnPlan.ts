import { teamMembers } from './settings';
import type { GameSettings, TeamId, Turn } from './types';

const TEAM_ORDER: TeamId[] = ['A', 'B'];

/** P1: rounds × players (solo) or rounds × 2 (teams). */
export function totalTurns(settings: GameSettings): number {
  return settings.rounds * (settings.mode === 'teams' ? 2 : settings.players.length);
}

function blankTurn(index: number, round: number, recorderId: string, imitatorId: string): Turn {
  return { index, round, recorderId, imitatorId, listensUsed: 0, hasOriginal: false, hasImitation: false };
}

/**
 * Full turn plan.
 * - Solo (P2): turn t → recorder players[t % n], imitator players[(t+1) % n].
 * - Teams (P4): turns alternate A, B. Each team's k-th turn → recorder members[k % m],
 *   imitator members[(k+1) % m] (the next teammate).
 */
export function buildTurns(settings: GameSettings): Turn[] {
  const count = totalTurns(settings);
  const turns: Turn[] = [];

  if (settings.mode === 'solo') {
    const { players } = settings;
    const n = players.length;
    for (let t = 0; t < count; t++) {
      turns.push(blankTurn(t, Math.floor(t / n), players[t % n].id, players[(t + 1) % n].id));
    }
    return turns;
  }

  const members = { A: teamMembers(settings, 'A'), B: teamMembers(settings, 'B') };
  for (let t = 0; t < count; t++) {
    const team = TEAM_ORDER[t % 2];
    const k = Math.floor(t / 2); // this team's k-th turn (= round)
    const m = members[team];
    turns.push(blankTurn(t, k, m[k % m.length].id, m[(k + 1) % m.length].id));
  }
  return turns;
}
