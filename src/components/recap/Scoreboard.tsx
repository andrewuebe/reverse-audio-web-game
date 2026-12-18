'use client';

import type { ScoreRow } from '@/game';
import { Avatar, cx } from '@/components/ui';
import { CrownIcon } from './icons';
import { rankScores } from './recap';

export interface ScoreboardProps {
  scores: readonly ScoreRow[];
  /** Top score (rows with it get the winner look). */
  topPoints: number | null;
  className?: string;
}

/** Final standings: players (solo) or teams, highest first, ties share a rank. */
export function Scoreboard({ scores, topPoints, className }: ScoreboardProps) {
  if (scores.length === 0) return null;
  const ranks = rankScores(scores);
  return (
    <ol aria-label="Final scoreboard" className={cx('flex flex-col gap-2', className)}>
      {scores.map((row, i) => {
        const rank = ranks[i];
        const winner = topPoints !== null && row.points === topPoints;
        return (
          <li
            key={row.id}
            className={cx(
              'flex min-h-16 items-center gap-3 rounded-card px-4 py-2 short:min-h-14',
              winner ? 'border-2 border-secondary bg-secondary/15' : 'bg-surface',
            )}
          >
            <span className="w-8 shrink-0 text-center font-display text-lead font-bold text-muted">{rank}</span>
            {row.isTeam ? (
              <span
                aria-hidden="true"
                className={cx('size-10 shrink-0 rounded-full', row.id === 'A' ? 'bg-team-a' : 'bg-team-b')}
              />
            ) : (
              <Avatar name={row.name} size="sm" />
            )}
            <span className="min-w-0 flex-1 truncate font-display text-lead font-semibold">{row.name}</span>
            {winner && <CrownIcon className="size-6 shrink-0 text-secondary" />}
            <span className="shrink-0 font-display text-title font-bold tabular-nums">
              {row.points}
              <span className="sr-only"> {row.points === 1 ? 'point' : 'points'}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
