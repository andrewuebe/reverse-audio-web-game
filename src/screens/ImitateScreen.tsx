'use client';

import { useState } from 'react';
import { ArrowRightIcon, CopyIcon, RocketIcon, SpeakerLoudIcon, StarFilledIcon, UpdateIcon } from '@radix-ui/react-icons';
import { ListenPips, PlayButton } from '@/components/audio';
import {
  MAX_LISTENS,
  getClipByRef,
  getCurrentTurn,
  getLinkPosition,
  getListenSource,
  getListensLeft,
  getTurnPeople,
  isListenLimited,
  setClip,
  useGame,
} from '@/game';
import { BigTitle, Card, ICON_INLINE, Screen, cx } from '@/components/ui';
import {
  RecordStage,
  TakeActions,
  TakeCard,
  TurnHeader,
  useStopPlaybackOnUnmount,
  useTurnRecorder,
} from '@/components/turn';

/**
 * Player B listens to the reversed original and records an imitation. Listens are free
 * by default and stay available after a take; the 3-play cap (P7) is an opt-in setting (P26).
 * Never shows the prompt text or plays the forward original.
 *
 * Layout (spec 09): compact title, listen card, record stage as the flexible centre.
 * Listen is the accent action while the mic is locked; once unlocked it drops to
 * secondary so the record button leads, and after a take the confirm is the only accent.
 *
 * Chain (UX-SPEC "Listen and copy"): the clip comes from `getListenSource` (link 2: the
 * reversed original; links 3+: the previous link's raw take). Links 3+ never mention
 * reversal. Play back is the take forwards; nothing here ever plays a reversed take of
 * the player's own (`imitationReversed` is stored but unused in Chain v1).
 */
export default function ImitateScreen() {
  const { state, dispatch } = useGame();
  const turn = getCurrentTurn(state);
  const { recorder, imitator } = getTurnPeople(state);
  const { rec, take, problem } = useTurnRecorder();
  const [playing, setPlaying] = useState(false);
  useStopPlaybackOnUnmount();

  if (!turn) return null;
  const b = imitator?.name || 'Copycat';
  // Classic: always this turn's `reversed` (getListenSource), so behaviour is unchanged.
  const clip = getClipByRef(state.gameId, getListenSource(state, turn));
  const link = getLinkPosition(state); // Chain only
  // The 3-listen cap is an opt-in game setting (P26). Without it `left` is Infinity and
  // the listen button stays live for the whole turn, including after a take.
  const limited = isListenLimited(state);
  const left = getListensLeft(turn, limited);
  const busy = rec.status === 'recording' || rec.status === 'processing';
  // No clip (e.g. dev skip) → nothing to listen to, so don't lock the mic.
  const unlocked = turn.listensUsed > 0 || !clip;
  const outOfListens = left === 0 && !playing;

  // Copy per format. In Chain, link 2 hears the reversed original; links 3+ hear the
  // previous player (this hop's recorder) raw.
  const firstCopier = !link || link.position === 2;
  const kicker = link ? `Link ${link.position} of ${link.total}` : 'Copycat';
  const title = firstCopier
    ? 'Copy this backwards sound'
    : recorder
      ? `Copy ${recorder.name}’s sound`
      : 'Copy this sound';
  const recordHint = firstCopier ? 'Copy every weird sound!' : 'Copy it exactly as you hear it.';
  const confirmLabel = !link ? 'Flip it!' : link.position === link.total ? 'Finish the chain' : 'Pass it on';
  const ConfirmIcon = !link ? UpdateIcon : link.position === link.total ? StarFilledIcon : ArrowRightIcon;

  const flip = () => {
    if (!take) return;
    // Store before dispatching: the dispatch unmounts this screen.
    setClip(state.gameId, turn.index, 'imitation', take.buffer);
    setClip(state.gameId, turn.index, 'imitationReversed', take.reversed);
    dispatch({ type: 'IMITATION_RECORDED' });
  };

  return (
    <Screen
      fit
      top={<TurnHeader who={b} />}
      bodyClassName="gap-5 short:gap-3"
      actions={
        take ? (
          <TakeActions
            buffer={take.buffer}
            playLabel="Play back"
            confirmLabel={confirmLabel}
            confirmIcon={<ConfirmIcon aria-hidden="true" className="size-7 shrink-0 short:size-6" />}
            onRetake={rec.reset}
            onConfirm={flip}
          />
        ) : undefined
      }
    >
      {/* The header already names the copycat; the kicker is flavour and steps aside on tiny screens.
          Chain: the header already shows "Link x/N", so the kicker also steps aside on short screens,
          leaving room for a two-line "Copy {long name}’s sound". */}
      <BigTitle
        kicker={
          <span className={cx('inline-flex items-center gap-2', link ? 'short:hidden' : 'tiny:hidden')}>
            <CopyIcon aria-hidden="true" className="size-[1.1em] shrink-0" />
            {kicker}
          </span>
        }
        className={cx('shrink-0 short:gap-1', link && '[overflow-wrap:anywhere]')}
      >
        {title}
      </BigTitle>

      <Card
        tone="raised"
        className={cx(
          'flex shrink-0 flex-col items-center gap-3 short:gap-2 tiny:p-3',
          'transition-shadow duration-150',
          playing && 'ring-4 ring-inset ring-play',
        )}
      >
        {clip ? (
          <>
            <PlayButton
              buffer={clip}
              label={turn.listensUsed === 0 ? 'Listen' : 'Listen again'}
              playingLabel="Listening…"
              variant={unlocked ? 'secondary' : 'primary'}
              size={unlocked ? 'lg' : 'xl'}
              block
              disabled={outOfListens || busy}
              onPlayStart={() => {
                setPlaying(true);
                dispatch({ type: 'LISTEN_USED' });
              }}
              onEnded={() => setPlaying(false)}
            />
            {limited && (
              <div className="flex items-center gap-3">
                <ListenPips remaining={left} total={MAX_LISTENS} showLabel={!outOfListens} />
                {outOfListens && (
                  <p className="text-body font-semibold text-muted">
                    Go with your gut <RocketIcon aria-hidden="true" className={ICON_INLINE} />
                  </p>
                )}
              </div>
            )}
            {/* Chain secrecy is copy only (P24): shown while listens remain. */}
            {link && !outOfListens && (
              // Tight leading (and note size on tiny screens) so the review state still fits 360x600
              // with a two-line "Copy {long name}’s sound" title (QA spec 15).
              <p className="text-center text-body leading-snug font-semibold text-muted tiny:text-note">
                Hold the phone to your ear <SpeakerLoudIcon aria-hidden="true" className={cx(ICON_INLINE, 'text-secondary')} />
              </p>
            )}
          </>
        ) : (
          <p className="text-center text-body text-muted">No sound to copy this time, just wing it!</p>
        )}
      </Card>

      {take ? (
        <div className="flex min-h-0 flex-1 flex-col justify-center-safe">
          <TakeCard
            buffer={take.buffer}
            durationSec={take.durationSec}
            title={
              <>
                Nice copy! <CopyIcon aria-hidden="true" className={cx(ICON_INLINE, 'text-secondary')} />
              </>
            }
            className="tiny:p-3"
          />
        </div>
      ) : (
        <RecordStage
          rec={rec}
          problem={problem}
          hint={recordHint}
          disabled={!unlocked}
          lockedHint="Listen first, then copy it"
          className="min-h-0 flex-1"
        />
      )}
    </Screen>
  );
}
