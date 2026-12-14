'use client';

import { useState } from 'react';
import { buildShareClip, shareClip, type ShareResult } from '@/audio';
import type { ClipKind, Player, Team } from '@/game';
import { Avatar, Button, Pill, cx } from '@/components/ui';
import { track } from '@/lib/track';
import { PlayIcon, StopIcon } from '@/components/audio';
import { ShareIcon, StarIcon } from './icons';
import { CLIP_LABELS, shareFeedback, shareMetaFor, verdictBadge, type Highlight } from './recap';
import type { Reel, ReelClip } from './useReel';

export interface HighlightCardProps {
  highlight: Highlight;
  clips: Partial<Record<ClipKind, AudioBuffer>>;
  recorder?: Player;
  imitator?: Player;
  team?: Team;
  reel: Reel;
  gameId: string;
  /** "Clip of the game" ribbon + louder styling. */
  featured?: boolean;
  /** Show the privacy line under the share button (first shareable card only). */
  privacyNote?: boolean;
}

/** One turn of the highlight reel: who/verdict/prompt, four clip chips, Play all, Share. */
export function HighlightCard({
  highlight,
  clips,
  recorder,
  imitator,
  team,
  reel,
  gameId,
  featured,
  privacyNote,
}: HighlightCardProps) {
  const { turn } = highlight;
  const items: ReelClip[] = highlight.kinds.flatMap((kind) => {
    const buffer = clips[kind];
    return buffer ? [{ kind, buffer }] : [];
  });
  const [sharing, setSharing] = useState(false);
  const [result, setResult] = useState<ShareResult | null>(null);

  const isMine = reel.active?.turnIndex === turn.index;
  const playingAll = isMine && reel.active?.all === true;
  const badge = verdictBadge(turn.verdict);
  const recorderName = recorder?.name ?? 'Someone';
  const imitatorName = imitator?.name ?? 'Someone';
  const feedback = result ? shareFeedback(result) : null;

  const onShare = () => {
    if (sharing || items.length === 0) return;
    // Build synchronously inside the tap so iOS keeps the user gesture for navigator.share.
    let blob: Blob;
    try {
      blob = buildShareClip(clips);
    } catch {
      setResult('failed');
      return;
    }
    setSharing(true);
    setResult(null);
    void shareClip(blob, shareMetaFor(recorder?.name, imitator?.name)).then((r) => {
      track('clip_shared', {
        gameId,
        turn: turn.index,
        result: r,
        verdict: turn.verdict,
        featured: Boolean(featured),
        clips: items.length,
      });
      setResult(r);
      setSharing(false);
    });
  };

  return (
    <article
      aria-label={`${recorderName} to ${imitatorName}${featured ? ', clip of the game' : ''}`}
      className={cx(
        'flex flex-col gap-4 rounded-card p-5 short:gap-3 short:p-4',
        featured ? 'border-2 border-stage-line bg-stage shadow-pop' : 'border-2 border-line bg-surface',
      )}
    >
      {featured && (
        <div className="-mt-1 flex items-center gap-2 self-start rounded-full bg-secondary px-3 py-1 font-display text-body font-bold text-secondary-ink">
          <StarIcon className="size-5" />
          Clip of the game
        </div>
      )}

      <header className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <Avatar name={recorderName} size="sm" />
          <span aria-hidden="true" className="font-display text-title font-bold leading-none text-muted">
            →
          </span>
          <Avatar name={imitatorName} size="sm" />
          <div className="ml-auto flex flex-wrap justify-end gap-2">
            {team && <Pill tone={team.id === 'A' ? 'teamA' : 'teamB'}>{team.name}</Pill>}
            <Pill tone={badge.tone}>{badge.label}</Pill>
          </div>
        </div>
        <h3 className="font-display text-lead font-bold break-words">
          {recorderName} <span className="text-muted">→</span> {imitatorName}
        </h3>
        {turn.promptText && <p className="text-body text-muted break-words">“{turn.promptText}”</p>}
      </header>

      {items.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-2">
            {items.map((clip, i) => {
              const on = isMine && reel.active?.kind === clip.kind;
              return (
                <button
                  key={clip.kind}
                  type="button"
                  aria-pressed={on}
                  aria-label={on ? `Stop: ${CLIP_LABELS[clip.kind]}` : `Play: ${CLIP_LABELS[clip.kind]}`}
                  onClick={() => (on ? reel.stop() : reel.playClip(turn.index, clip))}
                  className={cx(
                    'flex min-h-14 items-center gap-2 rounded-button px-3 text-left font-display text-body font-semibold leading-tight',
                    'transition-[transform,background-color] duration-100 active:translate-y-0.5',
                    on
                      ? 'bg-play text-play-ink ring-4 ring-play/40 motion-safe:animate-pop-in'
                      : 'border-2 border-line bg-bg text-ink',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cx(
                      'inline-flex size-8 shrink-0 items-center justify-center rounded-full text-sm',
                      on ? 'bg-play-ink text-play' : 'bg-surface-2 text-muted',
                    )}
                  >
                    {on ? <StopIcon className="size-4" /> : i + 1}
                  </span>
                  <span className="min-w-0">{CLIP_LABELS[clip.kind]}</span>
                </button>
              );
            })}
          </div>

          {items.length > 1 && (
            <Button
              variant="secondary"
              block
              aria-pressed={playingAll}
              icon={playingAll ? <StopIcon className="size-6" /> : <PlayIcon className="size-6" />}
              onClick={() => (playingAll ? reel.stop() : reel.playAll(turn.index, items))}
              className={cx(playingAll && 'border-play! bg-play! text-play-ink!')}
            >
              {playingAll ? 'Stop' : 'Play all'}
            </Button>
          )}

          <div className="flex flex-col gap-2">
            {/* Secondary: "Play again" in the sticky footer is the recap's one accent action. */}
            <Button
              variant="secondary"
              block
              disabled={sharing}
              onClick={onShare}
              icon={<ShareIcon className="size-6" />}
            >
              {sharing ? 'Sharing…' : 'Share this clip'}
            </Button>
            <p aria-live="polite" className="min-h-0 text-center font-display text-body font-semibold">
              {feedback && <span className={feedback.tone === 'success' ? 'text-success' : 'text-danger'}>{feedback.text}</span>}
            </p>
            {privacyNote && (
              <p className="text-center text-body text-muted">Clips stay on this phone unless you share them.</p>
            )}
          </div>
        </>
      ) : (
        <p className="text-body text-muted">No recordings for this turn.</p>
      )}
    </article>
  );
}
