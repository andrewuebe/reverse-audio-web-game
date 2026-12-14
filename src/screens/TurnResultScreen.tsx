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
  type TeamId,
  type Verdict,
} from '@/game';
import { Avatar, BigTitle, Button, Screen, cx } from '@/components/ui';
import { Confetti, TurnHeader, useStopPlaybackOnUnmount } from '@/components/turn';
import { rankScores } from '@/components/recap';

const SPLASH: Record<Verdict, { emoji: string; title: string; className: string }> = {
  correct: { emoji: '🎉', title: 'Nailed it!', className: 'bg-success' },
  close: { emoji: '🤏', title: 'So close!', className: 'bg-warn' },
  miss: { emoji: '🙈', title: 'Nope!', className: 'bg-danger' },
};

/** Verdict splash, points awarded, standings, then on to the next turn (or the recap). */
export default function TurnResultScreen() {
  const { state, dispatch } = useGame();
  const turn = getCurrentTurn(state);
  const { imitator } = getTurnPeople(state);
  useStopPlaybackOnUnmount();

  if (!turn || !state.settings) return null;
  const verdict: Verdict = turn.verdict ?? 'miss';
  const splash = SPLASH[verdict];
  const awards = getTurnPoints(turn, state.settings).filter((a) => a.points > 0);
  const awardedIds = new Set(awards.map((a) => a.id));
  const nameOf = (id: string) =>
    getPlayer(state, id)?.name ?? getTeam(state, id as TeamId)?.name ?? 'Someone';
  const scores = getScores(state);
  const ranks = rankScores(scores);
  const last = isLastTurn(state);
  const nextRecorder = getPlayer(state, getNextTurn(state)?.recorderId)?.name;

  return (
    <Screen
      top={<TurnHeader />}
      actions={
        <Button size="xl" block onClick={() => dispatch({ type: 'NEXT_TURN' })}>
          {last ? 'See the highlights 🎬' : `Next: pass to ${nextRecorder ?? 'the next player'}`}
        </Button>
      }
    >
      {verdict === 'correct' && <Confetti />}
      <div className="flex flex-col gap-5">
        <div
          className={cx(
            'flex flex-col items-center gap-2 rounded-card px-5 py-6 text-center text-on-color shadow-pop',
            'motion-safe:animate-pop-in',
            splash.className,
          )}
        >
          <p aria-hidden="true" className="text-mega leading-none">
            {splash.emoji}
          </p>
          <BigTitle size="hero">{splash.title}</BigTitle>
          <div className="flex flex-col gap-1 font-display text-lead font-semibold">
            {awards.length > 0 ? (
              awards.map((a) => (
                <p key={a.id}>
                  <span className="text-title font-bold">+{a.points}</span> for {nameOf(a.id)}
                </p>
              ))
            ) : (
              <p>No points this time{imitator ? `, ${imitator.name}` : ''}. Next one!</p>
            )}
          </div>
        </div>

        <section aria-labelledby="standings" className="flex flex-col gap-2">
          <h2 id="standings" className="font-display text-lead font-semibold uppercase tracking-widest text-muted">
            Standings
          </h2>
          <ol className="flex flex-col gap-2">
            {scores.map((row, i) => (
              <li
                key={row.id}
                className={cx(
                  'flex min-h-14 items-center gap-3 rounded-button bg-surface px-4 py-2',
                  awardedIds.has(row.id) && 'ring-2 ring-accent',
                )}
              >
                <span className="w-6 text-center font-display text-lead font-bold text-muted tabular-nums">
                  {ranks[i]}
                </span>
                {row.isTeam ? (
                  <span
                    aria-hidden="true"
                    className={cx('size-10 shrink-0 rounded-full', row.id === 'A' ? 'bg-team-a' : 'bg-team-b')}
                  />
                ) : (
                  <Avatar name={row.name} size="sm" />
                )}
                <span className="min-w-0 flex-1 truncate font-display text-lead font-semibold">{row.name}</span>
                {awardedIds.has(row.id) && (
                  <span className="font-display text-body font-bold text-accent">
                    +{awards.find((a) => a.id === row.id)?.points}
                  </span>
                )}
                <span className="font-display text-title font-bold tabular-nums">{row.points}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </Screen>
  );
}
