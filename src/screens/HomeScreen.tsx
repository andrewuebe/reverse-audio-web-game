'use client';

import { useState } from 'react';
import { unlockAudio } from '@/audio';
import { useGame } from '@/game';
import { Button, Screen } from '@/components/ui';
import { InstallHint } from '@/components/pwa';
import { HowItWorksSheet, Wordmark } from '@/components/onboarding';

/** Spec 05: title screen. Quick play is tap 1 of the ≤3 taps to recording (P8). */
export default function HomeScreen() {
  const { dispatch } = useGame();
  const [howOpen, setHowOpen] = useState(false);

  const quickPlay = () => {
    void unlockAudio(); // must run inside the gesture (iOS)
    dispatch({ type: 'QUICK_PLAY' });
  };
  const openSetup = () => {
    void unlockAudio();
    dispatch({ type: 'OPEN_SETUP' });
  };

  return (
    <Screen
      className="relative isolate overflow-hidden"
      bodyClassName="items-center text-center"
      actions={
        <>
          <Button size="xl" block onClick={quickPlay} icon={<span className="text-[1.75rem]">⚡</span>}>
            Quick play
          </Button>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={openSetup} className="px-3">
              Set up game
            </Button>
            <Button variant="ghost" onClick={() => setHowOpen(true)} className="px-3">
              How it works
            </Button>
          </div>
          <p className="text-center text-body text-muted">
            <span aria-hidden="true">🔒 </span>Audio never leaves your phone.
          </p>
        </>
      }
    >
      {/* Party lights (decorative) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-16 top-10 size-56 rounded-full bg-team-a/25 blur-3xl" />
        <div className="absolute -right-20 top-1/3 size-64 rounded-full bg-team-b/20 blur-3xl" />
        <div className="absolute bottom-24 left-1/4 size-48 rounded-full bg-accent/15 blur-3xl" />
      </div>

      <div className="relative my-auto flex w-full flex-col items-center gap-8 py-2">
        <Wordmark className="pt-6" />
        <div className="flex max-w-sm flex-col gap-3">
          <p className="font-display text-title font-bold leading-tight text-ink text-balance">
            <span className="whitespace-nowrap">Say it.</span> <span className="whitespace-nowrap">Flip it.</span>{' '}
            <span className="whitespace-nowrap text-accent">Copy it.</span>
          </p>
          <p className="text-lead text-muted text-balance">
            The pass-the-phone game where you mimic backwards gibberish and guess what it really said.
          </p>
        </div>
        <InstallHint className="w-full max-w-sm text-left" />
      </div>

      <HowItWorksSheet open={howOpen} onClose={() => setHowOpen(false)} />
    </Screen>
  );
}
