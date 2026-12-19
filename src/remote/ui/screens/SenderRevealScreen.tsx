'use client';

import { useState } from 'react';
import { ArrowRightIcon } from '@radix-ui/react-icons';
import { BigTitle, Button, Card, Screen, cx } from '@/components/ui';
import { useRemoteDevice, type UseRemoteGame } from '@/remote/client';
import type { RoundView } from '@/remote/types';
import { useClip, useStopPlaybackOnUnmount } from '../hooks';
import { ClipButton, ClipGrid, RemoteHeader, SaveClipButton } from '../parts';

export interface SenderRevealScreenProps {
  game: UseRemoteGame;
  /** A round this player sent, with the friend's copy in it. */
  round: RoundView;
  friend: string;
  /** Always available: playback finishing is never a gate (RV2). */
  onContinue: () => void;
}

/**
 * RV2, the sender's payoff on their next visit: "Ben had a go at yours." One tap plays Ben's copy
 * flipped back, then the four clips. Always shown before any new sound to copy.
 */
export function SenderRevealScreen({ game, round, friend, onContinue }: SenderRevealScreenProps) {
  const device = useRemoteDevice();
  const originalClip = useClip(game.loadClip, round.original);
  const attemptClip = useClip(game.loadClip, round.attempt);
  const [heard, setHeard] = useState(false);
  useStopPlaybackOnUnmount();

  const you = game.view?.you ?? null;
  const myName = (you !== null ? game.view?.names[you] : null) ?? device.name ?? undefined;
  const phrase = round.promptText;

  return (
    <Screen
      fit
      top={<RemoteHeader round={round.n} friend={friend} offline={game.error !== null} />}
      actions={
        <>
          {heard && (
            <SaveClipButton original={originalClip.clip} attempt={attemptClip.clip} senderName={myName} copierName={friend} />
          )}
          {/* One accent per screen: the play button leads until the copy has been heard. */}
          <Button variant={heard ? 'primary' : 'secondary'} size={heard ? 'xl' : 'lg'} block onClick={onContinue}>
            Continue
            <ArrowRightIcon aria-hidden="true" className={heard ? 'size-7 shrink-0 short:size-6' : 'size-6 shrink-0'} />
          </Button>
        </>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col justify-center-safe gap-5 short:gap-3">
        <BigTitle size={heard ? 'title' : 'hero'} className={cx(!heard && 'items-center text-center')}>
          {friend} had a go at yours.
        </BigTitle>
        {heard ? (
          <>
            {phrase && (
              <Card tone="stage" className="flex shrink-0 flex-col items-center gap-1 text-center tiny:p-3">
                <p className="font-display text-note font-semibold uppercase tracking-widest text-muted">You said</p>
                <p className="font-quote text-[1.625rem] leading-[1.15] text-balance [overflow-wrap:anywhere] tiny:text-lead">
                  “{phrase}”
                </p>
              </Card>
            )}
            <ClipGrid original={originalClip} attempt={attemptClip} copier={`${friend}’s`} />
          </>
        ) : (
          <ClipButton
            source={attemptClip}
            side="reversed"
            label="Hear it flipped back"
            playingLabel="Playing…"
            variant="primary"
            size="xl"
            block
            className="text-[1.5rem]!"
            onEnded={() => setHeard(true)}
          />
        )}
      </div>
    </Screen>
  );
}
