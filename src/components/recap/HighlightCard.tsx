'use client';

import { useState } from 'react';
import { ArrowRightIcon } from '@radix-ui/react-icons';
import { buildShareClip, shareClip, type ShareResult } from '@/audio';
import type { ClipKind, Player, Team } from '@/game';
import { Avatar, Button, Pill, cx } from '@/components/ui';
import { track } from '@/lib/track';
import { PlayIcon, StopIcon } from '@/components/audio';
import { ShareIcon, StarIcon } from './icons';
import { CLIP_LABELS, shareFeedback, shareMetaFor, verdictBadge, type Highlight } from './recap';
import type { Reel, ReelClip } from './useReel';

// Short chip labels (same as Reveal's replay grid) so none clips in a 138px chip; aria uses CLIP_LABELS.
const CHIP_LABELS: Record<ClipKind, string> = {
  original: 'Original',
  reversed: 'Backwards',
  imitation: 'Copy',
  imitationReversed: 'Flipped',
};

// Clip identity dots (spec 16), same hues as Reveal's replay grid. Literal class strings for Tailwind.
const CHIP_DOTS: Record<ClipKind, string> = {
  original: 'bg-clip-original',
  reversed: 'bg-clip-backwards',
  imitation: 'bg-clip-copy',
  imitationReversed: 'bg-clip-flipped',
};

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
        'flex flex-col gap-3 rounded-card p-5 short:p-4',
        featured ? 'bg-stage sticker' : 'border-2 border-line bg-surface-2',
      )}
    >
      {featured && (
        <div className="-mt-1 flex items-center gap-2 self-start rounded-full bg-secondary px-3 py-1 font-display text-body font-bold text-secondary-ink">
          <StarIcon className="size-5" />
          Clip of the game
        </div>
      )}

      <header className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <Avatar name={recorderName} size="sm" />
          <ArrowRightIcon aria-hidden="true" className="size-7 shrink-0 text-muted" />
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
            {items.map((clip) => {
              const on = isMine && reel.active?.kind === clip.kind;
              return (
                <button
                  key={clip.kind}
                  type="button"
                  aria-pressed={on}
                  aria-label={on ? `Stop: ${CLIP_LABELS[clip.kind]}` : `Play: ${CLIP_LABELS[clip.kind]}`}
                  onClick={() => (on ? reel.stop() : reel.playClip(turn.index, clip))}
                  className={cx(
                    'flex min-h-12 min-w-0 items-center gap-1.5 rounded-button px-1.5 text-left font-display text-body font-semibold leading-tight tracking-tight',
                    'transition-[transform,background-color] duration-100 active:translate-y-0.5',
                    on
                      ? 'border-2 border-play bg-play text-play-ink motion-safe:animate-[pop-in_220ms_ease-out_both]'
                      : 'border-2 border-line bg-bg text-ink',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cx(
                      'inline-flex size-6 shrink-0 items-center justify-center rounded-full',
                      on ? 'bg-play-ink text-play' : cx(CHIP_DOTS[clip.kind], 'text-navy'),
                    )}
                  >
                    {on ? <StopIcon className="size-3" /> : <PlayIcon className="size-3" />}
                  </span>
                  <span className="min-w-0 truncate">{CHIP_LABELS[clip.kind]}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col">
            <div className={cx('grid gap-2', items.length > 1 && 'grid-cols-2')}>
              {items.length > 1 && (
                <Button
                  variant="secondary"
                  size="md"
                  aria-pressed={playingAll}
                  aria-label={playingAll ? 'Stop playing all clips' : 'Play all clips'}
                  icon={playingAll ? <StopIcon className="size-5" /> : <PlayIcon className="size-5" />}
                  onClick={() => (playingAll ? reel.stop() : reel.playAll(turn.index, items))}
                  className={cx('min-h-14! px-3!', playingAll && 'border-play! bg-play! text-play-ink!')}
                >
                  {playingAll ? 'Stop' : 'Play all'}
                </Button>
              )}
              {/* Secondary: "Play again" in the sticky footer is the recap's one accent action. */}
              <Button
                variant="secondary"
                size="md"
                disabled={sharing}
                onClick={onShare}
                aria-label={sharing ? 'Sharing clip' : 'Share this clip'}
                icon={<ShareIcon className="size-5" />}
                className="min-h-14! px-3!"
              >
                {sharing ? 'Sharing…' : 'Share'}
              </Button>
            </div>
            <p aria-live="polite" className="mt-2 text-center font-display text-body font-semibold empty:mt-0">
              {feedback && <span className={feedback.tone === 'success' ? 'text-success' : 'text-danger'}>{feedback.text}</span>}
            </p>
            {privacyNote && (
              <p className="mt-2 text-center text-body text-muted">Clips from this game stay on this phone unless you share them.</p>
            )}
          </div>
        </>
      ) : (
        <p className="text-body text-muted">No recordings for this turn.</p>
      )}
    </article>
  );
}
