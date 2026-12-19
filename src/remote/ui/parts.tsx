'use client';

/**
 * Pieces shared by the remote-play screens: the header, a play button that shows a clip's
 * loading and failed states, the four-clip grid, "Save this clip" and the new-sound banner.
 * Names are always rendered as plain text nodes.
 */
import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { DownloadIcon, HomeIcon, ReloadIcon } from '@radix-ui/react-icons';
import { buildShareClip, shareClip, type ShareResult } from '@/audio';
import { PlayButton, SpinnerIcon, type PlayButtonProps } from '@/components/audio';
import { shareFeedback, shareMetaFor } from '@/components/recap/recap';
import { Avatar, Button, Pill, cx } from '@/components/ui';
import type { DecodedClip } from '@/remote/client';
import type { ClipLoad } from './hooks';

export interface RemoteHeaderProps {
  /** RV4: the quiet "Sound N" label. */
  round?: number;
  /** The other player. */
  friend?: string;
  /** The last refresh failed; the screen shows what it had. */
  offline?: boolean;
  /** Extra control before the Home link (e.g. "Sign it"). */
  extra?: ReactNode;
}

export function RemoteHeader({ round, friend, offline, extra }: RemoteHeaderProps) {
  return (
    <div className="flex w-full items-center gap-2">
      {round != null && (
        <Pill tone="neutral" className="shrink-0 tabular-nums">
          Sound {round}
        </Pill>
      )}
      {friend && (
        <span className="flex min-w-0 items-center gap-2">
          <Avatar name={friend} size="sm" />
          <span className="truncate font-display text-body font-semibold">{friend}</span>
        </span>
      )}
      {offline && (
        <Pill tone="neutral" role="status" className="shrink-0">
          Offline
        </Pill>
      )}
      <span className="ml-auto flex shrink-0 items-center gap-1">
        {extra}
        <Link
          href="/"
          aria-label="BackWords home"
          className="-mr-2 flex size-14 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface active:bg-surface short:size-11"
        >
          <HomeIcon aria-hidden="true" className="size-6" />
        </Link>
      </span>
    </div>
  );
}

export interface ClipButtonProps extends Omit<PlayButtonProps, 'buffer'> {
  source: ClipLoad;
  /** Which way round to play the clip. */
  side: 'forward' | 'reversed';
}

/**
 * A `PlayButton` for a clip that may still be downloading. Loading shows a spinner and a
 * disabled button; a failed download turns the button into Retry.
 */
export function ClipButton({ source, side, ...play }: ClipButtonProps) {
  const { size = 'lg', block, className } = play;
  if (source.status === 'error') {
    return (
      <Button
        variant="secondary"
        size={size}
        block={block}
        onClick={source.retry}
        icon={<ReloadIcon className={size === 'md' ? 'size-5' : 'size-6'} />}
        aria-label={`Couldn’t load ${play.srLabel ?? play.label}. Retry`}
        className={cx('whitespace-nowrap', className)}
      >
        Retry
      </Button>
    );
  }
  if (source.status !== 'ready' || !source.clip) {
    return (
      <Button
        variant="secondary"
        size={size}
        block={block}
        disabled
        aria-busy="true"
        icon={<SpinnerIcon className={cx(size === 'md' ? 'size-5' : 'size-6', 'motion-safe:animate-spin')} />}
        className={cx('whitespace-nowrap', className)}
      >
        Loading…
      </Button>
    );
  }
  return <PlayButton buffer={side === 'forward' ? source.clip.buffer : source.clip.reversed} {...play} />;
}

// Tighter padding so the hue disc and "Backwards" stay on one line in a 156px cell (as in Classic).
const GRID_BUTTON = 'min-h-14! tiny:min-h-12! px-2! gap-1.5!';

export interface ClipGridProps {
  original: ClipLoad;
  attempt: ClipLoad;
  /** Whose copy it is, for screen readers ("Ben’s copy"). */
  copier: string;
  className?: string;
}

/** The four clips of a round with Classic's colour coding: original, backwards, copy, flipped. */
export function ClipGrid({ original, attempt, copier, className }: ClipGridProps) {
  return (
    <div className={cx('grid shrink-0 grid-cols-2 gap-2', className)} role="group" aria-label="Replay clips">
      <ClipButton source={original} side="forward" label="Original" playingLabel="Original" hue="original" size="md" className={GRID_BUTTON} />
      <ClipButton source={original} side="reversed" label="Backwards" playingLabel="Backwards" hue="backwards" size="md" className={GRID_BUTTON} />
      <ClipButton
        source={attempt}
        side="forward"
        label="Copy"
        playingLabel="Copy"
        srLabel={`${copier} copy`}
        hue="copy"
        size="md"
        className={GRID_BUTTON}
      />
      <ClipButton
        source={attempt}
        side="reversed"
        label="Flipped"
        playingLabel="Flipped"
        srLabel={`${copier} copy, flipped back`}
        hue="flipped"
        size="md"
        className={GRID_BUTTON}
      />
    </div>
  );
}

export interface SaveClipButtonProps {
  original: DecodedClip | null;
  attempt: DecodedClip | null;
  senderName: string | undefined;
  copierName: string | undefined;
  className?: string;
}

/** RV3: export the round as Classic's four-part WAV. The server copy does not last. */
export function SaveClipButton({ original, attempt, senderName, copierName, className }: SaveClipButtonProps) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ShareResult | null>(null);
  const feedback = result ? shareFeedback(result) : null;

  const save = () => {
    if (!original || !attempt || busy) return;
    let blob: Blob;
    try {
      // Built synchronously so the tap still counts as the gesture for the share sheet.
      blob = buildShareClip({
        original: original.buffer,
        reversed: original.reversed,
        imitation: attempt.buffer,
        imitationReversed: attempt.reversed,
      });
    } catch {
      setResult('failed');
      return;
    }
    setBusy(true);
    setResult(null);
    void shareClip(blob, shareMetaFor(senderName, copierName)).then((r) => {
      setBusy(false);
      setResult(r);
    });
  };

  return (
    <Button
      variant="secondary"
      size="md"
      block
      onClick={save}
      disabled={!original || !attempt || busy}
      icon={<DownloadIcon className="size-5" />}
      className={className}
    >
      <span aria-live="polite" className="min-w-0 truncate">
        {busy ? 'Saving…' : feedback ? (feedback.tone === 'danger' ? 'Couldn’t save. Try again?' : feedback.text) : 'Save this clip'}
      </span>
    </Button>
  );
}

/** SB4: a new sound arrived while this screen was in use. The screen stays; this announces it. */
export function NewSoundBanner({ friend, onGo }: { friend: string; onGo: () => void }) {
  return (
    <div role="status" className="flex shrink-0 items-center gap-3 rounded-button bg-play px-4 py-1 text-play-ink">
      <span className="min-w-0 flex-1 font-display text-body font-semibold [overflow-wrap:anywhere]">
        {friend} sent a new sound.
      </span>
      <button type="button" onClick={onGo} className="min-h-11 shrink-0 rounded-button px-2 font-bold underline">
        Copy it
      </button>
    </div>
  );
}

/** One line of quiet status text under a screen's main content. */
export function Note({ children, tone = 'muted', alert }: { children: ReactNode; tone?: 'muted' | 'warn'; alert?: boolean }) {
  return (
    <p
      role={alert ? 'alert' : undefined}
      className={cx('text-center text-body font-semibold text-balance', tone === 'warn' ? 'text-warn' : 'text-muted')}
    >
      {children}
    </p>
  );
}
