'use client';

import { useState } from 'react';
import { BigTitle, Button, Screen, Sheet } from '@/components/ui';
import type { UseRemoteGame } from '@/remote/client';
import { gameUrl, linkFeedback, shareLink, type LinkResult } from '../link';
import { Note, RemoteHeader } from '../parts';
import { keepsFor } from '../route';

export interface StallScreenProps {
  gameId: string;
  game: UseRemoteGame;
  friend: string;
  round: number;
  daysLeft: number;
  /** SB2: send the next sound yourself. */
  onSendAnother: () => void;
}

/**
 * SB2: no sound is in play and this player did not just copy. Remind the friend (the player's own
 * message through their own share sheet; the app sends nothing), or send another.
 */
export function StallScreen({ gameId, game, friend, round, daysLeft, onSendAnother }: StallScreenProps) {
  const [shared, setShared] = useState<LinkResult | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [endFailed, setEndFailed] = useState(false);

  const remind = async () => {
    setShared(null);
    setShared(await shareLink(gameUrl(gameId), 'Your turn! Send me a backwards sound.'));
  };

  const end = async () => {
    setEndFailed(false);
    const result = await game.endGame();
    // On success the game is gone and this screen is replaced.
    if (!result.ok) setEndFailed(true);
  };

  const feedback = linkFeedback(shared);

  return (
    <Screen
      fit
      center
      top={<RemoteHeader round={round} friend={friend} offline={game.error !== null} />}
      actions={
        <>
          <Button size="xl" block onClick={remind} className="px-4! text-[1.5rem]!">
            <span className="flex min-w-0 items-center">
              <span className="shrink-0 whitespace-pre">Remind </span>
              <span className="min-w-0 truncate">{friend}</span>
            </span>
          </Button>
          <Button variant="secondary" block onClick={onSendAnother}>
            Send another yourself
          </Button>
          <Button variant="ghost" size="md" block onClick={() => setConfirmEnd(true)} className="text-muted!">
            End game and delete
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-center short:gap-3">
        <BigTitle className="items-center">{friend} hasn’t sent one back yet.</BigTitle>
        {feedback ? <Note>{feedback}</Note> : <p className="text-body text-muted">{keepsFor(daysLeft)}</p>}
      </div>
      <Sheet
        open={confirmEnd}
        onClose={() => setConfirmEnd(false)}
        title="End this game?"
        actions={
          <>
            <Button block onClick={() => setConfirmEnd(false)}>
              Keep playing
            </Button>
            <Button block variant="danger" onClick={end} disabled={game.busy !== null}>
              End game and delete
            </Button>
          </>
        }
      >
        <p className="text-muted">The game and all its recordings are deleted for both of you, right now.</p>
        {endFailed && (
          <p role="alert" className="mt-2 font-semibold text-warn">
            Couldn’t end the game. Check your connection and try again.
          </p>
        )}
      </Sheet>
    </Screen>
  );
}
