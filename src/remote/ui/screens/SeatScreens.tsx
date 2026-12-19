'use client';

import { useState } from 'react';
import { BigTitle, Button, Screen } from '@/components/ui';
import { useStoredGame, type UseRemoteGame } from '@/remote/client';
import type { GameView, Seat } from '@/remote/types';
import { Note } from '../parts';
import { betweenLine, seatLabels, seatProblem } from '../route';

function useSeatMove(game: UseRemoteGame) {
  const [problem, setProblem] = useState<string | null>(null);
  const move = async (seat: Seat) => {
    setProblem(null);
    const result = await game.moveSeat(seat);
    // On success the view now holds a seat and the router shows the game.
    if (!result.ok) setProblem(seatProblem(result.error));
  };
  return { problem, move, moving: game.busy === 'seat' };
}

export interface SeatPickerScreenProps {
  game: UseRemoteGame;
  view: GameView;
  onStartOwn: () => void;
}

/**
 * ID4: a visitor with no seat here, to a game that has two players. Starting their own game is
 * the main action; taking a seat is deliberate and smaller ("That's me, on a new browser").
 */
export function SeatPickerScreen({ game, view, onStartOwn }: SeatPickerScreenProps) {
  const [choosing, setChoosing] = useState(false);
  const { problem, move, moving } = useSeatMove(game);
  const [first, second] = seatLabels(view.names);

  return (
    <Screen
      fit
      center
      actions={
        <>
          <Button size="xl" block onClick={onStartOwn}>
            Start your own
          </Button>
          {!choosing && (
            <button
              type="button"
              onClick={() => setChoosing(true)}
              className="min-h-11 w-full rounded-button px-2 text-center text-note font-semibold text-muted underline"
            >
              That’s me, on a new browser
            </button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4 text-center short:gap-3">
        <BigTitle className="items-center">{betweenLine(view.names)}</BigTitle>
        {choosing ? (
          <div className="flex flex-col gap-3 short:gap-2" role="group" aria-label="Which player are you?">
            <p className="text-body font-semibold text-muted">Which one are you? The game moves to this browser.</p>
            <Button variant="secondary" block disabled={moving} onClick={() => move(1)} className="px-3!">
              <span className="min-w-0 truncate">{first}</span>
            </Button>
            <Button variant="secondary" block disabled={moving} onClick={() => move(2)} className="px-3!">
              <span className="min-w-0 truncate">{second}</span>
            </Button>
          </div>
        ) : (
          <p className="text-lead text-muted text-balance">Each game is for two. Send a sound of your own to play.</p>
        )}
        {problem && (
          <Note tone="warn" alert>
            {problem}
          </Note>
        )}
      </div>
    </Screen>
  );
}

export interface DisplacedScreenProps {
  gameId: string;
  game: UseRemoteGame;
  onStartOwn: () => void;
}

/** ID4, the other side: this browser's seat was moved elsewhere. It can be taken back the same way. */
export function DisplacedScreen({ gameId, game, onStartOwn }: DisplacedScreenProps) {
  const seat = useStoredGame(gameId)?.seat ?? null;
  const { problem, move, moving } = useSeatMove(game);

  return (
    <Screen
      fit
      center
      actions={
        <>
          {seat !== null && (
            <Button size="xl" block disabled={moving} onClick={() => move(seat)}>
              Take it back
            </Button>
          )}
          <Button variant={seat !== null ? 'secondary' : 'primary'} block onClick={onStartOwn}>
            Start a new game
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-center short:gap-3">
        <BigTitle className="items-center">This game continued in another browser</BigTitle>
        <p className="text-lead text-muted text-balance">Only one browser at a time can play each side.</p>
        {problem && (
          <Note tone="warn" alert>
            {problem}
          </Note>
        )}
      </div>
    </Screen>
  );
}
