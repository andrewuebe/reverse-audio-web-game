/**
 * Back & Forth: the messages a player sends through their own share sheet, and the share and
 * copy helpers (PRD SV4, SV5, RV6). The app sends nothing itself.
 *
 * Pure apart from `browserShareEnv()`, which is the only place that looks at `navigator`, and
 * only when called. Everything else takes its inputs, so it runs in tests without a DOM.
 */
import type { GameView } from '../types';

/** SV4: the first invite. */
export const INVITE_MESSAGE = 'I recorded something backwards. Bet you can’t work out what I said.';
/** RV6: the copier sending one back, with no typed guess. */
export const REPLY_MESSAGE = 'Hear how I did, then it’s your turn.';
/** SB2: the same player sending again because the other never sent one back. */
export const ANOTHER_MESSAGE = 'I sent you another backwards sound. Your turn.';
/** SV5: reminders. The first is plain; repeats are lighter. */
export const REMINDER_MESSAGES: readonly string[] = [
  'Your backwards sound is still waiting for you.',
  'Just a nudge. That backwards sound is still here.',
  'No rush. It’s still here when you want it.',
];

const MAX_GUESS_IN_MESSAGE = 80;

export type WaitingMessageKind = 'invite' | 'reply' | 'another';

export interface ShareMessage {
  text: string;
  url: string;
}

export type ShareOutcome =
  /** The share sheet was opened and the browser reported the share as done. */
  | 'shared'
  /** The link is on the clipboard. */
  | 'copied'
  /** The player closed the share sheet. Not an error. */
  | 'cancelled'
  /** Neither sharing nor copying worked; show the link so it can be copied by hand. */
  | 'failed';

/** What sharing needs from the browser. Either may be missing. */
export interface ShareEnv {
  share?: (data: { text: string; url: string }) => Promise<void>;
  writeText?: (text: string) => Promise<void>;
}

/** The one link of a game: invite, reminder and bookmark (PRD ID1). */
export function gameLink(origin: string, gameId: string): string {
  return `${origin.replace(/\/+$/, '')}/r/${gameId}`;
}

/** One line of plain text: control characters dropped, spaces collapsed, length capped. */
function tidyGuess(guess: string | null | undefined): string {
  if (typeof guess !== 'string') return '';
  const flat = Array.from(guess)
    .map((ch) => ((ch.codePointAt(0) ?? 0) < 32 || ch === '\u007f' ? ' ' : ch))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(flat).slice(0, MAX_GUESS_IN_MESSAGE).join('').trim();
}

/** RV6: "I guessed 'purple banana'. Hear how I did, then it's your turn." The guess is optional. */
export function replyMessage(guess?: string | null): string {
  const said = tidyGuess(guess);
  return said ? `I guessed ‘${said}’. ${REPLY_MESSAGE}` : REPLY_MESSAGE;
}

/** `timesReminded` is how many reminders this player has already sent for the sound in play. */
export function reminderMessage(timesReminded: number): string {
  const last = REMINDER_MESSAGES.length - 1;
  const index = Number.isFinite(timesReminded) ? Math.max(0, Math.min(last, Math.floor(timesReminded))) : 0;
  return REMINDER_MESSAGES[index];
}

/**
 * Which message goes with the sound this player has in play: the first invite, a reply (this
 * player copied the round before), or another serve (this player also sent the round before).
 */
export function waitingMessageKind(view: Pick<GameView, 'round' | 'rounds' | 'you'>): WaitingMessageKind {
  if (view.round <= 1) return 'invite';
  const previous = view.rounds.find((round) => round.n === view.round - 1);
  if (previous && view.you !== null && previous.sender !== view.you) return 'reply';
  return 'another';
}

/** The round whose typed guess belongs in this player's reply, or null when there is none. */
export function guessRoundFor(view: Pick<GameView, 'round' | 'rounds' | 'you'>): number | null {
  return waitingMessageKind(view) === 'reply' ? view.round - 1 : null;
}

/** The message for the sound this player has just sent. `guess` is only used for a reply. */
export function waitingMessage(view: Pick<GameView, 'round' | 'rounds' | 'you'>, guess?: string | null): string {
  switch (waitingMessageKind(view)) {
    case 'invite':
      return INVITE_MESSAGE;
    case 'reply':
      return replyMessage(guess);
    default:
      return ANOTHER_MESSAGE;
  }
}

function errorName(err: unknown): string {
  return typeof err === 'object' && err !== null && 'name' in err ? String((err as { name: unknown }).name) : '';
}

/** The browser's share sheet and clipboard, if it has them. Call from an event handler. */
export function browserShareEnv(): ShareEnv {
  if (typeof navigator === 'undefined') return {};
  const env: ShareEnv = {};
  if (typeof navigator.share === 'function') env.share = (data) => navigator.share(data);
  const clipboard = navigator.clipboard;
  if (clipboard && typeof clipboard.writeText === 'function') env.writeText = (text) => clipboard.writeText(text);
  return env;
}

/** True when the system share sheet exists. */
export function canShare(env: ShareEnv): boolean {
  return typeof env.share === 'function';
}

/** Copy the link alone (a typed guess is not carried: PRD RV6). Never throws. */
export async function copyLink(url: string, env: ShareEnv): Promise<ShareOutcome> {
  if (!env.writeText) return 'failed';
  try {
    await env.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/**
 * Open the system share sheet with the message and the link. Without a share sheet, or when it
 * refuses (for example the tap was too long ago), the link is copied instead. Never throws.
 * Call it straight from the tap, with nothing awaited before it.
 */
export async function shareLink(message: ShareMessage, env: ShareEnv): Promise<ShareOutcome> {
  if (env.share) {
    try {
      await env.share({ text: message.text, url: message.url });
      return 'shared';
    } catch (err) {
      if (errorName(err) === 'AbortError') return 'cancelled';
    }
  }
  return copyLink(message.url, env);
}
