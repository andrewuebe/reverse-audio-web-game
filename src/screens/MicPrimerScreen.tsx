'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeftIcon, CheckIcon, CircleBackslashIcon, ExclamationTriangleIcon, GlobeIcon, HandIcon, LinkBreak2Icon, LockClosedIcon, ReloadIcon } from '@radix-ui/react-icons';
import { getMicPermission, requestMic, unlockAudio, type MicErrorReason } from '@/audio';
import { useGame } from '@/game';
import { track } from '@/lib/track';
import { MicIcon } from '@/components/audio';
import { Button, Screen, cx } from '@/components/ui';
import { DeniedHelp, useBrowserInfo } from '@/components/onboarding';

type Status = 'checking' | 'idle' | 'asking' | MicErrorReason;

/**
 * Spec 05: friendly explanation before the system mic prompt (P8 tap 2).
 * Skips itself (MIC_READY on mount) when permission is already granted.
 */
export default function MicPrimerScreen() {
  const { dispatch } = useGame();
  const [status, setStatus] = useState<Status>('checking');
  const { platform, inApp } = useBrowserInfo();

  useEffect(() => {
    let cancelled = false;
    getMicPermission().then((p) => {
      if (cancelled) return;
      if (p === 'granted') dispatch({ type: 'MIC_READY' });
      else setStatus(p === 'denied' ? 'denied' : p === 'unsupported' ? 'unsupported' : 'idle');
    });
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  const turnOn = async () => {
    void unlockAudio(); // inside the tap gesture (iOS)
    setStatus('asking');
    const r = await requestMic();
    track('mic_permission', { result: r.ok ? 'granted' : r.reason }); // PRD metric: ≥85% grant
    if (r.ok) dispatch({ type: 'MIC_READY' });
    else setStatus(r.reason);
  };

  if (status === 'checking') return null; // no flash before the permission check resolves

  const failed = status !== 'idle' && status !== 'asking';
  const copy = COPY[status === 'asking' ? 'idle' : status];

  // Idle/asking fits with zero scroll (spec 09); the help states may scroll under a sticky "Try again".
  return (
    <Screen
      fit={!failed}
      top={
        <Button variant="ghost" size="md" onClick={() => dispatch({ type: 'QUIT' })} className="-ml-3 px-3 text-lead">
          <ArrowLeftIcon aria-hidden="true" className="size-[1em] shrink-0" /> Home
        </Button>
      }
      bodyClassName="items-center text-center"
      actions={
        <Button size="xl" block onClick={turnOn} disabled={status === 'asking'} icon={failed ? <ReloadIcon className="size-7 short:size-6" /> : <MicIcon className="size-7 short:size-6" />}>
          {status === 'asking' ? 'Tap “Allow”…' : failed ? 'Try again' : 'Turn on the mic'}
        </Button>
      }
    >
      <div className="my-auto flex w-full max-w-md flex-col items-center gap-6 py-2 short:gap-4 short:py-1">
        <div
          aria-hidden="true"
          className={cx(
            'relative flex shrink-0 items-center justify-center rounded-full motion-safe:animate-pop-in',
            failed ? 'size-24 border-2 border-warn bg-warn/15 text-warn short:size-18' : 'size-32 bg-stage sticker short:size-22',
          )}
        >
          {/* The lavender pulse lives on its own layer: pulse-ring animates box-shadow, which would replace the sticker's extrusion. */}
          {!failed && (
            <span className="pointer-events-none absolute -inset-[3px] rounded-full text-secondary motion-safe:animate-pulse-ring" />
          )}
          <span className={cx('flex leading-none', failed ? 'text-[3rem] short:text-[2.5rem]' : 'text-[4rem] text-navy short:text-[2.75rem]')}>
            {copy.icon}
          </span>
        </div>

        <div className="flex flex-col gap-3 short:gap-2">
          <h1 className="font-display text-title font-bold tracking-tight text-balance">{copy.title}</h1>
          <p className="text-lead text-muted text-balance" role={failed ? 'alert' : undefined}>
            {status === 'unsupported' && inApp
              ? 'Looks like you opened this inside another app, and it won’t share the mic. Open this page in Safari or Chrome instead.'
              : copy.body}
          </p>
        </div>

        {!failed && (
          <ul className="flex w-full flex-col gap-3 rounded-card border-2 border-line bg-surface-2 p-5 text-left short:gap-2 short:p-4">
            {PERKS.map((perk) => (
              <li key={perk.text} className="flex items-center gap-3 text-body">
                <span aria-hidden="true" className="flex w-7 shrink-0 justify-center text-[1.5rem] leading-none">
                  {perk.icon}
                </span>
                {perk.text}
              </li>
            ))}
          </ul>
        )}

        {status === 'denied' && <DeniedHelp platform={platform} />}
        {status === 'unsupported' && <CopyLinkButton />}
      </div>
    </Screen>
  );
}

// One line each at 360px wide (spec 09).
const PERKS = [
  { icon: <MicIcon className="size-[1em] text-rec" />, text: 'Clips are 5 seconds max.' },
  { icon: <LockClosedIcon className="size-[1em] text-success" />, text: 'Nothing gets uploaded.' },
  { icon: <HandIcon className="size-[1em] text-secondary" />, text: 'Tap Allow when asked.' },
] as const;

const COPY: Record<Exclude<Status, 'checking' | 'asking'>, { icon: ReactNode; title: string; body: string }> = {
  idle: {
    icon: <MicIcon className="size-[1em]" />,
    title: 'Lend us your voice',
    body: 'We need the mic to record you and flip it backwards.',
  },
  denied: {
    icon: <CircleBackslashIcon className="size-[1em]" />,
    title: 'The mic is blocked',
    body: 'No worries, you can switch it back on in a few taps:',
  },
  unsupported: {
    icon: <GlobeIcon className="size-[1em]" />,
    title: 'This browser can’t use the mic',
    body: 'BackWords needs a secure (https) page in an up-to-date browser. Try opening it in Safari or Chrome.',
  },
  'no-device': {
    icon: <LinkBreak2Icon className="size-[1em]" />,
    title: 'No mic found',
    body: 'Connect a microphone or headset, then try again.',
  },
  error: {
    icon: <ExclamationTriangleIcon className="size-[1em]" />,
    title: 'The mic hiccuped',
    body: 'Something went wrong starting the mic. Close other apps that might be using it, then try again.',
  },
};

function CopyLinkButton() {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
      block
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          setCopied(true);
        } catch {
          // clipboard blocked: nothing else to do
        }
      }}
    >
      {copied ? (
        <>
          Link copied
          <CheckIcon aria-hidden="true" className="size-6 shrink-0 text-success" />
        </>
      ) : (
        'Copy link to this page'
      )}
    </Button>
  );
}
