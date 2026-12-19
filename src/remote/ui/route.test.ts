import { describe, expect, it } from 'vitest';
import type { GameView, RoundView, Seat } from '../types';
import {
  betweenLine,
  decideScreen,
  keepsFor,
  parseRemotePath,
  remotePath,
  seatLabels,
  seatProblem,
  sendProblem,
  type Decision,
  type RouteFlags,
  type RouteState,
} from './route';

const ID = 'AAAAAAAAAAAAAAAAAAAAAA';

const NO_FLAGS: RouteFlags = { heard: false, seenRound: 0, revealing: null, serving: null, freshRound: null };

function round(n: number, sender: Seat, copied: boolean): RoundView {
  const r: RoundView = { n, sender, original: `orig-${n}`, sentAt: n * 1000 };
  if (copied) {
    r.attempt = `copy-${n}`;
    r.attemptAt = n * 1000 + 500;
  }
  return r;
}

function view(patch: Partial<GameView> & { rounds: RoundView[] }): GameView {
  const latest = patch.rounds[patch.rounds.length - 1];
  const phase = latest && !latest.attempt ? 'copy' : 'open';
  return {
    id: ID,
    v: 1,
    you: 1,
    phase,
    round: latest?.n ?? 1,
    seat2Open: false,
    names: { 1: 'Ana', 2: 'Ben' },
    toCopy: phase === 'copy' && latest ? (latest.sender === 1 ? 2 : 1) : null,
    expiresAt: 0,
    daysLeft: 2,
    ...patch,
  };
}

function ready(v: GameView, displaced = false): RouteState {
  return { status: 'ready', view: v, displaced };
}

function decide(v: GameView, flags: Partial<RouteFlags> = {}, displaced = false): Decision {
  return decideScreen(ready(v, displaced), { ...NO_FLAGS, ...flags });
}

describe('parseRemotePath', () => {
  it('reads /r as a new game', () => {
    expect(parseRemotePath('/r')).toEqual({ kind: 'new' });
    expect(parseRemotePath('/r/')).toEqual({ kind: 'new' });
  });

  it('reads a well-formed id', () => {
    expect(parseRemotePath(`/r/${ID}`)).toEqual({ kind: 'game', id: ID });
    expect(parseRemotePath(`/r/${ID}/`)).toEqual({ kind: 'game', id: ID });
  });

  it('treats anything else as invalid', () => {
    expect(parseRemotePath('/r/short')).toEqual({ kind: 'invalid' });
    expect(parseRemotePath(`/r/${ID}x`)).toEqual({ kind: 'invalid' });
    expect(parseRemotePath(`/r/${ID}/extra`)).toEqual({ kind: 'invalid' });
    expect(parseRemotePath(`/r/${ID.slice(0, 21)}!`)).toEqual({ kind: 'invalid' });
    expect(parseRemotePath('/rules')).toEqual({ kind: 'invalid' });
    expect(parseRemotePath('/')).toEqual({ kind: 'invalid' });
  });

  it('round-trips with remotePath', () => {
    expect(remotePath()).toBe('/r');
    expect(parseRemotePath(remotePath(ID))).toEqual({ kind: 'game', id: ID });
  });
});

describe('decideScreen: status', () => {
  it('shows loading until a view arrives', () => {
    expect(decideScreen({ status: 'loading', view: null, displaced: false }, NO_FLAGS)).toEqual({ screen: 'loading' });
    expect(decideScreen({ status: 'ready', view: null, displaced: false }, NO_FLAGS)).toEqual({ screen: 'loading' });
  });

  it('shows the error and expired screens', () => {
    expect(decideScreen({ status: 'error', view: null, displaced: false }, NO_FLAGS)).toEqual({ screen: 'error' });
    expect(decideScreen({ status: 'gone', view: null, displaced: false }, NO_FLAGS)).toEqual({ screen: 'expired' });
  });

  it('lets gone win over every local flag', () => {
    const flags: RouteFlags = { heard: true, seenRound: 3, revealing: 2, serving: 'reply', freshRound: 3 };
    expect(decideScreen({ status: 'gone', view: null, displaced: false }, flags)).toEqual({ screen: 'expired' });
  });
});

describe('decideScreen: a browser with no seat', () => {
  const invite = view({ you: null, seat2Open: true, names: { 1: 'Ana', 2: null }, rounds: [round(1, 1, false)] });

  it('opens the invite on the cold open, then the copy screen after the first listen', () => {
    expect(decide(invite)).toEqual({ screen: 'cold-open', round: invite.rounds[0] });
    expect(decide(invite, { heard: true })).toEqual({ screen: 'copy', round: invite.rounds[0] });
  });

  it('never opens a serve flow or a held reveal for a visitor', () => {
    expect(decide(invite, { serving: 'reply', revealing: 1 }).screen).toBe('cold-open');
  });

  it('shows the seat picker when the game is full', () => {
    const full = view({ you: null, rounds: [] });
    expect(decide(full)).toEqual({ screen: 'seat-picker' });
    expect(decide(full, { heard: true })).toEqual({ screen: 'seat-picker' });
  });

  it('shows displaced when this browser used to hold a seat', () => {
    expect(decide(view({ you: null, rounds: [] }), {}, true)).toEqual({ screen: 'displaced' });
    // Also while seat 2 is open: the sender's seat moved to another browser.
    expect(decide(invite, {}, true)).toEqual({ screen: 'displaced' });
  });

  it('reports an inconsistent invite as an error instead of guessing', () => {
    expect(decide(view({ you: null, seat2Open: true, rounds: [] })).screen).toBe('error');
  });
});

describe('decideScreen: the sender (seat 1)', () => {
  it('waits while their sound is in play, fresh only for a sound sent on this visit', () => {
    const v = view({ you: 1, seat2Open: true, rounds: [round(1, 1, false)] });
    expect(decide(v)).toEqual({ screen: 'waiting', fresh: false });
    expect(decide(v, { freshRound: 1 })).toEqual({ screen: 'waiting', fresh: true });
    expect(decide(v, { freshRound: 2 })).toEqual({ screen: 'waiting', fresh: false });
  });

  it('hears how the friend did before anything else (RV2), then sees the stall screen (SB2)', () => {
    const v = view({ you: 1, rounds: [round(1, 1, true)] });
    expect(decide(v)).toEqual({ screen: 'sender-reveal', round: v.rounds[0] });
    expect(decide(v, { seenRound: 1 })).toEqual({ screen: 'stall' });
  });

  it('hears how the friend did before the new sound to copy', () => {
    const v = view({ you: 1, rounds: [round(1, 1, true), round(2, 2, false)] });
    expect(decide(v)).toEqual({ screen: 'sender-reveal', round: v.rounds[0] });
    expect(decide(v, { seenRound: 1 })).toEqual({ screen: 'copy', round: v.rounds[1] });
  });

  it('opens the serve flow from the stall screen', () => {
    const v = view({ you: 1, rounds: [round(1, 1, true)] });
    expect(decide(v, { seenRound: 1, serving: 'another' })).toEqual({ screen: 'serve', kind: 'another' });
  });

  it('waits again after sending another, and later hears that copy too', () => {
    const sent = view({ you: 1, rounds: [round(1, 1, true), round(2, 1, false)] });
    expect(decide(sent, { seenRound: 1, freshRound: 2 })).toEqual({ screen: 'waiting', fresh: true });
    const copied = view({ you: 1, rounds: [round(2, 1, true)] });
    expect(decide(copied, { seenRound: 1 })).toEqual({ screen: 'sender-reveal', round: copied.rounds[0] });
  });

  it('shows only the newest unseen copy on a browser that has seen none', () => {
    const v = view({ you: 1, rounds: [round(1, 1, true), round(2, 1, true)] });
    expect(decide(v)).toEqual({ screen: 'sender-reveal', round: v.rounds[1] });
    expect(decide(v, { seenRound: 2 })).toEqual({ screen: 'stall' });
  });
});

describe('decideScreen: the copier', () => {
  it('copies the sound in play', () => {
    const v = view({ you: 2, rounds: [round(1, 1, false)] });
    expect(decide(v)).toEqual({ screen: 'copy', round: v.rounds[0] });
    // `heard` is a cold-open flag and changes nothing for a seated player.
    expect(decide(v, { heard: true })).toEqual({ screen: 'copy', round: v.rounds[0] });
  });

  it('gets their own reveal once the copy is in, also after a reload', () => {
    const v = view({ you: 2, rounds: [round(1, 1, true)] });
    expect(decide(v)).toEqual({ screen: 'copier-reveal', round: v.rounds[0], newSound: false });
    expect(decide(v, { revealing: 1 })).toEqual({ screen: 'copier-reveal', round: v.rounds[0], newSound: false });
  });

  it('sends one back (SB1), then waits', () => {
    const open = view({ you: 2, rounds: [round(1, 1, true)] });
    expect(decide(open, { revealing: 1, serving: 'reply' })).toEqual({ screen: 'serve', kind: 'reply' });
    const sent = view({ you: 2, rounds: [round(1, 1, true), round(2, 2, false)] });
    expect(decide(sent, { freshRound: 2 })).toEqual({ screen: 'waiting', fresh: true });
  });

  it('is not marked fresh when the friend served first (SB3)', () => {
    const lost = view({ you: 2, rounds: [round(1, 1, true), round(2, 1, false)] });
    expect(decide(lost, { freshRound: 2 })).toEqual({ screen: 'copy', round: lost.rounds[1] });
  });

  it('keeps a reveal in use on screen when a new sound arrives, with a banner (SB4)', () => {
    const v = view({ you: 2, rounds: [round(1, 1, true), round(2, 1, false)] });
    expect(decide(v, { revealing: 1 })).toEqual({ screen: 'copier-reveal', round: v.rounds[0], newSound: true });
    // Untouched, or dismissed through the banner: the new sound takes over.
    expect(decide(v)).toEqual({ screen: 'copy', round: v.rounds[1] });
  });

  it('drops a held reveal once its round is gone or was not theirs to copy', () => {
    const moved = view({ you: 2, rounds: [round(2, 1, true), round(3, 2, false)] });
    expect(decide(moved, { revealing: 1 })).toEqual({ screen: 'waiting', fresh: false });
    const own = view({ you: 2, rounds: [round(2, 2, true), round(3, 1, false)] });
    expect(decide(own, { revealing: 2, seenRound: 2 })).toEqual({ screen: 'copy', round: own.rounds[1] });
  });

  it('does not hold a reveal in front of waiting or stall', () => {
    const waiting = view({ you: 2, rounds: [round(1, 1, true), round(2, 2, false)] });
    expect(decide(waiting, { revealing: 1 })).toEqual({ screen: 'waiting', fresh: false });
  });

  it('a held reveal outranks an older unseen copy of their own sound', () => {
    const v = view({ you: 2, rounds: [round(2, 2, true), round(3, 1, true)] });
    expect(decide(v, { revealing: 3 })).toEqual({ screen: 'copier-reveal', round: v.rounds[1], newSound: false });
    expect(decide(v)).toEqual({ screen: 'sender-reveal', round: v.rounds[0] });
  });
});

describe('decideScreen: a full three-round game, both sides', () => {
  it('alternates reveal, copy, reveal, serve for each player', () => {
    // Round 1: Ana serves.
    const r1 = [round(1, 1, false)];
    expect(decide(view({ you: 1, seat2Open: true, rounds: r1 }), { freshRound: 1 }).screen).toBe('waiting');
    expect(decide(view({ you: null, seat2Open: true, rounds: r1 })).screen).toBe('cold-open');
    // Ben copies and replies with round 2.
    const r1done = [round(1, 1, true)];
    expect(decide(view({ you: 2, rounds: r1done }), { revealing: 1 }).screen).toBe('copier-reveal');
    const r2 = [round(1, 1, true), round(2, 2, false)];
    expect(decide(view({ you: 2, rounds: r2 }), { freshRound: 2 }).screen).toBe('waiting');
    // Ana returns: reveal of round 1, copy round 2, her own reveal, serve round 3.
    expect(decide(view({ you: 1, rounds: r2 })).screen).toBe('sender-reveal');
    expect(decide(view({ you: 1, rounds: r2 }), { seenRound: 1 }).screen).toBe('copy');
    const r2done = [round(2, 2, true)];
    expect(decide(view({ you: 1, rounds: r2done }), { seenRound: 1, revealing: 2 }).screen).toBe('copier-reveal');
    const r3 = [round(2, 2, true), round(3, 1, false)];
    expect(decide(view({ you: 1, rounds: r3 }), { seenRound: 1, freshRound: 3 }).screen).toBe('waiting');
    // Ben returns: reveal of round 2 before copying round 3.
    expect(decide(view({ you: 2, rounds: r3 })).screen).toBe('sender-reveal');
    expect(decide(view({ you: 2, rounds: r3 }), { seenRound: 2 }).screen).toBe('copy');
  });
});

describe('decideScreen: inconsistent views', () => {
  it('never asks a player to copy their own sound', () => {
    const v = view({ you: 1, toCopy: 1, rounds: [round(1, 1, false)] });
    expect(decide(v).screen).toBe('error');
  });

  it('needs the newest round to be in the view', () => {
    expect(decide(view({ you: 1, round: 4, rounds: [] })).screen).toBe('error');
    expect(decide(view({ you: 1, phase: 'open', toCopy: null, rounds: [round(1, 2, false)] })).screen).toBe('error');
  });
});

describe('copy helpers', () => {
  it('words the time left in whole days', () => {
    expect(keepsFor(1)).toBe('Keeps for 1 day');
    expect(keepsFor(2)).toBe('Keeps for 2 days');
    expect(keepsFor(7)).toBe('Keeps for 7 days');
    expect(keepsFor(0)).toBe('Keeps for 1 day');
    expect(keepsFor(Number.NaN)).toBe('Keeps for 1 day');
  });

  it('maps send failures to copy, and says nothing for busy', () => {
    expect(sendProblem('busy')).toBeNull();
    expect(sendProblem('network')).toMatch(/connection/);
    expect(sendProblem('bad-clip')).toMatch(/Record another/);
    expect(sendProblem('rate-limited')).toMatch(/Wait/);
    expect(sendProblem('stale')).toMatch(/moved on/);
  });

  it('maps seat failures to copy', () => {
    expect(seatProblem('busy')).toBeNull();
    expect(seatProblem('rate-limited')).toMatch(/tomorrow/);
    expect(seatProblem('holds-other-seat')).toMatch(/other player/);
    expect(seatProblem('network')).toMatch(/connection/);
    expect(seatProblem('anything')).toMatch(/Try again/);
  });

  it('labels seats by name only when the names tell them apart', () => {
    expect(seatLabels({ 1: 'Ana', 2: 'Ben' })).toEqual(['I’m Ana', 'I’m Ben']);
    expect(seatLabels({ 1: 'Ana', 2: 'Ana' })).toEqual(['I started this game', 'I answered it']);
    expect(seatLabels({ 1: 'Ana', 2: null })).toEqual(['I started this game', 'I answered it']);
  });

  it('says who the game is between', () => {
    expect(betweenLine({ 1: 'Ana', 2: 'Ben' })).toBe('This game is between Ana and Ben.');
    expect(betweenLine({ 1: 'Ana', 2: null })).toBe('This game is between Ana and a friend.');
    expect(betweenLine({ 1: null, 2: 'Ben' })).toBe('This game is between Ben and a friend.');
    expect(betweenLine({ 1: null, 2: null })).toBe('This game is between two other players.');
  });
});
