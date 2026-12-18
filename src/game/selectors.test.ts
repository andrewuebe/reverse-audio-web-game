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
import {
  getChainHeadline,
  getChainLinks,
  getChainPlaylist,
  getChainShareOrder,
  getLinkPosition,
  getListenSource,
  getSelectedFormat,
  isChain,
} from './selectors';
import { gameReducer } from './reducer';
import type { EngineAction } from './reducer';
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
    // Limited games (P26) count down from MAX_LISTENS.
    expect(getListensLeft(t, true)).toBe(3);
    expect(getListensLeft({ ...t, listensUsed: 3 }, true)).toBe(0);
    expect(getListensLeft({ ...t, listensUsed: 9 }, true)).toBe(0);
    // Default: listens never run out.
    expect(getListensLeft(t)).toBe(Infinity);
    expect(getListensLeft({ ...t, listensUsed: 9 })).toBe(Infinity);
    expect(getListensLeft(undefined)).toBe(0);
    expect(getListensLeft(undefined, true)).toBe(0);
  });
});

describe('selectors: Chain', () => {
  const chain4: GameSettings = {
    format: 'chain',
    mode: 'solo',
    players: ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id.toUpperCase() })),
    teams: [],
    rounds: 1,
  };
  const play = (...actions: EngineAction[]) =>
    actions.reduce(gameReducer, gameReducer({ ...initialState, micReady: true }, { type: 'START_GAME', settings: chain4 }));
  const start = play();

  it('isChain / getSelectedFormat', () => {
    expect(isChain(initialState)).toBe(false);
    expect(isChain(start)).toBe(true);
    expect(isChain({ ...start, settings: { ...chain4, format: undefined } })).toBe(false);
    expect(getSelectedFormat(initialState)).toBe('classic');
    expect(getSelectedFormat(start)).toBe('chain');
    expect(getSelectedFormat({ ...initialState, selectedFormat: 'chain' })).toBe('chain');
  });

  it('getListenSource: Classic always reversed; Chain hop 0 reversed, hop k = (k-1):imitation', () => {
    const classic: GameState = { ...initialState, settings, turns: buildTurns(settings), currentTurn: 1 };
    expect(getListenSource(classic)).toEqual({ turnIndex: 1, kind: 'reversed' });
    expect(getListenSource(classic, classic.turns[0])).toEqual({ turnIndex: 0, kind: 'reversed' });
    expect(getListenSource(initialState)).toBeUndefined();

    expect(getListenSource(start)).toEqual({ turnIndex: 0, kind: 'reversed' });
    expect(getListenSource({ ...start, currentTurn: 1 })).toEqual({ turnIndex: 0, kind: 'imitation' });
    expect(getListenSource(start, start.turns[2])).toEqual({ turnIndex: 1, kind: 'imitation' });
  });

  it('getChainLinks: N links, link 1 = hop 0 reversed, link i = hop i-2 imitation', () => {
    expect(getChainLinks(initialState)).toEqual([]);
    expect(getChainLinks({ ...initialState, settings, turns: buildTurns(settings) })).toEqual([]);
    expect(getChainLinks(start)).toEqual([
      { position: 1, playerId: 'a', take: { turnIndex: 0, kind: 'reversed' } },
      { position: 2, playerId: 'b', take: { turnIndex: 0, kind: 'imitation' } },
      { position: 3, playerId: 'c', take: { turnIndex: 1, kind: 'imitation' } },
      { position: 4, playerId: 'd', take: { turnIndex: 2, kind: 'imitation' } },
    ]);
  });

  it('headline, playlist and share order', () => {
    expect(getChainHeadline(initialState)).toBeUndefined();
    expect(getChainHeadline(start)).toEqual([
      { turnIndex: 0, kind: 'reversed' },
      { turnIndex: 2, kind: 'imitation' },
    ]);
    const playlist = getChainPlaylist(start);
    expect(playlist).toEqual(getChainLinks(start).map((l) => l.take));
    expect(getChainShareOrder(start)).toEqual([{ turnIndex: 0, kind: 'original' }, ...playlist]);
    expect(getChainPlaylist(initialState)).toEqual([]);
    expect(getChainShareOrder(initialState)).toEqual([]);
  });

  it('getLinkPosition follows the walk', () => {
    const total = 4;
    expect(getLinkPosition(initialState)).toBeUndefined();
    expect(getLinkPosition({ ...initialState, settings, turns: buildTurns(settings) })).toBeUndefined();
    expect(getLinkPosition(start)).toEqual({ position: 1, total }); // record
    let s = play({ type: 'ORIGINAL_RECORDED' });
    expect(s.phase).toBe('passToImitator');
    expect(getLinkPosition(s)).toEqual({ position: 2, total });
    s = gameReducer(s, { type: 'PASS_CONFIRMED' });
    expect(getLinkPosition(s)).toEqual({ position: 2, total }); // imitate hop 0
    s = gameReducer(s, { type: 'IMITATION_RECORDED' });
    expect(s).toMatchObject({ phase: 'passToImitator', currentTurn: 1 });
    expect(getLinkPosition(s)).toEqual({ position: 3, total });
    s = gameReducer(gameReducer(s, { type: 'PASS_CONFIRMED' }), { type: 'MIC_LOST' });
    expect(getLinkPosition(s)).toEqual({ position: 3, total }); // micPrimer resumes hop 1
    expect(getLinkPosition(play({ type: 'MIC_LOST' }))).toEqual({ position: 1, total }); // micPrimer before original
    expect(getLinkPosition({ ...start, phase: 'passToRecorder' })).toEqual({ position: 1, total });
    expect(getLinkPosition({ ...start, phase: 'chainReveal' })).toBeUndefined();
  });
});
