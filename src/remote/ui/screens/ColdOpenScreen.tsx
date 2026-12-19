'use client';

import { useState } from 'react';
import { BigTitle, Screen } from '@/components/ui';
import type { UseRemoteGame } from '@/remote/client';
import type { RoundView } from '@/remote/types';
import { useClip, useStopPlaybackOnUnmount } from '../hooks';
import { ClipButton, Note } from '../parts';
import { keepsFor, seatProblem } from '../route';

export interface ColdOpenScreenProps {
  game: UseRemoteGame;
  round: RoundView;
  /** The sender's name, or the default. */
  friend: string;
  daysLeft: number;
  /** The first listen has finished (or was stopped): on to the copy screen. */
  onHeard: () => void;
}

/**
 * CO1: the link opens the game itself. One Play button; no Home, no explanation, no name field
 * and no microphone prompt. Nothing plays until the tap, and listening changes nothing on the server.
 */
export function ColdOpenScreen({ game, round, friend, daysLeft, onHeard }: ColdOpenScreenProps) {
  const sound = useClip(game.loadClip, round.original);
  const [started, setStarted] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useStopPlaybackOnUnmount();

  // ID5: the sender opened their own invite in another browser.
  const continueAsSender = async () => {
    setProblem(null);
    const result = await game.moveSeat(1);
    if (!result.ok) setProblem(seatProblem(result.error));
  };

  return (
    <Screen
      fit
      center
      actions={
        <>
          <ClipButton
            source={sound}
            side="reversed"
            label="Play"
            playingLabel="Listening…"
            variant="primary"
            size="xl"
            block
            onPlayStart={() => setStarted(true)}
            onEnded={() => {
              if (started) onHeard();
            }}
          />
          <button
            type="button"
            onClick={continueAsSender}
            disabled={game.busy !== null}
            className="min-h-11 w-full rounded-button px-2 text-center text-note font-semibold text-muted underline disabled:opacity-40"
          >
            Sent this yourself? Continue your game
          </button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-4 text-center short:gap-3">
        <BigTitle size="hero" kicker="BackWords" className="items-center">
          {friend} sent you a backwards sound
        </BigTitle>
        {problem ? (
          <Note tone="warn" alert>
            {problem}
          </Note>
        ) : (
          <p className="text-body text-muted">{keepsFor(daysLeft)}</p>
        )}
      </div>
    </Screen>
  );
}
