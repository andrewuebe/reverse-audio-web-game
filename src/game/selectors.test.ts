import { describe, expect, it } from 'vitest';
import {
  getCurrentTurn,
  getListensLeft,
  getNextTurn,
  getPlayer,
  getTeam,
  getTurnPeople,
  isFirstTurn,
  isLastTurn,
} from './selectors';
import { buildTurns } from './turnPlan';
import { initialState } from './reducer';
import type { GameSettings, GameState } from './types';

const settings: GameSettings = {
  mode: 'teams',
  teams: [
    { id: 'A', name: 'Owls' },
    { id: 'B', name: 'Cats' },
  ],
  players: [
    { id: 'a0', name: 'Ann', teamId: 'A' },
    { id: 'b0', name: 'Ben', teamId: 'B' },
    { id: 'a1', name: 'Al', teamId: 'A' },
    { id: 'b1', name: 'Bo', teamId: 'B' },
  ],
  rounds: 1,
};

const inGame = (currentTurn: number): GameState => ({
  ...initialState,
  phase: 'record',
  settings,
  turns: buildTurns(settings),
  currentTurn,
});

describe('selectors', () => {
  it('outside a game everything is empty', () => {
    expect(getCurrentTurn(initialState)).toBeUndefined();
    expect(getNextTurn(initialState)).toBeUndefined();
    expect(isLastTurn(initialState)).toBe(false);
    expect(isFirstTurn(initialState)).toBe(false);
    expect(getTurnPeople(initialState)).toEqual({});
    expect(getPlayer(initialState, 'a0')).toBeUndefined();
  });

  it('current / next / last / first', () => {
    const s0 = inGame(0);
    expect(getCurrentTurn(s0)?.index).toBe(0);
    expect(getNextTurn(s0)?.index).toBe(1);
    expect(isFirstTurn(s0)).toBe(true);
    expect(isLastTurn(s0)).toBe(false);
    const s1 = inGame(1);
    expect(isLastTurn(s1)).toBe(true);
    expect(getNextTurn(s1)).toBeUndefined();
  });

  it('people lookup', () => {
    const s = inGame(1);
    expect(getPlayer(s, 'b1')?.name).toBe('Bo');
    expect(getTeam(s, 'A')?.name).toBe('Owls');
    const people = getTurnPeople(s);
    expect(people.recorder?.name).toBe('Ben');
    expect(people.imitator?.name).toBe('Bo');
    expect(people.team?.name).toBe('Cats');
  });

  it('listens left', () => {
    const t = buildTurns(settings)[0];
    expect(getListensLeft(t)).toBe(3);
    expect(getListensLeft({ ...t, listensUsed: 3 })).toBe(0);
    expect(getListensLeft(undefined)).toBe(0);
  });
});
