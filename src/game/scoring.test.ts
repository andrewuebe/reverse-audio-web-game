import { describe, expect, it } from 'vitest';
import { getScores, getTurnPoints, getWinners } from './scoring';
import { buildTurns } from './turnPlan';
import type { GameSettings, Turn, Verdict } from './types';

const solo: GameSettings = {
  mode: 'solo',
  players: [
    { id: 'a', name: 'Ann' },
    { id: 'b', name: 'Ben' },
    { id: 'c', name: 'Cat' },
  ],
  teams: [],
  rounds: 1,
};

const teams: GameSettings = {
  mode: 'teams',
  teams: [
    { id: 'A', name: 'Owls' },
    { id: 'B', name: 'Cats' },
  ],
  players: [
    { id: 'a0', name: 'a0', teamId: 'A' },
    { id: 'b0', name: 'b0', teamId: 'B' },
    { id: 'a1', name: 'a1', teamId: 'A' },
    { id: 'b1', name: 'b1', teamId: 'B' },
  ],
  rounds: 2,
};

const judged = (settings: GameSettings, verdicts: Verdict[]): Turn[] =>
  buildTurns(settings).map((t, i) => (verdicts[i] ? { ...t, verdict: verdicts[i] } : t));

describe('getTurnPoints', () => {
  const turn = buildTurns(solo)[0]; // a records, b imitates

  it('is empty without a verdict', () => {
    expect(getTurnPoints(turn, solo)).toEqual([]);
  });

  it('solo: imitator 2/1/0, recorder +1 on correct (P3)', () => {
    expect(getTurnPoints({ ...turn, verdict: 'correct' }, solo)).toEqual([
      { id: 'b', points: 2 },
      { id: 'a', points: 1 },
    ]);
    expect(getTurnPoints({ ...turn, verdict: 'close' }, solo)).toEqual([{ id: 'b', points: 1 }]);
    expect(getTurnPoints({ ...turn, verdict: 'miss' }, solo)).toEqual([{ id: 'b', points: 0 }]);
  });

  it('teams: team gets 2/1/0, no recorder bonus (P4)', () => {
    const t = buildTurns(teams)[1]; // team B
    expect(getTurnPoints({ ...t, verdict: 'correct' }, teams)).toEqual([{ id: 'B', points: 2 }]);
    expect(getTurnPoints({ ...t, verdict: 'miss' }, teams)).toEqual([{ id: 'B', points: 0 }]);
  });
});

describe('getScores / getWinners', () => {
  it('solo totals incl. recorder bonus, sorted desc and stable', () => {
    // t0 a→b correct: b+2 a+1; t1 b→c close: c+1; t2 c→a miss
    const scores = getScores({ settings: solo, turns: judged(solo, ['correct', 'close', 'miss']) });
    expect(scores.map((r) => [r.id, r.points])).toEqual([
      ['b', 2],
      ['a', 1],
      ['c', 1],
    ]);
    expect(scores.every((r) => !r.isTeam)).toBe(true);
    expect(getWinners({ settings: solo, turns: judged(solo, ['correct', 'close', 'miss']) }).map((r) => r.id)).toEqual(['b']);
  });

  it('team totals', () => {
    const turns = judged(teams, ['close', 'correct', 'correct', 'miss']);
    const scores = getScores({ settings: teams, turns });
    expect(scores).toEqual([
      { id: 'A', name: 'Owls', points: 3, isTeam: true },
      { id: 'B', name: 'Cats', points: 2, isTeam: true },
    ]);
  });

  it('ties: everyone at the top wins, order preserved', () => {
    const turns = judged(teams, ['correct', 'correct']);
    expect(getWinners({ settings: teams, turns }).map((r) => r.id)).toEqual(['A', 'B']);
    expect(getScores({ settings: solo, turns: buildTurns(solo) }).map((r) => r.id)).toEqual(['a', 'b', 'c']);
  });

  it('no game → empty', () => {
    expect(getScores({ settings: null, turns: [] })).toEqual([]);
    expect(getWinners({ settings: null, turns: [] })).toEqual([]);
  });
});

describe('scoring: Chain', () => {
  it('never awards points, even if a verdict were present', () => {
    const chain: GameSettings = {
      format: 'chain',
      mode: 'solo',
      players: [
        { id: 'a', name: 'Ann' },
        { id: 'b', name: 'Ben' },
        { id: 'c', name: 'Cat' },
      ],
      teams: [],
      rounds: 1,
    };
    const turns: Turn[] = buildTurns(chain).map((t) => ({ ...t, verdict: 'correct' }));
    for (const t of turns) expect(getTurnPoints(t, chain)).toEqual([]);
    expect(getScores({ settings: chain, turns }).every((r) => r.points === 0 && !r.isTeam)).toBe(true);
  });
});
