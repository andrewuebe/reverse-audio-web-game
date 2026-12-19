'use client';

import { useState, useSyncExternalStore, type JSX } from 'react';
import Link from 'next/link';
import { ArrowLeftIcon, CheckIcon, ClockIcon, CopyIcon } from '@radix-ui/react-icons';
import { ShareIcon } from '@/components/recap/icons';
import { BigTitle, Button, Card, ICON_INLINE, Screen, Sheet, cx } from '@/components/ui';
import { useStoredGame, type UseRemoteGame } from '@/remote/client';
import {
  browserShareEnv,
  copyLink,
  gameLink,
  guessRoundFor,
  reminderMessage,
  shareLink,
  waitingMessage,
  type ShareOutcome,
} from '../share';
import { friendLabel, keepsFor } from './copy';
import { clearKeptTake } from './keptTake';

export interface WaitingScreenProps {
  gameId: string;
  game: UseRemoteGame;
  /** The player sent this sound during this page visit, so the friend has not been told yet. */
  fresh: boolean;
}

/** Reminders already sent per game during this page visit: repeats get lighter text (PRD SV5). */
const remindersSent = new Map<string, number>();

const noopSubscribe = () => () => {};
const hasShareSheet = () => typeof navigator.share === 'function';
// On the server and during hydration assume a phone: the share sheet is the common case.
const assumeShareSheet = () => true;

const HOME_LINK =
  '-ml-3 inline-flex min-h-12 items-center gap-2 rounded-button px-3 font-bold leading-none text-lead text-ink hover:bg-surface active:bg-surface';

/**
 * The sender's screen while their sound awaits the friend's copy (PRD SV3 to SV5, L2, L5).
 *
 * `fresh`: "Sent. Now tell <Friend>" with the share sheet as the one primary action. Otherwise
 * "Waiting for <Friend>" with Remind. The app sends nothing itself and cannot know whether a
 * share was completed; both always go through the player's own share sheet or clipboard.
 */
export function WaitingScreen({ gameId, game, fresh }: WaitingScreenProps): JSX.Element {
  const view = game.view;
  const stored = useStoredGame(gameId);
  const shareSheet = useSyncExternalStore(noopSubscribe, hasShareSheet, assumeShareSheet);
  const [outcome, setOutcome] = useState<ShareOutcome | null>(null);
  const [working, setWorking] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [endFailed, setEndFailed] = useState(false);

  const friend = friendLabel(game.friendName);
  const Friend = friendLabel(game.friendName, true);
  // "Remind Bartholomew" must not outgrow the button: long names get the neutral label.
  const remindLabel = game.friendName && Array.from(game.friendName).length <= 8 ? `Remind ${game.friendName}` : 'Send a reminder';

  // RV6: the typed guess for the round this player just copied never left this device; it rides
  // along in their own message.
  const guessRound = view ? guessRoundFor(view) : null;
  const guess = guessRound !== null ? stored?.guesses?.[String(guessRound)] : undefined;
  const firstMessage = view ? waitingMessage(view, guess) : '';
  const keeps = keepsFor(view?.daysLeft);
  const ending = game.busy === 'end';

  const link = () => gameLink(window.location.origin, gameId);

  /** Runs straight from the tap: nothing is awaited before the share sheet opens. */
  const share = () => {
    if (working) return;
    const url = link();
    let text = firstMessage;
    if (!fresh) {
      const sent = remindersSent.get(gameId) ?? 0;
      text = reminderMessage(sent);
    }
    setWorking(true);
    setOutcome(null);
    void shareLink({ text, url }, browserShareEnv()).then((result) => {
      if (!fresh && (result === 'shared' || result === 'copied')) {
        remindersSent.set(gameId, (remindersSent.get(gameId) ?? 0) + 1);
      }
      setOutcome(result);
      setWorking(false);
    });
  };

  const copy = () => {
    if (working) return;
    setWorking(true);
    setOutcome(null);
    void copyLink(link(), browserShareEnv()).then((result) => {
      setOutcome(result);
      setWorking(false);
    });
  };

  const endGame = async () => {
    setEndFailed(false);
    const result = await game.endGame();
    if (result.ok) {
      clearKeptTake(gameId);
      remindersSent.delete(gameId);
      // The game is now `gone`; the caller's router shows what comes next.
      setConfirmEnd(false);
    } else {
      setEndFailed(true);
    }
  };

  const feedback =
    outcome === 'shared'
      ? { tone: 'success' as const, text: 'Done. Their copy will show up here.' }
      : outcome === 'copied'
        ? { tone: 'success' as const, text: 'Link copied. Paste it in a chat.' }
        : outcome === 'failed'
          ? { tone: 'danger' as const, text: 'Couldn’t copy. Press and hold the link below to copy it.' }
          : null;

  const shareIcon = <ShareIcon className="size-7 short:size-6" />;
  const copyIcon = <CopyIcon className="size-7 short:size-6" />;

  return (
    <Screen
      fit
      top={
        <Link href="/" prefetch={false} className={HOME_LINK}>
          <ArrowLeftIcon aria-hidden="true" className="size-[1em] shrink-0" /> Home
        </Link>
      }
      bodyClassName="items-center text-center"
      actions={
        <>
          {shareSheet ? (
            <>
              <Button size="xl" block onClick={share} disabled={working} icon={shareIcon}>
                {fresh ? 'Share' : remindLabel}
              </Button>
              <Button variant="secondary" block onClick={copy} disabled={working} icon={<CopyIcon className="size-6" />}>
                Copy link
              </Button>
            </>
          ) : (
            <Button size="xl" block onClick={copy} disabled={working} icon={copyIcon}>
              Copy link
            </Button>
          )}
          <Button variant="ghost" size="md" block onClick={() => setConfirmEnd(true)} className="text-danger!">
            End game and delete
          </Button>
        </>
      }
    >
      <div className="my-auto flex w-full max-w-md flex-col items-center gap-5 py-2 short:gap-3 short:py-1">
        {fresh ? (
          <>
            <BigTitle
              kicker={
                <span className="inline-flex items-center gap-2">
                  <CheckIcon aria-hidden="true" className="size-[1.1em] shrink-0 text-success" />
                  Sent
                </span>
              }
              className="items-center short:gap-1"
            >
              Now tell {friend}
            </BigTitle>
            {firstMessage && (
              <Card tone="raised" className="w-full tiny:p-3">
                <p className="sr-only">Your message:</p>
                <p className="line-clamp-4 font-quote text-lead text-balance [overflow-wrap:anywhere]">“{firstMessage}”</p>
              </Card>
            )}
            <p className="text-body text-muted text-balance short:text-note">
              The link goes with it. {keeps}
            </p>
          </>
        ) : (
          <>
            <div
              aria-hidden="true"
              className="flex size-24 shrink-0 items-center justify-center rounded-full bg-stage text-[3rem] leading-none text-navy sticker short:size-18 short:text-[2.25rem]"
            >
              <ClockIcon className="size-[1em]" />
            </div>
            <BigTitle className="items-center">Waiting for {friend}</BigTitle>
            <p className="text-lead text-muted text-balance">
              {keeps ? `${keeps} ` : ''}
              {Friend} copies your sound, then you hear how it went.
            </p>
          </>
        )}

        <div aria-live="polite" className="flex w-full flex-col gap-1 empty:hidden">
          {feedback && (
            <p className={cx('font-display text-body font-semibold text-balance', feedback.tone === 'success' ? 'text-success' : 'text-danger')}>
              {feedback.tone === 'success' && <CheckIcon aria-hidden="true" className={ICON_INLINE} />} {feedback.text}
            </p>
          )}
          {outcome === 'failed' && <LinkText gameId={gameId} />}
        </div>
      </div>

      <Sheet
        open={confirmEnd}
        onClose={() => {
          if (!ending) setConfirmEnd(false);
        }}
        title="End this game?"
        actions={
          <>
            <Button block onClick={() => setConfirmEnd(false)} disabled={ending}>
              Keep playing
            </Button>
            <Button block variant="danger" onClick={() => void endGame()} disabled={ending} aria-busy={ending}>
              {ending ? 'Deleting…' : 'End game and delete'}
            </Button>
          </>
        }
      >
        <p className="text-muted">
          This deletes the game and every recording in it, for both of you, straight away. It can’t be undone.
        </p>
        {endFailed && (
          <p role="alert" className="mt-2 font-semibold text-danger">
            Couldn’t delete it just now. Check your connection and try again.
          </p>
        )}
      </Sheet>
    </Screen>
  );
}

/** The link as selectable text, for when the clipboard is blocked. Client-only (after a tap). */
function LinkText({ gameId }: { gameId: string }) {
  const origin = useSyncExternalStore(noopSubscribe, () => window.location.origin, () => '');
  return <p className="select-all text-note text-ink [overflow-wrap:anywhere]">{gameLink(origin, gameId)}</p>;
}
