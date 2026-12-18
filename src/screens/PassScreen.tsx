'use client';

import { ArrowRightIcon, CopyIcon, EyeNoneIcon } from '@radix-ui/react-icons';
import { unlockAudio } from '@/audio';
import { getLinkPosition, getTurnPeople, useGame } from '@/game';
import { Avatar, Button, Card, Screen, cx } from '@/components/ui';
import { TurnHeader, useStopPlaybackOnUnmount } from '@/components/turn';

/**
 * "Don't peek" hand-off cover for both `passToRecorder` and `passToImitator`.
 * Shows nothing about the phrase and plays no audio. A stage card (no colour flood):
 * the avatar is the only place the player's colour appears; the button is the only accent.
 *
 * Chain (UX-SPEC "Pass"): the role chip becomes the text counter "Link k of N" (P25, so the
 * header drops its own counter) and the room is told to cover their ears (P24). In Chain,
 * `passToRecorder` only appears after Play again (the new starter, link 1).
 */
export default function PassScreen() {
  const { state, dispatch } = useGame();
  const { recorder, imitator } = getTurnPeople(state);
  const link = getLinkPosition(state); // Chain only
  useStopPlaybackOnUnmount();

  const toImitator = state.phase === 'passToImitator';
  const target = (toImitator ? imitator : recorder)?.name || (toImitator ? 'the copycat' : 'the recorder');
  const role = link
    ? `Link ${link.position} of ${link.total}`
    : toImitator
      ? 'Copycat time'
      : 'Secret recorder';
  const RoleIcon = toImitator ? CopyIcon : EyeNoneIcon;
  // Classic copy unchanged. Chain: whoever holds the phone (this hop's recorder, who just
  // recorded) hands it over; there is no known holder before the starter after Play again.
  const body = link
    ? toImitator && recorder
      ? `${recorder.name}, hand it over. Everyone else: cover your ears!`
      : 'Everyone else: cover your ears!'
    : toImitator && recorder
      ? `${recorder.name}, hand it over and keep a straight face.`
      : 'Everyone else: no peeking!';
  // Names up to 12 letters keep the full "let’s go" (fits the 288px label at 360px wide);
  // longer ones drop to "I’m Name" + an arrow, and the name itself truncates as a last resort.
  const longName = target.length > 12;

  const onGo = () => {
    void unlockAudio(); // must run inside the tap (iOS)
    dispatch({ type: 'PASS_CONFIRMED' });
  };

  return (
    <Screen
      fit
      top={<TurnHeader showCounter={!link} />}
      actions={
        <Button size="xl" block onClick={onGo} className="px-4! max-[379px]:text-[1.375rem]!">
          <span className="flex min-w-0 items-center">
            <span className="shrink-0">I’m&nbsp;</span>
            <span className="min-w-0 truncate">{target}</span>
            <span className="inline-flex shrink-0 items-center">
              {longName ? <ArrowRightIcon aria-hidden="true" className="ml-[0.25em] size-[0.9em]" /> : ', let’s go'}
            </span>
          </span>
        </Button>
      }
    >
      <Card
        tone="stage"
        className={cx(
          'flex min-h-0 flex-1 flex-col items-center justify-center-safe gap-5 text-center short:gap-4 tiny:gap-3',
          'motion-safe:animate-[pop-in_220ms_ease-out_both]',
        )}
      >
        <p className="flex items-center gap-2 rounded-full bg-surface px-4 py-1.5 font-sans text-body font-bold leading-tight text-muted">
          <RoleIcon aria-hidden="true" className="size-[1.1em] shrink-0" />
          {role}
        </p>
        <Avatar name={target} size="lg" className="tiny:size-16" />
        <h1
          className={cx(
            'pr-[0.08em] font-brand tracking-normal text-ink text-balance [overflow-wrap:anywhere]',
            target.length > 9 ? 'text-title' : 'text-hero',
          )}
        >
          Pass the phone to{' '}
          <span className="underline decoration-secondary decoration-4 underline-offset-[0.12em]">{target}</span>
        </h1>
        <p className="text-body font-semibold text-muted text-balance">{body}</p>
      </Card>
    </Screen>
  );
}
