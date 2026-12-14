import { describe, expect, it } from 'vitest';
import { buildTurns, totalTurns } from './turnPlan';
import type { GameSettings, Player } from './types';

const players = (n: number): Player[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));

const solo = (n: number, rounds: number): GameSettings => ({ mode: 'solo', players: players(n), teams: [], rounds });

describe('buildTurns (solo, P2)', () => {
  it.each([2, 3, 8])('rotates recorder → next player for %i players', (n) => {
    const s = solo(n, 2);
    const turns = buildTurns(s);
    expect(turns).toHaveLength(totalTurns(s));
    expect(turns).toHaveLength(n * 2);
    turns.forEach((t, i) => {
      expect(t.index).toBe(i);
      expect(t.round).toBe(Math.floor(i / n));
      expect(t.recorderId).toBe(`p${i % n}`);
      expect(t.imitatorId).toBe(`p${(i + 1) % n}`);
      expect(t.recorderId).not.toBe(t.imitatorId);
      expect(t).toMatchObject({ listensUsed: 0, hasOriginal: false, hasImitation: false });
      expect(t.verdict).toBeUndefined();
    });
  });

  it('every player records once per round', () => {
    const turns = buildTurns(solo(3, 1));
    expect(turns.map((t) => t.recorderId)).toEqual(['p0', 'p1', 'p2']);
    expect(turns.map((t) => t.imitatorId)).toEqual(['p1', 'p2', 'p0']);
  });
});

describe('buildTurns (teams, P4)', () => {
  // A: a0, a1, a2   B: b0, b1   (interleaved in settings order)
  const s: GameSettings = {
    mode: 'teams',
    teams: [
      { id: 'A', name: 'Team A' },
      { id: 'B', name: 'Team B' },
    ],
    players: [
      { id: 'a0', name: 'a0', teamId: 'A' },
      { id: 'b0', name: 'b0', teamId: 'B' },
      { id: 'a1', name: 'a1', teamId: 'A' },
      { id: 'b1', name: 'b1', teamId: 'B' },
      { id: 'a2', name: 'a2', teamId: 'A' },
    ],
    rounds: 3,
  };

  it('alternates teams and pairs teammates', () => {
    const turns = buildTurns(s);
    expect(turns).toHaveLength(6);
    expect(totalTurns(s)).toBe(6);
    expect(turns.map((t) => [t.recorderId, t.imitatorId])).toEqual([
      ['a0', 'a1'],
      ['b0', 'b1'],
      ['a1', 'a2'],
      ['b1', 'b0'],
      ['a2', 'a0'],
      ['b0', 'b1'],
    ]);
    expect(turns.map((t) => t.round)).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it('recorder and imitator are always teammates', () => {
    const team = new Map(s.players.map((p) => [p.id, p.teamId]));
    for (const t of buildTurns(s)) expect(team.get(t.recorderId)).toBe(team.get(t.imitatorId));
  });
});

describe('turnPlan: Chain', () => {
  const chain = (n: number): GameSettings => ({
    format: 'chain',
    mode: 'solo',
    players: Array.from({ length: n }, (_, i) => ({ id: `c${i}`, name: `C${i}` })),
    teams: [],
    rounds: 1,
  });

  it('builds N-1 hops pairing players[k] → players[k+1] in round 0', () => {
    for (const n of [3, 5, 8]) {
      const s = chain(n);
      const turns = buildTurns(s);
      expect(totalTurns(s)).toBe(n - 1);
      expect(turns).toHaveLength(n - 1);
      turns.forEach((t, k) => {
        expect(t).toEqual({
          index: k,
          round: 0,
          recorderId: `c${k}`,
          imitatorId: `c${k + 1}`,
          listensUsed: 0,
          hasOriginal: false,
          hasImitation: false,
        });
      });
    }
  });

  it('format classic (explicit) keeps the Classic plan', () => {
    const s: GameSettings = { ...chain(3), format: 'classic' };
    expect(totalTurns(s)).toBe(3);
    expect(buildTurns(s).at(-1)).toMatchObject({ recorderId: 'c2', imitatorId: 'c0' });
  });
});
