import { describe, expect, it } from 'vitest';
import {
  CHAIN_ROUNDS,
  CHAIN_TOO_FEW_MESSAGE,
  DEFAULT_CHAIN_PLAYERS,
  MAX_PLAYERS,
  validateSettings,
  type GameSettings,
} from '@/game';
import {
  CHAIN_TOO_FEW_NOTE,
  addPlayer,
  chainMinutes,
  chainOrder,
  initialChainDraft,
  initialDraft,
  nextDefaultName,
  removePlayer,
  renamePlayer,
  renameTeam,
  setMode,
  shuffleTeams,
  summarize,
  summarizeChain,
  togglePlayerTeam,
} from './setupDraft';

describe('setupDraft', () => {
  it('defaults to a valid solo game with two players', () => {
    const d = initialDraft(null);
    expect(d.mode).toBe('solo');
    expect(d.players.map((p) => p.name)).toEqual(['Player 1', 'Player 2']);
    expect(validateSettings(d)).toEqual([]);
  });

  it('prefills from last settings without sharing references', () => {
    const last: GameSettings = {
      mode: 'solo',
      players: [
        { id: 'a', name: 'Ann' },
        { id: 'b', name: 'Bob' },
      ],
      teams: [],
      rounds: 3,
    };
    const d = initialDraft(last);
    expect(d).toEqual(last);
    expect(d.players[0]).not.toBe(last.players[0]);
  });

  it('picks the lowest free default name', () => {
    expect(nextDefaultName([{ name: 'Player 1' }, { name: 'player 3' }])).toBe('Player 2');
  });

  it('adds up to MAX_PLAYERS, removes and renames', () => {
    let d = initialDraft(null);
    for (let i = 0; i < 20; i += 1) d = addPlayer(d);
    expect(d.players).toHaveLength(MAX_PLAYERS);
    expect(new Set(d.players.map((p) => p.name)).size).toBe(MAX_PLAYERS);
    d = removePlayer(d, d.players[0].id);
    expect(d.players).toHaveLength(MAX_PLAYERS - 1);
    d = renamePlayer(d, d.players[0].id, 'Zoë');
    expect(d.players[0].name).toBe('Zoë');
  });

  it('entering teams tops up to 4 balanced players and stays valid', () => {
    const d = setMode(initialDraft(null), 'teams');
    expect(d.players).toHaveLength(4);
    expect(d.teams).toHaveLength(2);
    expect(validateSettings(d)).toEqual([]);
    const added = addPlayer(d);
    expect(added.players.at(-1)?.teamId).toBe('A');
    expect(setMode(added, 'solo').players.every((p) => p.teamId === undefined)).toBe(true);
  });

  it('toggles team membership and renames teams', () => {
    let d = setMode(initialDraft(null), 'teams');
    const first = d.players[0];
    d = togglePlayerTeam(d, first.id);
    expect(d.players[0].teamId).not.toBe(first.teamId);
    d = renameTeam(d, 'B', 'Owls');
    expect(d.teams.find((t) => t.id === 'B')?.name).toBe('Owls');
  });

  it('shuffles into balanced teams', () => {
    let d = setMode(initialDraft(null), 'teams');
    d = addPlayer(addPlayer(d));
    const s = shuffleTeams(d, () => 0.3);
    expect(s.players.map((p) => p.id)).toEqual(d.players.map((p) => p.id));
    expect(s.players.filter((p) => p.teamId === 'A')).toHaveLength(3);
    expect(s.players.filter((p) => p.teamId === 'B')).toHaveLength(3);
  });

  it('summarises turns and time', () => {
    let d = addPlayer(initialDraft(null));
    const plain = (s: string) => s.replace(/ /g, ' ');
    expect(plain(summarize(d))).toBe('6 turns · about 6 min');
    d = setMode({ ...d, rounds: 1 }, 'teams');
    expect(plain(summarize(d))).toBe('2 turns · about 2 min');
  });
});

describe('setupDraft: chain', () => {
  const plain = (s: string) => s.replace(/ /g, ' ');
  const classicTeams: GameSettings = {
    mode: 'teams',
    players: [
      { id: 'a', name: 'Ann', teamId: 'A' },
      { id: 'b', name: 'Bob', teamId: 'B' },
      { id: 'c', name: 'Cy', teamId: 'A' },
      { id: 'd', name: 'Di', teamId: 'B' },
      { id: 'e', name: 'Ed', teamId: 'A' },
    ],
    teams: [
      { id: 'A', name: 'Owls' },
      { id: 'B', name: 'Cats' },
    ],
    rounds: 3,
  };

  it('defaults to a valid chain of Player 1..4', () => {
    const d = initialChainDraft(null, null);
    expect(d.format).toBe('chain');
    expect(d.mode).toBe('solo');
    expect(d.teams).toEqual([]);
    expect(d.rounds).toBe(CHAIN_ROUNDS);
    expect(d.players.map((p) => p.name)).toEqual(['Player 1', 'Player 2', 'Player 3', 'Player 4']);
    expect(d.players).toHaveLength(DEFAULT_CHAIN_PLAYERS);
    expect(validateSettings(d)).toEqual([]);
  });

  it('prefers the last chain names, in order, without sharing references', () => {
    const lastChain: GameSettings = {
      format: 'chain',
      mode: 'solo',
      players: [
        { id: 'x', name: 'Xi' },
        { id: 'y', name: 'Yo' },
        { id: 'z', name: 'Zed' },
      ],
      teams: [],
      rounds: 1,
    };
    const d = initialChainDraft(lastChain, classicTeams);
    expect(d.players).toEqual(lastChain.players);
    expect(d.players[0]).not.toBe(lastChain.players[0]);
    expect(validateSettings(d)).toEqual([]);
  });

  it('falls back to Classic names, drops teams and leaves the Classic settings untouched', () => {
    const before = structuredClone(classicTeams);
    const d = initialChainDraft(null, classicTeams);
    expect(d.players.map((p) => p.name)).toEqual(['Ann', 'Bob', 'Cy', 'Di', 'Ed']);
    expect(d.players.every((p) => p.teamId === undefined)).toBe(true);
    expect(d.teams).toEqual([]);
    expect(d.rounds).toBe(CHAIN_ROUNDS);
    expect(validateSettings(d)).toEqual([]);
    expect(classicTeams).toEqual(before);
  });

  it('tops two Classic names up to the default chain length', () => {
    const d = initialChainDraft(null, initialDraft(null));
    expect(d.players.map((p) => p.name)).toEqual(['Player 1', 'Player 2', 'Player 3', 'Player 4']);
    expect(new Set(d.players.map((p) => p.id)).size).toBe(4);
    expect(validateSettings(d)).toEqual([]);
  });

  it('is invalid under 3 players and valid again at 3', () => {
    let d = initialChainDraft(null, null);
    d = removePlayer(removePlayer(d, d.players[0].id), d.players[1].id);
    expect(d.players).toHaveLength(2);
    expect(validateSettings(d)).toContain(CHAIN_TOO_FEW_MESSAGE);
    d = addPlayer(d);
    expect(d.players.at(-1)?.teamId).toBeUndefined();
    expect(validateSettings(d)).toEqual([]);
    expect(CHAIN_TOO_FEW_NOTE).toBe('Chains need 3+. Two of you? Try Classic.');
  });

  it('summarises order and length', () => {
    const d = {
      players: [
        { id: 'a', name: 'Ana' },
        { id: 'b', name: 'Ben' },
        { id: 'c', name: 'Cleo' },
        { id: 'd', name: ' Dev ' },
      ],
    };
    expect(plain(summarizeChain(d))).toBe('Ana → Ben → Cleo → Dev · about 3 min');
    expect(chainOrder({ players: [{ id: 'a', name: '' }, { id: 'b', name: 'Bo' }] })).toBe('Player 1 → Bo');
    expect(chainMinutes(8)).toBe(7);
    expect(chainMinutes(1)).toBe(1);
  });
});
