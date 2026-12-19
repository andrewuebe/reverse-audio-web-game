/**
 * Words for the sender-side screens of Back & Forth (serve, send, waiting). Pure: no React, no DOM.
 */
import type { RecorderErrorReason } from '@/audio';
import type { ActionErrorCode } from '@/remote/client';

export type ServeKind = 'new' | 'reply' | 'another';

/** The other player's name as plain text, or the PRD default (RV5). */
export function friendLabel(name: string | null | undefined, capital = false): string {
  const cleaned = typeof name === 'string' ? name.trim() : '';
  if (cleaned) return cleaned;
  return capital ? 'Your friend' : 'your friend';
}

/** L2: time left in whole days and soft words. No countdown. Empty when unknown. */
export function keepsFor(daysLeft: number | null | undefined): string {
  if (typeof daysLeft !== 'number' || !Number.isFinite(daysLeft)) return '';
  const days = Math.ceil(daysLeft);
  if (days <= 1) return 'Keeps for a day.';
  return `Keeps for ${days} days.`;
}

/** Friendly copy for a bad take. Mic failures are handled by the mic help screen instead. */
export function recordingProblem(reason: RecorderErrorReason | null): string | null {
  switch (reason) {
    case 'too-short':
      return 'Hold the button while you talk';
    case 'silent':
      return 'Couldn’t hear you, get closer';
    case 'error':
      return 'Oops, lost that take. Try again!';
    default:
      return null;
  }
}

export interface ServeCopy {
  /** Small line above the record screen's title. */
  kicker: string;
  /** Under the record screen's title. `{friend}` is filled in by `friendLabel`. */
  recordHint: string;
  sendTitle: string;
  sendHint: string;
}

/** SB1 (`reply`) and SB2 (`another`) differ from a first serve only in these lines. */
export function serveCopy(kind: ServeKind, friendName: string | null | undefined): ServeCopy {
  const friend = friendLabel(friendName, true);
  switch (kind) {
    case 'reply':
      return {
        kicker: 'Your turn to send',
        recordHint: `Up to 5 seconds. ${friend} hears it backwards.`,
        sendTitle: 'Send one back',
        sendHint: `${friend} hears it backwards and tries to copy it.`,
      };
    case 'another':
      return {
        kicker: 'Send another',
        recordHint: `Up to 5 seconds. Keep it going for ${friendLabel(friendName)}.`,
        sendTitle: 'Send another',
        sendHint: `${friend} hears it backwards and tries to copy it.`,
      };
    default:
      return {
        kicker: 'Back & Forth',
        recordHint: 'Up to 5 seconds. Your friend hears it backwards.',
        sendTitle: 'Ready to send?',
        sendHint: 'Your friend hears it backwards and tries to copy it.',
      };
  }
}

/** SB3: the other player's sound was accepted first. */
export function servedFirstLine(friendName: string | null | undefined): string {
  return `${friendLabel(friendName, true)} just sent one. Copy theirs first.`;
}

export interface SendProblem {
  text: string;
  /**
   * `retry`: the same take can be sent again. `retake`: this recording will never be accepted.
   * `leave`: the game is no longer waiting for a sound from this player; go back to the game.
   */
  action: 'retry' | 'retake' | 'leave';
}

/** Plain words for a failed send. `served-first` is not here: it has its own screen. */
export function sendProblem(error: ActionErrorCode, kind: ServeKind): SendProblem {
  switch (error) {
    case 'network':
      return { text: 'Couldn’t send. Check your connection and try again.', action: 'retry' };
    case 'rate-limited':
      return { text: 'Too many sends just now. Wait a minute, then try again.', action: 'retry' };
    case 'busy':
    case 'not-ready':
      return { text: 'Not quite ready. Try again in a moment.', action: 'retry' };
    case 'bad-clip':
    case 'too-large':
      return { text: 'That recording didn’t come out right. Record it again.', action: 'retake' };
    case 'gone':
    case 'stale':
    case 'not-a-player':
    case 'own-sound':
    case 'served-first':
      // A new game has nothing to go back to, so these can only mean "try again" there.
      return kind === 'new'
        ? { text: 'That didn’t send. Try again.', action: 'retry' }
        : { text: 'This game has moved on without this sound.', action: 'leave' };
    default:
      return { text: 'Something went wrong on our side. Try again.', action: 'retry' };
  }
}
