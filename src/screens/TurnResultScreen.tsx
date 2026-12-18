'use client';

import {
  getCurrentTurn,
  getNextTurn,
  getPlayer,
  getScores,
  getTeam,
  getTurnPeople,
  getTurnPoints,
  isLastTurn,
  useGame,
  type ScoreRow,
  type TeamId,
  type Verdict,
} from '@/game';
import type { ReactNode } from 'react';
import { CrossCircledIcon, StarFilledIcon, TargetIcon, VideoIcon } from '@radix-ui/react-icons';
import { Avatar, Button, Screen, cx } from '@/components/ui';
import { Confetti, TurnHeader, useStopPlaybackOnUnmount } from '@/components/turn';
import { rankScores } from '@/components/recap';

// Verdict colour as a tint on the big splash (spec 16 rule 4); title and "+N" carry the colour, text stays ink.
const SPLASH: Record<Verdict, { icon: ReactNode; title: string; card: string; text: string }> = {
  correct: { icon: <StarFilledIcon className="size-[1em]" />, title: 'Nailed it!', card: 'bg-success/15 border-success', text: 'text-success' },
  close: { icon: <TargetIcon className="size-[1em]" />, title: 'So close!', card: 'bg-warn/15 border-warn', text: 'text-warn' },
  miss: { icon: <CrossCircledIcon className="size-[1em]" />, title: 'Nope!', card: 'bg-danger/15 border-danger', text: 'text-danger' },
};

/** Verdict splash, points awarded, standings, then on to the next turn (or the recap). Fits 360x600 for 2–8 players. */
export default function TurnResultScreen() {
  const { state, dispatch } = useGame();
  const turn = getCurrentTurn(state);
  const { imitator } = getTurnPeople(state);
  useStopPlaybackOnUnmount();

  if (!turn || !state.settings) return null;
  const verdict: Verdict = turn.verdict ?? 'miss';
  const splash = SPLASH[verdict];
  const awards = getTurnPoints(turn, state.settings).filter((a) => a.points > 0);
  const deltaOf = new Map(awards.map((a) => [a.id, a.points]));
  const nameOf = (id: string) =>
    getPlayer(state, id)?.name ?? getTeam(state, id as TeamId)?.name ?? 'Someone';
  const scores = getScores(state);
  const ranks = rankScores(scores);
  const last = isLastTurn(state);
  const nextRecorder = getPlayer(state, getNextTurn(state)?.recorderId)?.name ?? 'the next player';
  // 5+ rows switch to a two-column compact grid, filled column by column so rank reads down.
  const compact = scores.length > 4;
  const gridRows = Math.ceil(scores.length / 2) <= 3 ? 'grid-rows-3' : 'grid-rows-4';

  return (
    <Screen
      fit
      top={<TurnHeader />}
      bodyClassName="gap-5 short:gap-3"
      actions={
        <Button size="xl" block onClick={() => dispatch({ type: 'NEXT_TURN' })} className="px-4! max-[379px]:text-[1.375rem]!">
          {last ? (
            <>
              See the highlights
              <VideoIcon aria-hidden="true" className="size-7 shrink-0 short:size-6" />
            </>
          ) : (
            <span className="flex min-w-0 items-center">
              <span className="shrink-0">{nextRecorder.length > 8 ? 'Next: ' : 'Next: pass to '}</span>
              <span className="min-w-0 truncate">{nextRecorder}</span>
            </span>
          )}
        </Button>
      }
    >
      {verdict === 'correct' && <Confetti />}

      <section
        aria-live="polite"
        className={cx(
          'flex shrink-0 flex-col gap-2 rounded-card border-2 px-4 py-4 short:py-3 motion-safe:animate-[pop-in_220ms_ease-out_both]',
          splash.card,
        )}
      >
        <div className="flex flex-col items-center justify-center gap-1 short:flex-row short:gap-3">
          <span aria-hidden="true" className={cx('flex text-[4rem] leading-none short:text-[3.5rem]', splash.text)}>
            {splash.icon}
          </span>
          <h1 className={cx('font-brand text-hero tracking-normal pr-[0.08em]', splash.text)}>{splash.title}</h1>
        </div>
        <div className="flex flex-col items-center text-center font-display text-lead font-semibold">
          {awards.length > 0 ? (
            awards.map((a) => (
              <p key={a.id} className="max-w-full truncate">
                <span className={cx('font-bold', splash.text)}>+{a.points}</span> for {nameOf(a.id)}
              </p>
            ))
          ) : (
            <p className="text-balance">No points this time{imitator ? `, ${imitator.name}` : ''}. Next one!</p>
          )}
        </div>
      </section>

      <section aria-labelledby="standings" className="flex min-h-0 flex-1 flex-col gap-2">
        <h2 id="standings" className="font-display text-note font-semibold uppercase tracking-widest text-muted">
          Standings
        </h2>
        {compact ? (
          <ol className={cx('grid grid-flow-col grid-cols-2 gap-x-2 gap-y-1.5', gridRows)}>
            {scores.map((row, i) => (
              <StandingRow key={row.id} row={row} rank={ranks[i]} delta={deltaOf.get(row.id)} compact />
            ))}
          </ol>
        ) : (
          <ol className="flex flex-col gap-2">
            {scores.map((row, i) => (
              <StandingRow key={row.id} row={row} rank={ranks[i]} delta={deltaOf.get(row.id)} />
            ))}
          </ol>
        )}
      </section>
    </Screen>
  );
}

function StandingRow({
  row,
  rank,
  delta,
  compact,
}: {
  row: ScoreRow;
  rank: number;
  delta?: number;
  compact?: boolean;
}) {
  const disc = row.isTeam ? (
    <span
      aria-hidden="true"
      className={cx('shrink-0 rounded-full', compact ? 'size-6' : 'size-10', row.id === 'A' ? 'bg-team-a' : 'bg-team-b')}
    />
  ) : (
    <Avatar name={row.name} size="sm" className={compact ? 'size-6! text-body!' : undefined} />
  );

  return (
    <li
      className={cx(
        'relative flex items-center rounded-button bg-surface',
        compact ? 'min-h-12 gap-1.5 px-2' : 'min-h-14 gap-3 px-4 short:min-h-12',
        delta ? 'ring-2 ring-inset ring-secondary' : undefined,
      )}
    >
      <span
        className={cx(
          'shrink-0 text-center font-display font-bold text-muted tabular-nums',
          compact ? 'w-3 text-note' : 'w-6 text-lead',
        )}
      >
        {rank}
      </span>
      {disc}
      <span className={cx('min-w-0 flex-1 truncate font-display font-semibold', compact ? 'text-body' : 'text-lead')}>
        {row.name}
      </span>
      {delta ? (
        compact ? (
          // No room inline in a 156px cell: the delta rides on the ring as a badge.
          <span className="absolute -top-2 right-1 rounded-full bg-secondary px-1.5 font-display text-note leading-tight font-bold text-secondary-ink">
            +{delta}
          </span>
        ) : (
          <span className="shrink-0 font-display text-body font-bold text-secondary">+{delta}</span>
        )
      ) : null}
      <span className={cx('shrink-0 font-display font-bold tabular-nums', compact ? 'text-lead' : 'text-title')}>
        {row.points}
        <span className="sr-only">
          {' '}
          {row.points === 1 ? 'point' : 'points'}
          {delta ? `, plus ${delta} this turn` : ''}
        </span>
      </span>
    </li>
  );
}
