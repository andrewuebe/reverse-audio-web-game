'use client';

import { useState } from 'react';
import { unlockAudio } from '@/audio';
import { getSelectedFormat, useGame, type GameFormat } from '@/game';
import { Button, Screen } from '@/components/ui';
import { InstallHint } from '@/components/pwa';
import { FormatToggle, HowItWorksSheet, Wordmark } from '@/components/onboarding';

/**
 * Spec 05: title screen. Quick play is tap 1 of the ≤3 taps to recording (P8).
 * Spec 09: fits with zero scroll at 390x660 and 360x600 with the install banner showing.
 * Spec 16: paper page, Lottie logo, tagline in the brand face; the primary is the only accent.
 * Spec 12: Classic | Chain toggle (P14). Classic is unchanged; Chain's primary opens Setup.
 */
export default function HomeScreen() {
  const { state, dispatch } = useGame();
  const [howOpen, setHowOpen] = useState(false);
  const format = getSelectedFormat(state);
  const chain = format === 'chain';

  const selectFormat = (f: GameFormat) => dispatch({ type: 'SELECT_FORMAT', format: f });
  const quickPlay = () => {
    void unlockAudio(); // must run inside the gesture (iOS)
    dispatch({ type: 'QUICK_PLAY' });
  };
  const openSetup = () => {
    void unlockAudio();
    dispatch({ type: 'OPEN_SETUP' });
  };
  const openHow = () => setHowOpen(true);

  return (
    <Screen
      fit
      bodyClassName="items-center text-center"
      actions={
        <>
          {chain ? (
            <>
              <Button size="xl" block onClick={openSetup} icon="🔗">
                Start a chain
              </Button>
              <Button variant="ghost" block onClick={openHow}>
                How it works
              </Button>
            </>
          ) : (
            <>
              <Button size="xl" block onClick={quickPlay} icon="⚡">
                Quick play
              </Button>
              <div className="grid grid-cols-2 gap-3">
                <Button variant="secondary" onClick={openSetup} className="px-2">
                  Set up game
                </Button>
                <Button variant="ghost" onClick={openHow} className="px-2">
                  How it works
                </Button>
              </div>
            </>
          )}
          <p className="text-center text-body text-muted short:text-note">
            <span aria-hidden="true">🔒 </span>Audio never leaves your phone.
          </p>
        </>
      }
    >
      {/* `group/home`: the one-liner hides on short viewports only while the InstallHint (role=note) shows. */}
      <div className="group/home relative my-auto flex w-full flex-col items-center gap-8 py-2 short:gap-5 short:py-0 tiny:gap-3">
        <Wordmark className="pt-4 short:pt-2 tiny:pt-1" />
        {/* -mt-2: the logo animation has empty margin at its bottom edge (spec 16 section 7). */}
        <div className="-mt-2 flex max-w-sm flex-col gap-3 short:gap-2">
          {chain ? (
            <>
              <p className="font-brand text-title tracking-normal pr-[0.08em] text-ink text-balance">
                <span className="whitespace-nowrap">Say it.</span> <span className="whitespace-nowrap">Flip it.</span>{' '}
                <span className="whitespace-nowrap text-secondary">Pass it on.</span>
              </p>
              <p className="text-lead text-muted text-balance short:group-has-[[role=note]]/home:hidden">
                Telephone, backwards. One phrase, copied down the line.
              </p>
            </>
          ) : (
            <>
              <p className="font-brand text-title tracking-normal pr-[0.08em] text-ink text-balance">
                <span className="whitespace-nowrap">Say it.</span> <span className="whitespace-nowrap">Flip it.</span>{' '}
                <span className="whitespace-nowrap text-secondary">Copy it.</span>
              </p>
              <p className="text-lead text-muted text-balance short:group-has-[[role=note]]/home:hidden">
                Pass the phone, mimic backwards gibberish, guess what it really said.
              </p>
            </>
          )}
        </div>
        <FormatToggle value={format} onChange={selectFormat} className="max-w-sm" />
        <InstallHint className="max-w-sm" />
      </div>

      <HowItWorksSheet open={howOpen} format={format} onClose={() => setHowOpen(false)} />
    </Screen>
  );
}
