import { describe, expect, it } from 'vitest';
import { gameReducer, initialState, nextGameId, type EngineAction } from './reducer';
import { getScores } from './scoring';
import type { GameAction, GameSettings, GameState, Phase } from './types';

const run = (state: GameState, ...actions: EngineAction[]): GameState => actions.reduce(gameReducer, state);

const ALL_ACTIONS: GameAction[] = [
  { type: 'OPEN_SETUP' },
  { type: 'QUICK_PLAY' },
  { type: 'START_GAME', settings: { mode: 'solo', players: [{ id: 'x', name: 'X' }, { id: 'y', name: 'Y' }], teams: [], rounds: 1 } },
  { type: 'MIC_READY' },
  { type: 'MIC_LOST' },
  { type: 'SET_PROMPT', text: 'hi' },
  { type: 'ORIGINAL_RECORDED' },
  { type: 'PASS_CONFIRMED' },
  { type: 'LISTEN_USED' },
  { type: 'IMITATION_RECORDED' },
  { type: 'JUDGE', verdict: 'correct' },
  { type: 'NEXT_TURN' },
  { type: 'PLAY_AGAIN' },
  { type: 'NEW_GAME' },
  { type: 'QUIT' },
];

/** Actions each phase accepts (everything else must be a no-op). */
const ACCEPTED: Record<Phase, GameAction['type'][]> = {
  home: ['OPEN_SETUP', 'QUICK_PLAY', 'START_GAME', 'MIC_READY'],
  setup: ['START_GAME', 'MIC_READY', 'QUIT'],
  micPrimer: ['MIC_READY', 'QUIT'],
  passToRecorder: ['PASS_CONFIRMED', 'MIC_READY', 'QUIT'],
  record: ['MIC_LOST', 'SET_PROMPT', 'ORIGINAL_RECORDED', 'MIC_READY', 'QUIT'],
  passToImitator: ['PASS_CONFIRMED', 'MIC_READY', 'QUIT'],
  imitate: ['MIC_LOST', 'LISTEN_USED', 'IMITATION_RECORDED', 'MIC_READY', 'QUIT'],
  reveal: ['JUDGE', 'MIC_READY', 'QUIT'],
  turnResult: ['NEXT_TURN', 'MIC_READY', 'QUIT'],
  recap: ['PLAY_AGAIN', 'NEW_GAME', 'MIC_READY', 'QUIT'],
  chainReveal: ['PLAY_AGAIN', 'NEW_GAME', 'MIC_READY', 'QUIT'],
};

const solo2: GameSettings = {
  mode: 'solo',
  players: [
    { id: 'a', name: 'Ann' },
    { id: 'b', name: 'Ben' },
  ],
  teams: [],
  rounds: 1,
};

describe('gameReducer: full walk (2 players, 1 round)', () => {
  it('home → recap', () => {
    let s = run(initialState, { type: 'OPEN_SETUP' });
    expect(s.phase).toBe('setup');

    s = run(s, { type: 'START_GAME', settings: solo2 });
    expect(s.phase).toBe('micPrimer');
    expect(s.gameId).toBe('game-1');
    expect(s.turns).toHaveLength(2);
    expect(s.lastSettings).toEqual(solo2);

    s = run(s, { type: 'MIC_READY' });
    expect(s.phase).toBe('record'); // first turn skips passToRecorder (P8)
    expect(s.micReady).toBe(true);

    s = run(s, { type: 'SET_PROMPT', text: '  banana phone ' }, { type: 'ORIGINAL_RECORDED' });
    expect(s.phase).toBe('passToImitator');
    expect(s.turns[0]).toMatchObject({ promptText: 'banana phone', hasOriginal: true });

    s = run(s, { type: 'PASS_CONFIRMED' });
    expect(s.phase).toBe('imitate');

    s = run(s, { type: 'LISTEN_USED' }, { type: 'IMITATION_RECORDED' });
    expect(s.phase).toBe('reveal');
    expect(s.turns[0]).toMatchObject({ listensUsed: 1, hasImitation: true });

    s = run(s, { type: 'JUDGE', verdict: 'correct' });
    expect(s.phase).toBe('turnResult');
    expect(s.turns[0].verdict).toBe('correct');

    s = run(s, { type: 'NEXT_TURN' });
    expect(s.phase).toBe('passToRecorder');
    expect(s.currentTurn).toBe(1);

    s = run(
      s,
      { type: 'PASS_CONFIRMED' },
      { type: 'ORIGINAL_RECORDED' },
      { type: 'PASS_CONFIRMED' },
      { type: 'IMITATION_RECORDED' },
      { type: 'JUDGE', verdict: 'close' },
    );
    expect(s.phase).toBe('turnResult');

    s = run(s, { type: 'NEXT_TURN' });
    expect(s.phase).toBe('recap');
    expect(s.currentTurn).toBe(1);
    expect(getScores(s).map((r) => [r.id, r.points])).toEqual([
      ['a', 2], // a: +1 bonus, +1 close; b: +2. Tie keeps settings order.
      ['b', 2],
    ]);
  });

  it('START_GAME goes straight to record when mic already ready', () => {
    const s = run({ ...initialState, micReady: true }, { type: 'OPEN_SETUP' }, { type: 'START_GAME', settings: solo2 });
    expect(s.phase).toBe('record');
  });

  it('START_GAME ignores invalid settings and trims names', () => {
    const setup = run(initialState, { type: 'OPEN_SETUP' });
    const bad = { ...solo2, players: [solo2.players[0]] };
    expect(run(setup, { type: 'START_GAME', settings: bad })).toBe(setup);
    const s = run(setup, {
      type: 'START_GAME',
      settings: { ...solo2, players: [{ id: 'a', name: ' Ann ' }, solo2.players[1]] },
    });
    expect(s.settings?.players[0].name).toBe('Ann');
  });
});

describe('gameReducer: QUICK_PLAY', () => {
  it('uses Player 1 / Player 2 by default', () => {
    const s = run(initialState, { type: 'QUICK_PLAY' });
    expect(s.phase).toBe('micPrimer');
    expect(s.settings?.players.map((p) => p.name)).toEqual(['Player 1', 'Player 2']);
    expect(s.settings?.rounds).toBe(2);
    expect(s.turns).toHaveLength(4);
  });

  it('reuses last names only from a 2-player solo game', () => {
    const last2 = { ...solo2, rounds: 4 };
    const s = run({ ...initialState, lastSettings: last2 }, { type: 'QUICK_PLAY' });
    expect(s.settings?.players.map((p) => p.name)).toEqual(['Ann', 'Ben']);
    expect(s.settings?.rounds).toBe(2);

    const last3 = { ...solo2, players: [...solo2.players, { id: 'c', name: 'Cat' }] };
    const s3 = run({ ...initialState, lastSettings: last3 }, { type: 'QUICK_PLAY' });
    expect(s3.settings?.players.map((p) => p.name)).toEqual(['Player 1', 'Player 2']);
  });
});

describe('gameReducer: guards', () => {
  const phases: Record<Phase, GameState> = (() => {
    const home = initialState;
    const setup = run(home, { type: 'OPEN_SETUP' });
    const micPrimer = run(setup, { type: 'START_GAME', settings: solo2 });
    const record = run(micPrimer, { type: 'MIC_READY' });
    const passToImitator = run(record, { type: 'ORIGINAL_RECORDED' });
    const imitate = run(passToImitator, { type: 'PASS_CONFIRMED' });
    const reveal = run(imitate, { type: 'IMITATION_RECORDED' });
    const turnResult = run(reveal, { type: 'JUDGE', verdict: 'miss' });
    const passToRecorder = run(turnResult, { type: 'NEXT_TURN' });
    const lastResult = run(
      passToRecorder,
      { type: 'PASS_CONFIRMED' },
      { type: 'ORIGINAL_RECORDED' },
      { type: 'PASS_CONFIRMED' },
      { type: 'IMITATION_RECORDED' },
      { type: 'JUDGE', verdict: 'miss' },
    );
    const recap = run(lastResult, { type: 'NEXT_TURN' });
    const classic = (() => {
    return { home, setup, micPrimer, record, passToImitator, imitate, reveal, turnResult, passToRecorder, recap };
    })();
    const chainReveal = run(
      { ...home, micReady: true },
      { type: 'START_GAME', settings: { format: 'chain', mode: 'solo', players: [{ id: 'x', name: 'X' }, { id: 'y', name: 'Y' }, { id: 'z', name: 'Z' }], teams: [], rounds: 1 } },
      { type: 'ORIGINAL_RECORDED' },
      { type: 'PASS_CONFIRMED' },
      { type: 'IMITATION_RECORDED' },
      { type: 'PASS_CONFIRMED' },
      { type: 'IMITATION_RECORDED' },
    );
    return { ...classic, chainReveal };
  })();

  it('fixtures are in the expected phases', () => {
    for (const [phase, state] of Object.entries(phases)) expect(state.phase).toBe(phase);
  });

  for (const phase of Object.keys(ACCEPTED) as Phase[]) {
    it(`ignores out-of-phase actions in ${phase}`, () => {
      // micReady flag: MIC_READY is a no-op when already ready
      const state = phases[phase];
      for (const action of ALL_ACTIONS) {
        if (ACCEPTED[phase].includes(action.type)) continue;
        expect(gameReducer(state, action), `${phase} + ${action.type}`).toBe(state);
      }
    });
  }

  it('with limitListens, caps listens at MAX_LISTENS and keeps them across retakes', () => {
    const limited: GameState = {
      ...phases.imitate,
      settings: { ...phases.imitate.settings!, limitListens: true },
    };
    const s = run(limited, { type: 'LISTEN_USED' }, { type: 'LISTEN_USED' }, { type: 'LISTEN_USED' });
    expect(s.turns[0].listensUsed).toBe(3);
    expect(gameReducer(s, { type: 'LISTEN_USED' })).toBe(s);
  });

  it('by default listens are unlimited and only counted (P26)', () => {
    const s = run(
      phases.imitate,
      { type: 'LISTEN_USED' },
      { type: 'LISTEN_USED' },
      { type: 'LISTEN_USED' },
      { type: 'LISTEN_USED' },
      { type: 'LISTEN_USED' },
    );
    expect(s.settings?.limitListens).toBeUndefined();
    expect(s.turns[0].listensUsed).toBe(5);
  });

  it('SET_PROMPT with no text clears the prompt', () => {
    const s = run(phases.record, { type: 'SET_PROMPT', text: 'x' }, { type: 'SET_PROMPT' });
    expect(s.turns[0].promptText).toBeUndefined();
  });

  it('QUIT goes home and drops the game', () => {
    const s = run(phases.imitate, { type: 'QUIT' });
    expect(s).toMatchObject({ phase: 'home', settings: null, turns: [], currentTurn: 0 });
    expect(s.lastSettings).toEqual(solo2);
  });
});

describe('gameReducer: MIC_LOST resume', () => {
  const record = run(initialState, { type: 'QUICK_PLAY' }, { type: 'MIC_READY' });

  it('from record → micPrimer → back to record', () => {
    let s = run(record, { type: 'MIC_LOST' });
    expect(s).toMatchObject({ phase: 'micPrimer', micReady: false });
    s = run(s, { type: 'MIC_READY' });
    expect(s).toMatchObject({ phase: 'record', micReady: true, currentTurn: 0 });
  });

  it('from imitate → micPrimer → back to imitate, keeping listens', () => {
    let s = run(record, { type: 'ORIGINAL_RECORDED' }, { type: 'PASS_CONFIRMED' }, { type: 'LISTEN_USED' });
    s = run(s, { type: 'MIC_LOST' });
    expect(s.phase).toBe('micPrimer');
    s = run(s, { type: 'MIC_READY' });
    expect(s.phase).toBe('imitate');
    expect(s.turns[0].listensUsed).toBe(1);
  });

  it('pass screens route through micPrimer when the mic is not ready', () => {
    const s = run(record, { type: 'ORIGINAL_RECORDED' });
    const noMic = { ...s, micReady: false };
    expect(run(noMic, { type: 'PASS_CONFIRMED' }).phase).toBe('micPrimer');
    expect(run(noMic, { type: 'PASS_CONFIRMED' }, { type: 'MIC_READY' }).phase).toBe('imitate');
  });
});

describe('gameReducer: PLAY_AGAIN / NEW_GAME', () => {
  const finish = (s: GameState) =>
    run(
      s,
      { type: 'ORIGINAL_RECORDED' },
      { type: 'PASS_CONFIRMED' },
      { type: 'LISTEN_USED' },
      { type: 'IMITATION_RECORDED' },
      { type: 'JUDGE', verdict: 'correct' },
      { type: 'NEXT_TURN' },
    );
  let recap = run({ ...initialState, micReady: true }, { type: 'OPEN_SETUP' }, { type: 'START_GAME', settings: solo2 });
  recap = finish(recap);
  recap = run(recap, { type: 'PASS_CONFIRMED' });
  recap = finish(recap);

  it('reaches recap with points', () => {
    expect(recap.phase).toBe('recap');
    expect(getScores(recap).some((r) => r.points > 0)).toBe(true);
  });

  it('PLAY_AGAIN resets scores and gameId, same settings', () => {
    const s = run(recap, { type: 'PLAY_AGAIN' });
    expect(s.phase).toBe('passToRecorder');
    expect(s.gameId).not.toBe(recap.gameId);
    expect(s.currentTurn).toBe(0);
    expect(s.settings).toBe(recap.settings);
    expect(s.turns.every((t) => !t.verdict && !t.hasOriginal && t.listensUsed === 0)).toBe(true);
    expect(getScores(s).every((r) => r.points === 0)).toBe(true);
  });

  it('NEW_GAME → setup, keeping lastSettings', () => {
    const s = run(recap, { type: 'NEW_GAME' });
    expect(s).toMatchObject({ phase: 'setup', settings: null, turns: [] });
    expect(s.lastSettings).toEqual(solo2);
  });
});

describe('gameReducer: hydration', () => {
  it('fills lastSettings once, never overwriting a fresher value', () => {
    const s = gameReducer(initialState, { type: 'HYDRATE_LAST_SETTINGS', settings: solo2 });
    expect(s.lastSettings).toBe(solo2);
    const fresher = run(initialState, { type: 'QUICK_PLAY' });
    expect(gameReducer(fresher, { type: 'HYDRATE_LAST_SETTINGS', settings: solo2 })).toBe(fresher);
  });

  it('nextGameId increments', () => {
    expect(nextGameId('game-0')).toBe('game-1');
    expect(nextGameId('game-41')).toBe('game-42');
  });
});

describe('gameReducer: Chain', () => {
  const chainOf = (n: number): GameSettings => ({
    format: 'chain',
    mode: 'solo',
    players: Array.from({ length: n }, (_, i) => ({ id: `c${i}`, name: `C${i}` })),
    teams: [],
    rounds: 1,
  });

  /** Walks a whole chain from setup, recording each phase entered. */
  const walk = (n: number) => {
    let s = run(initialState, { type: 'OPEN_SETUP' }, { type: 'START_GAME', settings: chainOf(n) });
    const seen: Array<[Phase, number]> = [[s.phase, s.currentTurn]];
    const step = (a: EngineAction) => {
      s = gameReducer(s, a);
      seen.push([s.phase, s.currentTurn]);
    };
    step({ type: 'MIC_READY' });
    step({ type: 'ORIGINAL_RECORDED' });
    for (let k = 0; k < n - 1; k++) {
      step({ type: 'PASS_CONFIRMED' });
      step({ type: 'LISTEN_USED' });
      step({ type: 'IMITATION_RECORDED' });
    }
    return { s, seen };
  };

  for (const n of [3, 8]) {
    it(`full walk, N = ${n}: one hop per link, ends in chainReveal`, () => {
      const { s, seen } = walk(n);
      const expected: Array<[Phase, number]> = [['micPrimer', 0], ['record', 0], ['passToImitator', 0]];
      for (let k = 0; k < n - 1; k++) {
        expected.push(['imitate', k], ['imitate', k]);
        expected.push(k < n - 2 ? ['passToImitator', k + 1] : ['chainReveal', k]);
      }
      expect(seen).toEqual(expected);
      expect(s.turns).toHaveLength(n - 1);
      expect(s.currentTurn).toBe(n - 2);
      expect(s.turns.every((t) => t.hasImitation && t.listensUsed === 1 && !t.verdict)).toBe(true);
      expect(s.turns[0].hasOriginal).toBe(true);
      expect(s.turns.slice(1).every((t) => !t.hasOriginal)).toBe(true);
      expect(s.selectedFormat).toBe('chain');
      expect(s.lastChainSettings).toEqual(chainOf(n));
      expect(s.lastSettings).toBeNull();
      expect(getScores(s).every((r) => r.points === 0)).toBe(true);
    });
  }

  it('ignores invalid Chain settings (2 players)', () => {
    const setup = run(initialState, { type: 'OPEN_SETUP' });
    expect(run(setup, { type: 'START_GAME', settings: chainOf(2) })).toBe(setup);
  });

  it('JUDGE and NEXT_TURN are never valid during a chain', () => {
    const { s } = walk(3);
    expect(gameReducer(s, { type: 'JUDGE', verdict: 'correct' })).toBe(s);
    expect(gameReducer(s, { type: 'NEXT_TURN' })).toBe(s);
  });

  describe('MIC_LOST + MIC_READY', () => {
    const record = run({ ...initialState, micReady: true }, { type: 'START_GAME', settings: chainOf(4) });

    it('hop 0 before recording → record', () => {
      const s = run(record, { type: 'MIC_LOST' }, { type: 'MIC_READY' });
      expect(s).toMatchObject({ phase: 'record', currentTurn: 0, micReady: true });
    });

    it('hop 0 after recording → imitate, keeping listens', () => {
      let s = run(record, { type: 'ORIGINAL_RECORDED' }, { type: 'PASS_CONFIRMED' }, { type: 'LISTEN_USED' });
      s = run(s, { type: 'MIC_LOST' });
      expect(s.phase).toBe('micPrimer');
      s = run(s, { type: 'MIC_READY' });
      expect(s).toMatchObject({ phase: 'imitate', currentTurn: 0 });
      expect(s.turns[0].listensUsed).toBe(1);
    });

    it('hop ≥ 1 always resumes to imitate (no original of its own)', () => {
      let s = run(record, { type: 'ORIGINAL_RECORDED' }, { type: 'PASS_CONFIRMED' }, { type: 'IMITATION_RECORDED' });
      s = run(s, { type: 'PASS_CONFIRMED' }, { type: 'LISTEN_USED' }, { type: 'MIC_LOST' });
      expect(s).toMatchObject({ phase: 'micPrimer', currentTurn: 1 });
      s = run(s, { type: 'MIC_READY' });
      expect(s).toMatchObject({ phase: 'imitate', currentTurn: 1 });
      expect(s.turns[1].listensUsed).toBe(1);
    });

    it('pass screen with mic not ready routes through micPrimer to imitate on hop ≥ 1', () => {
      const s = run(record, { type: 'ORIGINAL_RECORDED' }, { type: 'PASS_CONFIRMED' }, { type: 'IMITATION_RECORDED' });
      const noMic = { ...s, micReady: false };
      expect(run(noMic, { type: 'PASS_CONFIRMED' }, { type: 'MIC_READY' })).toMatchObject({
        phase: 'imitate',
        currentTurn: 1,
      });
    });
  });

  it('with limitListens, caps listens per hop; each hop starts at 0', () => {
    let s = run(
      { ...initialState, micReady: true },
      { type: 'START_GAME', settings: { ...chainOf(3), limitListens: true } },
      { type: 'ORIGINAL_RECORDED' },
      { type: 'PASS_CONFIRMED' },
    );
    s = run(s, { type: 'LISTEN_USED' }, { type: 'LISTEN_USED' }, { type: 'LISTEN_USED' });
    expect(gameReducer(s, { type: 'LISTEN_USED' })).toBe(s);
    s = run(s, { type: 'IMITATION_RECORDED' }, { type: 'PASS_CONFIRMED' });
    expect(s.turns[1].listensUsed).toBe(0);
    s = run(s, { type: 'LISTEN_USED' }, { type: 'LISTEN_USED' }, { type: 'LISTEN_USED' }, { type: 'LISTEN_USED' });
    expect(s.turns.map((t) => t.listensUsed)).toEqual([3, 3]);
  });

  it('PLAY_AGAIN rotates the starter, starts at passToRecorder, writes lastChainSettings', () => {
    const { s: reveal } = walk(3);
    const s = run(reveal, { type: 'PLAY_AGAIN' });
    expect(s.phase).toBe('passToRecorder');
    expect(s.gameId).toBe(nextGameId(reveal.gameId));
    expect(s.currentTurn).toBe(0);
    expect(s.settings?.players.map((p) => p.id)).toEqual(['c1', 'c2', 'c0']);
    expect(s.lastChainSettings).toBe(s.settings);
    expect(s.turns.map((t) => [t.recorderId, t.imitatorId])).toEqual([
      ['c1', 'c2'],
      ['c2', 'c0'],
    ]);
    expect(s.turns.every((t) => !t.hasOriginal && !t.hasImitation && t.listensUsed === 0)).toBe(true);
    expect(run(s, { type: 'PASS_CONFIRMED' }).phase).toBe('record');
  });

  it('NEW_GAME → setup with Chain still selected; QUIT keeps the format', () => {
    const { s: reveal } = walk(3);
    expect(run(reveal, { type: 'NEW_GAME' })).toMatchObject({
      phase: 'setup',
      settings: null,
      turns: [],
      selectedFormat: 'chain',
    });
    expect(run(reveal, { type: 'QUIT' })).toMatchObject({ phase: 'home', settings: null, selectedFormat: 'chain' });
  });

  it('SELECT_FORMAT works on home only and is a no-op when unchanged', () => {
    const s = run(initialState, { type: 'SELECT_FORMAT', format: 'chain' });
    expect(s).toMatchObject({ phase: 'home', selectedFormat: 'chain' });
    expect(gameReducer(s, { type: 'SELECT_FORMAT', format: 'chain' })).toBe(s);
    expect(run(s, { type: 'SELECT_FORMAT', format: 'classic' }).selectedFormat).toBe('classic');
    for (const phase of Object.keys(ACCEPTED) as Phase[]) {
      if (phase === 'home') continue;
      const other = { ...initialState, phase };
      expect(gameReducer(other, { type: 'SELECT_FORMAT', format: 'chain' }), phase).toBe(other);
    }
  });

  it('HYDRATE_CHAIN fills empty values only', () => {
    const stored = chainOf(5);
    const s = gameReducer(initialState, { type: 'HYDRATE_CHAIN', settings: stored, format: 'chain' });
    expect(s).toMatchObject({ lastChainSettings: stored, selectedFormat: 'chain' });
    expect(gameReducer(initialState, { type: 'HYDRATE_CHAIN', settings: null, format: null })).toBe(initialState);

    const picked = run(initialState, { type: 'SELECT_FORMAT', format: 'classic' });
    const h = gameReducer(picked, { type: 'HYDRATE_CHAIN', settings: stored, format: 'chain' });
    expect(h).toMatchObject({ selectedFormat: 'classic', lastChainSettings: stored });

    const { s: fresher } = walk(3);
    expect(gameReducer(fresher, { type: 'HYDRATE_CHAIN', settings: stored, format: 'classic' })).toBe(fresher);
  });

  it('Classic START_GAME leaves lastChainSettings alone and selects classic', () => {
    const { s: chainDone } = walk(3);
    const home = run(chainDone, { type: 'QUIT' });
    const s = run(home, { type: 'QUICK_PLAY' });
    expect(s.lastChainSettings).toBe(home.lastChainSettings);
    expect(s.selectedFormat).toBe('classic');
    expect(s.lastSettings?.format).toBeUndefined();
    const t = run(home, { type: 'OPEN_SETUP' }, { type: 'START_GAME', settings: solo2 });
    expect(t.lastChainSettings).toBe(home.lastChainSettings);
    expect(t.lastSettings).toEqual(solo2);
  });
});
