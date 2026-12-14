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
import {
  CHAIN_TOO_FEW_MESSAGE,
  LAST_CHAIN_SETTINGS_STORAGE_KEY,
  LAST_FORMAT_STORAGE_KEY,
  defaultChainSettings,
  formatOf,
  loadLastChainSettings,
  loadLastFormat,
  rotateStarter,
  saveLastChainSettings,
  saveLastFormat,
  validateChain,
} from './settings';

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

const chainOf = (n: number, extra: Partial<GameSettings> = {}): GameSettings => ({
  format: 'chain',
  mode: 'solo',
  players: Array.from({ length: n }, (_, i) => makePlayer(`P${i + 1}`)),
  teams: [],
  rounds: 1,
  ...extra,
});

describe('settings: Chain', () => {
  it('formatOf treats a missing format as classic', () => {
    expect(formatOf({})).toBe('classic');
    expect(formatOf({ format: 'classic' })).toBe('classic');
    expect(formatOf({ format: 'chain' })).toBe('chain');
  });

  it('defaults are 4 named players, solo, one round, valid', () => {
    const s = defaultChainSettings();
    expect(s).toMatchObject({ format: 'chain', mode: 'solo', teams: [], rounds: 1 });
    expect(s.players.map((p) => p.name)).toEqual(['Player 1', 'Player 2', 'Player 3', 'Player 4']);
    expect(validateSettings(s)).toEqual([]);
  });

  it('blocks 2 players with a pointer to Classic; allows 3 and 8; blocks 9', () => {
    expect(validateSettings(chainOf(2))).toEqual([CHAIN_TOO_FEW_MESSAGE]);
    expect(CHAIN_TOO_FEW_MESSAGE).toContain('Classic');
    expect(validateSettings(chainOf(3))).toEqual([]);
    expect(validateSettings(chainOf(8))).toEqual([]);
    expect(validateSettings(chainOf(9))).toEqual(['8 players max.']);
  });

  it('rejects rounds ≠ 1 and teams', () => {
    expect(validateChain(chainOf(3, { rounds: 2 }))).toHaveLength(1);
    expect(validateChain(chainOf(4, { mode: 'teams', teams: defaultTeams() }))).toHaveLength(1);
    expect(validateChain(chainOf(4, { teams: defaultTeams() }))).toHaveLength(1);
  });

  it('shares the Classic name rules and messages', () => {
    const s = chainOf(3);
    s.players[1].name = ' ';
    s.players[2].name = 'p1';
    expect(validateSettings(s)).toEqual(['Every player needs a name.', 'Two players are called "p1".']);
    const dupId = chainOf(3);
    dupId.players[2] = { ...dupId.players[2], id: dupId.players[0].id };
    expect(validateSettings(dupId)).toEqual(['Player ids must be unique.']);
  });

  it('rotateStarter moves the starter to the end, same players', () => {
    const s = chainOf(3);
    const [a, b, c] = s.players;
    const r = rotateStarter(s);
    expect(r.players).toEqual([b, c, a]);
    expect(r).not.toBe(s);
    expect(s.players).toEqual([a, b, c]);
    expect(rotateStarter(rotateStarter(r)).players).toEqual([a, b, c]);
  });
});

describe('settings: per-format persistence', () => {
  afterEach(() => vi.unstubAllGlobals());

  const stubStore = () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      },
    });
    return store;
  };

  it('loaders accept settings with or without format, per key', () => {
    const store = stubStore();
    const classicNoFormat = solo(['x', 'y']);
    saveLastSettings(classicNoFormat);
    expect(loadLastSettings()).toEqual(classicNoFormat);
    const classicExplicit = { ...solo(['x', 'y']), format: 'classic' as const };
    saveLastSettings(classicExplicit);
    expect(loadLastSettings()).toEqual(classicExplicit);
    store.set(LAST_SETTINGS_STORAGE_KEY, JSON.stringify({ ...classicNoFormat, format: 'bingo' }));
    expect(loadLastSettings()).toBeNull();
  });

  it('Classic loader rejects Chain data and vice versa', () => {
    const store = stubStore();
    const chain = chainOf(3);
    store.set(LAST_SETTINGS_STORAGE_KEY, JSON.stringify(chain));
    expect(loadLastSettings()).toBeNull();
    store.set(LAST_CHAIN_SETTINGS_STORAGE_KEY, JSON.stringify(solo(['x', 'y', 'z'], 1)));
    expect(loadLastChainSettings()).toBeNull();
    saveLastChainSettings(chain);
    expect(loadLastChainSettings()).toEqual(chain);
    store.set(LAST_CHAIN_SETTINGS_STORAGE_KEY, JSON.stringify(chainOf(2)));
    expect(loadLastChainSettings()).toBeNull();
    saveLastChainSettings(null);
    expect(store.has(LAST_CHAIN_SETTINGS_STORAGE_KEY)).toBe(false);
  });

  it('round-trips the selected format and rejects junk', () => {
    const store = stubStore();
    expect(loadLastFormat()).toBeNull();
    saveLastFormat('chain');
    expect(loadLastFormat()).toBe('chain');
    saveLastFormat('classic');
    expect(loadLastFormat()).toBe('classic');
    store.set(LAST_FORMAT_STORAGE_KEY, '"teams"');
    expect(loadLastFormat()).toBeNull();
    store.set(LAST_FORMAT_STORAGE_KEY, '{nope');
    expect(loadLastFormat()).toBeNull();
    saveLastFormat(null);
    expect(store.has(LAST_FORMAT_STORAGE_KEY)).toBe(false);
  });

  it('new loaders are no-ops without window and survive throwing storage', () => {
    expect(loadLastChainSettings()).toBeNull();
    expect(loadLastFormat()).toBeNull();
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new Error('denied');
      },
    });
    expect(loadLastChainSettings()).toBeNull();
    expect(loadLastFormat()).toBeNull();
    expect(() => saveLastChainSettings(defaultChainSettings())).not.toThrow();
    expect(() => saveLastFormat('chain')).not.toThrow();
  });
});
