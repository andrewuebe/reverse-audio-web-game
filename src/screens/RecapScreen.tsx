'use client';

import { useMemo } from 'react';
import { getScores, getTurnClips, getTurnPeople, getWinners, useGame, type ClipKind } from '@/game';
import { Button, Screen } from '@/components/ui';
import {
  HighlightCard,
  Scoreboard,
  WinnerBanner,
  buildHighlights,
  orderHighlights,
  pickClipOfTheGame,
  useReel,
} from '@/components/recap';

/** Recap (spec 07): winner, final scores, highlight reel with per-turn sharing. */
export default function RecapScreen() {
  const { state, dispatch } = useGame();
  const reel = useReel();
  const { gameId, turns } = state;

  const scores = getScores(state);
  const winners = getWinners(state);

  const { ordered, featured, clipsByTurn } = useMemo(() => {
    const clipsByTurn = new Map<number, Partial<Record<ClipKind, AudioBuffer>>>();
    for (const t of turns) clipsByTurn.set(t.index, getTurnClips(gameId, t.index));
    const highlights = buildHighlights(turns, (i) =>
      Object.entries(clipsByTurn.get(i) ?? {})
        .filter(([, b]) => !!b)
        .map(([k]) => k as ClipKind),
    );
    const featured = pickClipOfTheGame(highlights);
    return { ordered: orderHighlights(highlights, featured), featured, clipsByTurn };
  }, [turns, gameId]);

  const firstShareable = ordered.find((h) => h.kinds.length > 0)?.turn.index;

  const go = (type: 'PLAY_AGAIN' | 'NEW_GAME' | 'QUIT') => {
    reel.stop();
    dispatch({ type });
  };

  return (
    <Screen
      bodyClassName="gap-6 short:gap-4"
      // Recap may scroll; the sticky footer holds only the one primary.
      actions={
        <Button size="xl" block onClick={() => go('PLAY_AGAIN')}>
          Play again
        </Button>
      }
    >
      <WinnerBanner winners={winners} />
      <Scoreboard scores={scores} topPoints={winners[0]?.points ?? null} />

      <section aria-labelledby="recap-reel" className="flex flex-col gap-4 short:gap-3">
        <h2 id="recap-reel" className="font-display text-title font-bold tracking-tight">
          Highlight reel
        </h2>
        {ordered.length === 0 ? (
          <p className="text-body text-muted">No clips this time. Play again and make some noise!</p>
        ) : (
          ordered.map((h) => {
            const { recorder, imitator, team } = getTurnPeople(state, h.turn);
            return (
              <HighlightCard
                key={h.turn.index}
                highlight={h}
                clips={clipsByTurn.get(h.turn.index) ?? {}}
                recorder={recorder}
                imitator={imitator}
                team={state.settings?.mode === 'teams' ? team : undefined}
                reel={reel}
                gameId={gameId}
                featured={h.turn.index === featured}
                privacyNote={h.turn.index === firstShareable}
              />
            );
          })
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 pb-2">
        <Button variant="secondary" size="md" className="min-h-14! px-3!" onClick={() => go('NEW_GAME')}>
          Change players
        </Button>
        <Button variant="secondary" size="md" className="min-h-14! px-3!" onClick={() => go('QUIT')}>
          Home
        </Button>
      </div>
    </Screen>
  );
}
