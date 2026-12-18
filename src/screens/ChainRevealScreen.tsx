'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { SpeakerLoudIcon, StarFilledIcon } from '@radix-ui/react-icons';
import { buildSequenceClip, unlockAudio, type ShareResult } from '@/audio';
import { PlayIcon, StopIcon } from '@/components/audio';
import {
  ChainHeadline,
  ChainLinkRow,
  ChainShare,
  HEAR_LABEL_FULL_MAX,
  PhraseRow,
  chainLine,
  chainShareMeta,
  clipKindForPosition,
  linkSubLabel,
  nameOr,
  phraseRowText,
  refKey,
  useChainPlayer,
  type ChainClip,
} from '@/components/chain';
import { Confetti } from '@/components/turn';
import { BigTitle, Button, Card, ICON_INLINE, Screen, cx } from '@/components/ui';
import { getChainLinks, getChainShareOrder, getClipByRef, getPlayer, useGame, type ClipRef } from '@/game';
import { track } from '@/lib/track';

/** Gap between the target and the ending in the headline auto-play (UX spec). */
const HEADLINE_GAP_SEC = 0.6;
/** Gap between links in "Play the whole chain" (UX spec). */
const CHAIN_GAP_SEC = 0.5;
/** How long the confetti burst stays mounted after "Play the reveal". */
const CONFETTI_MS = 3500;
/** Play again ignores taps this long after it replaces "Hear what Ana said" (double-tap guard). */
const PLAY_AGAIN_GUARD_MS = 700;

const ORIGINAL_REF: ClipRef = { turnIndex: 0, kind: 'original' };

interface Row {
  position: number;
  name: string;
  key: string;
  buffer: AudioBuffer | undefined;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/**
 * Chain reveal (spec 14, phase `chainReveal`). One screen: a "Gather round" cover whose tap
 * starts the headline auto-play (target, then where it ended), then the headline pair, the
 * phrase row, "Play the whole chain" and a scrolling list of every link with Share / Change
 * players / Home at its end. The sticky footer holds the one accent: "Hear what Ana said" + play icon
 * until the original has played, then "Play again". No verdicts, points or badges (RV5).
 */
export default function ChainRevealScreen() {
  const { state, dispatch } = useGame();
  const { gameId } = state;
  const player = useChainPlayer();
  const [stage, setStage] = useState<'gather' | 'reveal'>('gather');
  const [originalHeard, setOriginalHeard] = useState(false);
  const [confetti, setConfetti] = useState(false);
  const rowEls = useRef(new Map<string, HTMLLIElement>());
  // The footer turns into "Play again" under the finger: a double tap on "Hear what Ana said"
  // must not end the reveal, so Play again only arms a moment after the swap.
  const [playAgainArmed, setPlayAgainArmed] = useState(false);

  const { rows, original, phrase, nextStarter } = useMemo(() => {
    const rows: Row[] = getChainLinks(state).map((l) => ({
      position: l.position,
      name: nameOr(getPlayer(state, l.playerId)?.name, `Player ${l.position}`),
      key: refKey(l.take),
      buffer: getClipByRef(gameId, l.take),
    }));
    return {
      rows,
      original: getClipByRef(gameId, ORIGINAL_REF),
      phrase: state.turns[0]?.promptText,
      // Play again rotates [a, b, c] → [b, c, a]: player 2 starts next (A1).
      nextStarter: nameOr(state.settings?.players[1]?.name, 'Player 2'),
    };
  }, [state, gameId]);

  const first = rows[0];
  const last = rows[rows.length - 1];
  const starter = first?.name ?? 'Player 1';
  const ender = last?.name ?? 'Someone';
  const originalKey = refKey(ORIGINAL_REF);
  const active = player.active;
  const playingAll = active?.mode === 'all';

  // Ring the active row during "Play the whole chain" and keep it in view.
  useEffect(() => {
    if (!active || active.mode !== 'all') return;
    rowEls.current
      .get(active.key)
      ?.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [active]);

  useEffect(() => {
    if (!originalHeard) return;
    const t = setTimeout(() => setPlayAgainArmed(true), PLAY_AGAIN_GUARD_MS);
    return () => clearTimeout(t);
  }, [originalHeard]);

  useEffect(() => {
    if (!confetti) return;
    const t = setTimeout(() => setConfetti(false), CONFETTI_MS);
    return () => clearTimeout(t);
  }, [confetti]);

  const withBuffer = (r: Row | undefined): ChainClip[] => (r?.buffer ? [{ key: r.key, buffer: r.buffer }] : []);

  /** Single-clip toggle: tapping the playing clip stops it; anything else replaces what's playing. */
  const toggle = (key: string, buffer: AudioBuffer | undefined, link: number, kind: 'target' | 'take' | 'original') => {
    if (active?.key === key) {
      player.stop();
      return;
    }
    if (!buffer) return;
    player.play({ key, buffer });
    track('chain_clip_played', { gameId, link, kind });
  };

  const startReveal = () => {
    void unlockAudio(); // inside the tap (iOS)
    setStage('reveal');
    setConfetti(true);
    // Target, 0.6 s, ending; once. Any later tap replaces it (useChainPlayer is one-voice).
    player.playSequence([...withBuffer(first), ...(rows.length > 1 ? withBuffer(last) : [])], 'auto', HEADLINE_GAP_SEC);
  };

  const playOriginal = () => {
    setOriginalHeard(true);
    toggle(originalKey, original, 1, 'original');
  };

  const playAgain = () => {
    if (!playAgainArmed) return;
    go('PLAY_AGAIN');
  };

  const playWholeChain = () => {
    if (playingAll) {
      player.stop();
      return;
    }
    const clips = rows.flatMap(withBuffer);
    if (clips.length === 0) return;
    player.playSequence(clips, 'all', CHAIN_GAP_SEC);
    track('chain_clip_played', { gameId, link: rows.length, kind: 'all' });
  };

  const go = (type: 'PLAY_AGAIN' | 'NEW_GAME' | 'QUIT') => {
    player.stop();
    dispatch({ type });
  };

  if (stage === 'gather') {
    return (
      <Screen
        fit
        actions={
          <Button size="xl" block onClick={startReveal} icon={<PlayIcon className="size-7 short:size-6" />}>
            Play the reveal
          </Button>
        }
      >
        <Card
          tone="stage"
          className="flex min-h-0 flex-1 flex-col items-center justify-center-safe gap-4 text-center short:gap-3"
        >
          <p
            aria-hidden="true"
            className="flex text-mega leading-none short:text-[3.5rem] tiny:text-5xl motion-safe:animate-pop-in"
          >
            {/* A sun disc exactly one line (1em) tall, so the card is the height it was. */}
            <span className="flex size-[1em] items-center justify-center rounded-full bg-sun text-navy">
              <StarFilledIcon className="size-[0.6em]" />
            </span>
          </p>
          <BigTitle size="hero">Chain complete!</BigTitle>
          <p className="text-lead text-muted">Everyone, huddle up. Volume&nbsp;up&nbsp;
            <SpeakerLoudIcon aria-hidden="true" className={cx(ICON_INLINE, 'text-secondary')} />
          </p>
        </Card>
      </Screen>
    );
  }

  const phraseRow = phraseRowText(starter, phrase, originalHeard);
  const hearFull = starter.length <= HEAR_LABEL_FULL_MAX;

  const footer = !originalHeard ? (
    <Button
      size="xl"
      block
      onClick={playOriginal}
      aria-label={`Hear what ${starter} said`}
      className="px-4! max-[379px]:text-[1.375rem]!"
    >
      <span className="flex min-w-0 items-center">
        <span className="shrink-0">Hear what&nbsp;</span>
        <span className="min-w-0 truncate">{starter}</span>
        {/* Non-breaking: a leading plain space in a flex item collapses ("Anasaid"). */}
        <span className="inline-flex shrink-0 items-center">
          {hearFull && '\u00a0said'}
          <PlayIcon className="ml-[0.3em] size-[0.8em]" />
        </span>
      </span>
    </Button>
  ) : (
    <Button
      size="xl"
      block
      onClick={playAgain}
      aria-label={`Play again. ${nextStarter} starts next`}
      className="px-4!"
    >
      <span className="flex min-w-0 flex-col items-center gap-0.5">
        <span>Play again</span>
        <span className="max-w-full truncate font-sans text-note font-bold">{nextStarter} starts next</span>
      </span>
    </Button>
  );

  return (
    <Screen fit bodyClassName="gap-3 short:gap-2" actions={footer}>
      {confetti && <Confetti />}

      <h1 className="shrink-0 truncate text-center font-display text-body font-bold text-muted">
        {chainLine(rows.map((r) => r.name))}
      </h1>

      <ChainHeadline
        target={{
          title: 'The target',
          sub: `${starter}, backwards`,
          playing: active?.key === first?.key,
          disabled: !first?.buffer,
          onTap: () => first && toggle(first.key, first.buffer, 1, 'target'),
        }}
        ending={{
          title: 'Where it ended',
          sub: `${ender}’s copy`,
          playing: !!last && rows.length > 1 && active?.key === last.key,
          disabled: !last?.buffer || rows.length < 2,
          onTap: () => last && toggle(last.key, last.buffer, last.position, 'take'),
        }}
      />

      <PhraseRow
        text={phraseRow.text}
        quoted={phraseRow.quoted}
        playing={active?.key === originalKey}
        disabled={!original}
        onTap={playOriginal}
      />

      <Button
        variant="secondary"
        block
        aria-pressed={playingAll}
        aria-label={playingAll ? 'Stop playing the whole chain' : 'Play the whole chain'}
        icon={playingAll ? <StopIcon className="size-5" /> : <PlayIcon className="size-5" />}
        disabled={!rows.some((r) => r.buffer)}
        onClick={playWholeChain}
        className={cx('shrink-0 tiny:min-h-12', playingAll && 'border-play! bg-play! text-play-ink!')}
      >
        {playingAll ? 'Stop' : 'Play the whole chain'}
      </Button>

      <p className="shrink-0 text-center font-display text-body font-semibold text-secondary">
        Who got closest? Argue it out.
      </p>

      {/* The only scrolling region: every link, then share and the way out. */}
      <div className="-mx-2 min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
        <ol aria-label="Every link in the chain" className="flex flex-col gap-2">
          {rows.map((r) => (
            <ChainLinkRow
              key={r.key}
              ref={(el) => {
                if (el) rowEls.current.set(r.key, el);
                else rowEls.current.delete(r.key);
              }}
              position={r.position}
              name={r.name}
              sub={linkSubLabel(r.position)}
              playing={active?.key === r.key}
              disabled={!r.buffer}
              onTap={() => toggle(r.key, r.buffer, r.position, clipKindForPosition(r.position))}
            />
          ))}
        </ol>

        <div className="mt-5 flex flex-col gap-3 short:mt-4">
          <ChainShare
            build={() => buildSequenceClip(getChainShareOrder(state).map((ref) => getClipByRef(gameId, ref)))}
            meta={chainShareMeta(starter, ender)}
            onStart={player.stop}
            onResult={(result: ShareResult) =>
              track('clip_shared', { gameId, format: 'chain', links: rows.length, result })
            }
          />
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" size="md" className="min-h-14! px-3!" onClick={() => go('NEW_GAME')}>
              Change players
            </Button>
            <Button variant="secondary" size="md" className="min-h-14! px-3!" onClick={() => go('QUIT')}>
              Home
            </Button>
          </div>
        </div>
      </div>
    </Screen>
  );
}
