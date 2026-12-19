/**
 * Which remote-play screen to show (work package R5). Pure: the server's view plus a few things
 * this page remembers go in, one screen comes out. No React, no browser APIs, no clock.
 * Spec: docs/remote-play/PRD.md (Game loop, Cold open, Reveal, Serve back, Identity).
 *
 * Every visit has the same shape: hear how they did on yours, copy theirs, hear how you did,
 * send one back, tell them.
 */
import { isId, type GameView, type RoundView } from '../types';

export const DEFAULT_FRIEND_NAME = 'Your friend';

// ---------------------------------------------------------------------------------------------
// URL
// ---------------------------------------------------------------------------------------------

export type RemoteTarget =
  /** `/r`: start a new game. */
  | { kind: 'new' }
  /** `/r/<id>`: an existing game (which may turn out to be gone). */
  | { kind: 'game'; id: string }
  /** Anything else under `/r`: shown as an expired link. */
  | { kind: 'invalid' };

/** Read the game id from `window.location.pathname`. Trailing slashes are ignored. */
export function parseRemotePath(pathname: string): RemoteTarget {
  const parts = pathname.split('/').filter((part) => part.length > 0);
  if (parts[0] !== 'r') return { kind: 'invalid' };
  if (parts.length === 1) return { kind: 'new' };
  if (parts.length === 2 && isId(parts[1])) return { kind: 'game', id: parts[1] };
  return { kind: 'invalid' };
}

export function remotePath(gameId?: string): string {
  return gameId ? `/r/${gameId}` : '/r';
}

// ---------------------------------------------------------------------------------------------
// Screen decision
// ---------------------------------------------------------------------------------------------

export type ServeKind = 'reply' | 'another';

/** The part of `useRemoteGame`'s state the decision reads. */
export interface RouteState {
  status: 'loading' | 'ready' | 'gone' | 'error';
  view: GameView | null;
  displaced: boolean;
}

/** What this page (or this device) remembers on top of the server's view. */
export interface RouteFlags {
  /** Cold open: the visitor has heard the sound once on this page visit (CO2). */
  heard: boolean;
  /** Highest round of this player's own sound whose copy they have been shown on this device (RV2). */
  seenRound: number;
  /**
   * Round whose copier reveal is on screen and has been touched (or was just reached by sending).
   * It is held in place if a new sound arrives (SB4). Null when nothing is held.
   */
  revealing: number | null;
  /** The serve flow is open (owned by R4's `ServeFlow`, which protects itself under SB4). */
  serving: ServeKind | null;
  /** Round this player sent during this page visit, for the "Sent, now tell them" state. */
  freshRound: number | null;
}

export type Decision =
  | { screen: 'loading' }
  | { screen: 'error' }
  /** Expired, deleted or never existed (L3). */
  | { screen: 'expired' }
  /** This browser held a seat that has moved to another browser (ID4). */
  | { screen: 'displaced' }
  /** No seat here and the game has two players (ID4). */
  | { screen: 'seat-picker' }
  /** Invited friend, before the first listen (CO1). */
  | { screen: 'cold-open'; round: RoundView }
  /** Listen to the reversed sound and record a copy (CO2 to CO5). */
  | { screen: 'copy'; round: RoundView }
  /** The copier's own reveal (RV1). `newSound`: a sound to copy arrived while it was open (SB4). */
  | { screen: 'copier-reveal'; round: RoundView; newSound: boolean }
  /** "Ben had a go at yours." (RV2). */
  | { screen: 'sender-reveal'; round: RoundView }
  /** No sound in play and this player did not just copy (SB2). */
  | { screen: 'stall' }
  /** This player's sound is in play. */
  | { screen: 'waiting'; fresh: boolean }
  /** Recording the next sound. */
  | { screen: 'serve'; kind: ServeKind };

export type RemoteScreen = Decision['screen'];

function roundOf(view: GameView, n: number): RoundView | undefined {
  return view.rounds.find((round) => round.n === n);
}

/** The newest copy of one of this player's sounds that this device has not shown them yet. */
function unseenCopy(view: GameView, seenRound: number): RoundView | undefined {
  let found: RoundView | undefined;
  for (const round of view.rounds) {
    if (round.sender !== view.you || !round.attempt || round.n <= seenRound) continue;
    if (!found || round.n > found.n) found = round;
  }
  return found;
}

/** The decision for a seated player with nothing held and no serve flow open. */
function decideSeated(view: GameView, flags: RouteFlags): Decision {
  // RV2: the copy of your sound always comes before anything else, and before any new sound to copy.
  const unseen = unseenCopy(view, flags.seenRound);
  if (unseen) return { screen: 'sender-reveal', round: unseen };

  const latest = roundOf(view, view.round);
  if (!latest) return { screen: 'error' };

  if (view.phase === 'copy') {
    if (view.toCopy === view.you) {
      return latest.sender === view.you ? { screen: 'error' } : { screen: 'copy', round: latest };
    }
    return { screen: 'waiting', fresh: flags.freshRound === latest.n && latest.sender === view.you };
  }

  // phase 'open': the newest round has been copied and nothing is in play.
  if (!latest.attempt) return { screen: 'error' };
  if (latest.sender === view.you) return { screen: 'stall' };
  return { screen: 'copier-reveal', round: latest, newSound: false };
}

/** Screens a held copier reveal may stay in front of. Terminal and seat screens always win. */
const HOLDABLE: ReadonlySet<RemoteScreen> = new Set<RemoteScreen>(['copy', 'copier-reveal', 'sender-reveal']);

export function decideScreen(state: RouteState, flags: RouteFlags): Decision {
  if (state.status === 'gone') return { screen: 'expired' };
  if (state.status === 'error') return { screen: 'error' };
  const view = state.view;
  if (state.status === 'loading' || !view) return { screen: 'loading' };

  if (view.you === null) {
    if (state.displaced) return { screen: 'displaced' };
    if (!view.seat2Open) return { screen: 'seat-picker' };
    // The second seat is free: this is the invite. It is claimed by a copy, never by looking.
    const latest = roundOf(view, view.round);
    if (!latest || latest.attempt || view.phase !== 'copy') return { screen: 'error' };
    return flags.heard ? { screen: 'copy', round: latest } : { screen: 'cold-open', round: latest };
  }

  if (flags.serving) return { screen: 'serve', kind: flags.serving };

  const live = decideSeated(view, flags);

  if (flags.revealing !== null && HOLDABLE.has(live.screen)) {
    const held = roundOf(view, flags.revealing);
    if (held && held.attempt && held.sender !== view.you) {
      return { screen: 'copier-reveal', round: held, newSound: live.screen === 'copy' };
    }
  }
  return live;
}

// ---------------------------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------------------------

/** L2: time left in whole days and soft words. No countdowns. */
export function keepsFor(daysLeft: number): string {
  const days = Number.isFinite(daysLeft) ? Math.max(1, Math.ceil(daysLeft)) : 1;
  return days === 1 ? 'Keeps for 1 day' : `Keeps for ${days} days`;
}

/** Friendly copy for a send that was not accepted. Null when there is nothing to say. */
export function sendProblem(error: string): string | null {
  switch (error) {
    case 'busy':
      return null;
    case 'network':
    case 'unavailable':
    case 'bad-response':
      return 'Couldn’t send. Check your connection and try again.';
    case 'bad-clip':
    case 'too-large':
      return 'That take didn’t work. Record another.';
    case 'rate-limited':
      return 'Too many tries. Wait a minute, then send again.';
    default:
      return 'This game moved on. Have another listen.';
  }
}

/** Friendly copy for a seat move that was refused. */
export function seatProblem(error: string): string | null {
  switch (error) {
    case 'busy':
      return null;
    case 'rate-limited':
      return 'That seat has moved too often today. Try again tomorrow.';
    case 'holds-other-seat':
      return 'This browser is already the other player.';
    case 'seat-open':
      return 'Nobody has answered yet, so that seat is still free.';
    case 'network':
    case 'unavailable':
    case 'bad-response':
      return 'Couldn’t do that. Check your connection and try again.';
    default:
      return 'Couldn’t do that. Try again.';
  }
}

/** Labels for the two "That's me" buttons (ID4). Names are used only when they tell the two apart. */
export function seatLabels(names: GameView['names']): [string, string] {
  const first = names[1];
  const second = names[2];
  if (first && second && first !== second) return [`I’m ${first}`, `I’m ${second}`];
  return ['I started this game', 'I answered it'];
}

/** "This game is between Ana and Ben." */
export function betweenLine(names: GameView['names']): string {
  const first = names[1];
  const second = names[2];
  if (first && second) return `This game is between ${first} and ${second}.`;
  if (first) return `This game is between ${first} and a friend.`;
  if (second) return `This game is between ${second} and a friend.`;
  return 'This game is between two other players.';
}
