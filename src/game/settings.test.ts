import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LAST_SETTINGS_STORAGE_KEY,
  defaultQuickPlaySettings,
  defaultTeams,
  loadLastSettings,
  makePlayer,
  normalizeSettings,
  saveLastSettings,
  splitIntoTeams,
  validateSettings,
  withMode,
} from './settings';
import type { GameSettings } from './types';

const solo = (names: string[], rounds = 2): GameSettings => ({
  mode: 'solo',
  players: names.map((n) => makePlayer(n)),
  teams: [],
  rounds,
});

const teams = (names: string[]): GameSettings => ({
  mode: 'teams',
  players: splitIntoTeams(names.map((n) => makePlayer(n))),
  teams: defaultTeams(),
  rounds: 2,
});

describe('settings', () => {
  it('quick play defaults are valid (P8)', () => {
    const s = defaultQuickPlaySettings();
    expect(s.players.map((p) => p.name)).toEqual(['Player 1', 'Player 2']);
    expect(s.rounds).toBe(2);
    expect(s.mode).toBe('solo');
    expect(validateSettings(s)).toEqual([]);
  });

  it('makePlayer ids are unique', () => {
    expect(makePlayer('a').id).not.toBe(makePlayer('a').id);
  });

  it('validates player counts', () => {
    expect(validateSettings(solo(['A']))).toHaveLength(1);
    expect(validateSettings(solo(['A', 'B']))).toEqual([]);
    expect(validateSettings(solo(['1', '2', '3', '4', '5', '6', '7', '8']))).toEqual([]);
    expect(validateSettings(solo(['1', '2', '3', '4', '5', '6', '7', '8', '9']))).toHaveLength(1);
    expect(validateSettings(teams(['a', 'b', 'c']))).not.toEqual([]);
    expect(validateSettings(teams(['a', 'b', 'c', 'd']))).toEqual([]);
  });

  it('requires ≥2 per team', () => {
    const s = teams(['a', 'b', 'c', 'd', 'e']);
    s.players = s.players.map((p, i) => ({ ...p, teamId: i === 0 ? 'B' : 'A' }));
    expect(validateSettings(s).join(' ')).toMatch(/Team B needs at least 2/);
  });

  it('validates rounds 1–5', () => {
    expect(validateSettings(solo(['a', 'b'], 0))).toHaveLength(1);
    expect(validateSettings(solo(['a', 'b'], 6))).toHaveLength(1);
    expect(validateSettings(solo(['a', 'b'], 5))).toEqual([]);
  });

  it('validates names: required, case-insensitive unique', () => {
    expect(validateSettings(solo(['a', '  ']))).toEqual(['Every player needs a name.']);
    expect(validateSettings(solo(['Sam', ' sam ']))).toEqual(['Two players are called "sam".']);
  });

  it('withMode converts between solo and teams', () => {
    const t = withMode(solo(['a', 'b', 'c', 'd']), 'teams');
    expect(t.teams).toHaveLength(2);
    expect(t.players.map((p) => p.teamId)).toEqual(['A', 'B', 'A', 'B']);
    expect(validateSettings(t)).toEqual([]);
    const s = withMode(t, 'solo');
    expect(s.teams).toEqual([]);
    expect(s.players.every((p) => p.teamId === undefined)).toBe(true);
  });

  it('normalizeSettings trims names', () => {
    expect(normalizeSettings(solo([' a ', 'b'])).players[0].name).toBe('a');
  });
});

describe('lastSettings persistence', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is a no-op without window (SSR)', () => {
    expect(loadLastSettings()).toBeNull();
    expect(() => saveLastSettings(defaultQuickPlaySettings())).not.toThrow();
  });

  it('round-trips and rejects junk', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      },
    });
    const s = solo(['x', 'y'], 3);
    saveLastSettings(s);
    expect(loadLastSettings()).toEqual(s);
    store.set(LAST_SETTINGS_STORAGE_KEY, '{nope');
    expect(loadLastSettings()).toBeNull();
    store.set(LAST_SETTINGS_STORAGE_KEY, JSON.stringify({ mode: 'solo' }));
    expect(loadLastSettings()).toBeNull();
    saveLastSettings(null);
    expect(store.has(LAST_SETTINGS_STORAGE_KEY)).toBe(false);
  });

  it('survives throwing storage (private mode)', () => {
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('denied');
      },
    });
    expect(loadLastSettings()).toBeNull();
    expect(() => saveLastSettings(defaultQuickPlaySettings())).not.toThrow();
  });
});
