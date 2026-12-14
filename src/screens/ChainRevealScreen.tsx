'use client';

import { useGame } from '@/game';
import { BigTitle, Button, Screen } from '@/components/ui';

/**
 * PLACEHOLDER (spec 10) for phase `chainReveal`. Spec 14 replaces this file with the real
 * reveal (headline, link rows, share). Only the end-of-game navigation works here.
 */
export default function ChainRevealScreen() {
  const { dispatch } = useGame();

  return (
    <Screen
      fit
      center
      actions={
        <div className="flex flex-col gap-3">
          <Button size="xl" block onClick={() => dispatch({ type: 'PLAY_AGAIN' })}>
            Play again
          </Button>
          <Button variant="secondary" block onClick={() => dispatch({ type: 'NEW_GAME' })}>
            Change players
          </Button>
          <Button variant="ghost" block onClick={() => dispatch({ type: 'QUIT' })}>
            Home
          </Button>
        </div>
      }
    >
      <BigTitle kicker="Chain reveal">Chain complete</BigTitle>
    </Screen>
  );
}
