'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRightIcon, LightningBoltIcon, Link2Icon, LockClosedIcon, PaperPlaneIcon } from '@radix-ui/react-icons';
import { unlockAudio } from '@/audio';
import { getSelectedFormat, useGame, type GameFormat } from '@/game';
import { Button, ICON_INLINE, Screen, cx } from '@/components/ui';
import { InstallHint } from '@/components/pwa';
import { FormatToggle, HowItWorksSheet, Wordmark } from '@/components/onboarding';
import { useYourGames } from '@/remote/client';

/**
 * Spec 05: title screen. Quick play is tap 1 of the ≤3 taps to recording (P8).
 * Spec 09: fits with zero scroll at 390x660 and 360x600 with the install banner showing.
 * Spec 16: paper page, Lottie logo, tagline in the brand face; the primary is the only accent.
 * Spec 12: Classic | Chain toggle (P14). Classic is unchanged; Chain's primary opens Setup.
 * Remote play (docs/remote-play/PRD.md H1, H2, P2): under the toggle, the "Send a sound" entry and
 * "Your games" are links to `/r`, a separate page (never prefetched), so Home itself needs no network. The
 * list comes from device storage and is empty on the server and on the first client render.
 * To keep the zero-scroll fit, short viewports drop the one-liner and the install banner while
 * "Your games" shows, and the logo's floor is lower on the smallest ones.
 */
export default function HomeScreen() {
  const { state, dispatch } = useGame();
  const [howOpen, setHowOpen] = useState(false);
  const yourGames = useYourGames();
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
              <Button size="xl" block onClick={openSetup} icon={<Link2Icon className="size-7 short:size-6" />}>
                Start a chain
              </Button>
              <Button variant="ghost" block onClick={openHow}>
                How it works
              </Button>
            </>
          ) : (
            <>
              <Button size="xl" block onClick={quickPlay} icon={<LightningBoltIcon className="size-7 short:size-6" />}>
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
          {/* P2: true for the two pass-the-phone formats; Back & Forth uploads and says so itself. */}
          <p className="text-center text-body text-muted text-balance short:text-note">
            <LockClosedIcon aria-hidden="true" className={cx(ICON_INLINE, 'text-success')} />{' '}
            {chain ? 'Chain' : 'Classic'} audio never leaves your phone.{' '}
            <Link href="/privacy" prefetch={false} className="font-bold text-ink underline underline-offset-4">
              Privacy
            </Link>
          </p>
        </>
      }
    >
      {/* `group/home`: the one-liner hides on short viewports only while the InstallHint (role=note) shows. */}
      <div className="group/home relative flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-8 py-2 short:gap-5 short:py-0 tiny:gap-3">
        <Wordmark className="pt-4 short:pt-2 tiny:min-h-24 tiny:pt-1" />
        {/* -mt-2: the logo animation has empty margin at its bottom edge (spec 16 section 7). */}
        <div className="-mt-2 flex max-w-sm shrink-0 flex-col gap-3 short:gap-2">
          {chain ? (
            <>
              <p className="font-brand text-title tracking-normal pr-[0.08em] text-ink text-balance">
                <span className="whitespace-nowrap">Say it.</span> <span className="whitespace-nowrap">Flip it.</span>{' '}
                <span className="whitespace-nowrap text-secondary">Pass it on.</span>
              </p>
              <p className="text-lead text-muted text-balance short:group-has-[[role=note]]/home:hidden short:group-has-[[data-your-games]]/home:hidden tiny:hidden">
                Telephone, backwards. One phrase, copied down the line.
              </p>
            </>
          ) : (
            <>
              <p className="font-brand text-title tracking-normal pr-[0.08em] text-ink text-balance">
                <span className="whitespace-nowrap">Say it.</span> <span className="whitespace-nowrap">Flip it.</span>{' '}
                <span className="whitespace-nowrap text-secondary">Copy it.</span>
              </p>
              <p className="text-lead text-muted text-balance short:group-has-[[role=note]]/home:hidden short:group-has-[[data-your-games]]/home:hidden tiny:hidden">
                Pass the phone, mimic backwards gibberish, guess what it really said.
              </p>
            </>
          )}
        </div>
        <FormatToggle value={format} onChange={selectFormat} className="max-w-sm shrink-0" />
        <div className="flex w-full max-w-sm shrink-0 flex-col gap-1">
          <Link
            href="/r"
            prefetch={false}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-button border-2 border-line bg-surface-2 px-3 text-body leading-tight text-muted transition-transform duration-100 active:translate-y-0.5 active:bg-surface max-[379px]:text-note"
          >
            <PaperPlaneIcon aria-hidden="true" className="size-[1.1em] shrink-0 text-secondary" />
            <span>
              Friend not here? <strong className="font-bold text-ink">Send a sound</strong>
            </span>
            <ArrowRightIcon aria-hidden="true" className="size-[1.1em] shrink-0 text-ink" />
          </Link>
          {yourGames.length > 0 && (
            <nav data-your-games aria-label="Your games" className="flex min-w-0 items-center gap-2">
              <p className="shrink-0 font-display text-note font-semibold text-muted">Your games</p>
              {/* One row however many games: it scrolls sideways, so Home never grows taller. */}
              <ul className="-mr-2 flex min-w-0 flex-1 gap-2 overflow-x-auto overscroll-contain py-1 pr-2 [scrollbar-width:none]">
                {yourGames.map((g) => (
                  <li key={g.gameId} className="shrink-0">
                    <Link
                      href={`/r/${g.gameId}`}
                      prefetch={false}
                      className="flex min-h-11 items-center gap-1.5 rounded-full border-2 border-line bg-bg px-3 text-note leading-none text-ink active:bg-surface"
                    >
                      <span className="max-w-[9rem] truncate font-bold">{g.friendName ?? 'Your friend'}</span>
                      <span className="text-muted">Resume</span>
                      <ArrowRightIcon aria-hidden="true" className="size-[1em] shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>
        <InstallHint className="max-w-sm shrink-0 short:group-has-[[data-your-games]]/home:hidden" />
      </div>

      <HowItWorksSheet open={howOpen} format={format} onClose={() => setHowOpen(false)} />
    </Screen>
  );
}
