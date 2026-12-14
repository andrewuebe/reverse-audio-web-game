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

  it('caps listens at MAX_LISTENS and keeps them across retakes', () => {
    const s = run(
      phases.imitate,
      { type: 'LISTEN_USED' },
      { type: 'LISTEN_USED' },
      { type: 'LISTEN_USED' },
    );
    expect(s.turns[0].listensUsed).toBe(3);
    expect(gameReducer(s, { type: 'LISTEN_USED' })).toBe(s);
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
