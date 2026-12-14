'use client';

import { unlockAudio } from '@/audio';
import { getTurnPeople, useGame } from '@/game';
import { Avatar, Button, Screen, avatarColor, cx } from '@/components/ui';
import { TurnHeader, useStopPlaybackOnUnmount } from '@/components/turn';

/**
 * "Don't peek" hand-off cover for both `passToRecorder` and `passToImitator`.
 * Shows nothing about the phrase and plays no audio.
 */
export default function PassScreen() {
  const { state, dispatch } = useGame();
  const { recorder, imitator } = getTurnPeople(state);
  useStopPlaybackOnUnmount();

  const toImitator = state.phase === 'passToImitator';
  const target = (toImitator ? imitator : recorder)?.name || (toImitator ? 'the copycat' : 'the recorder');
  const role = toImitator ? '🦜 Copycat time' : '🤫 Secret recorder';

  const onGo = () => {
    void unlockAudio(); // must run inside the tap (iOS)
    dispatch({ type: 'PASS_CONFIRMED' });
  };

  return (
    <Screen
      top={<TurnHeader />}
      bodyClassName="justify-center"
      actions={
        <Button size="xl" block onClick={onGo}>
          I’m {target}, let’s go
        </Button>
      }
    >
      <div
        className={cx(
          'flex flex-1 flex-col items-center justify-center gap-5 rounded-card px-5 py-8 text-center text-on-color',
          'motion-safe:animate-pop-in',
          avatarColor(target),
        )}
      >
        <p className="rounded-full bg-on-color px-4 py-1.5 font-display text-lead font-semibold text-ink">{role}</p>
        <Avatar name={target} size="lg" className="ring-8 ring-on-color" />
        <h1
          className={cx(
            'font-display font-bold tracking-tight text-balance [overflow-wrap:anywhere]',
            target.length > 9 ? 'text-title' : 'text-hero',
          )}
        >
          Pass the phone to <span className="underline decoration-8 underline-offset-8">{target}</span>
        </h1>
        <p className="text-lead font-semibold opacity-80">
          {toImitator && recorder
            ? `${recorder.name}, hand it over and keep a straight face.`
            : 'Everyone else: no peeking!'}
        </p>
      </div>
    </Screen>
  );
}
