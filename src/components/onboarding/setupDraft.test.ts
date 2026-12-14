import { describe, expect, it } from 'vitest';
import { MAX_PLAYERS, validateSettings, type GameSettings } from '@/game';
import {
  addPlayer,
  initialDraft,
  nextDefaultName,
  removePlayer,
  renamePlayer,
  renameTeam,
  setMode,
  shuffleTeams,
  summarize,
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
