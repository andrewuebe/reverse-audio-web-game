'use client';

import { useState, type ReactNode } from 'react';
import {
  ArrowLeftIcon,
  CheckIcon,
  CircleBackslashIcon,
  ExclamationTriangleIcon,
  GlobeIcon,
  LinkBreak2Icon,
  ReloadIcon,
} from '@radix-ui/react-icons';
import { Button, Card, Screen } from '@/components/ui';
import { DeniedHelp, useBrowserInfo } from '@/components/onboarding';
import { browserShareEnv, copyLink } from '../share';

/** The mic failures a recorder can end in (`isMicFailure` in `@/audio`). */
export type MicBlockReason = 'denied' | 'unsupported' | 'no-device' | 'mic-lost';

export interface MicBlockedProps {
  reason: MicBlockReason;
  /**
   * The request was refused while the permission still read `prompt`, so no browser prompt was
   * shown (PRD CO5: on iPhone, the browser app's Microphone switch is off in iOS Settings).
   */
  silent: boolean;
  /** A retry is asking for the mic right now. */
  asking: boolean;
  onRetry(): void;
  onBack(): void;
}

const COPY: Record<MicBlockReason, { icon: ReactNode; title: string; body: string }> = {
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
  'mic-lost': {
    icon: <ExclamationTriangleIcon className="size-[1em]" />,
    title: 'The mic hiccuped',
    body: 'Something went wrong with the mic. Close other apps that might be using it, then try again.',
  },
};

/**
 * The record screen's stand-in when the microphone cannot be used. Same look and help as the
 * local game's mic primer (`MicPrimerScreen`), without its dependence on the local game state.
 * Like there, the help may scroll under the sticky "Try again".
 */
export function MicBlocked({ reason, silent, asking, onRetry, onBack }: MicBlockedProps) {
  const { platform, inApp } = useBrowserInfo();
  const copy = COPY[reason];
  // An in-app browser (a chat app's own web view) is the usual cause whatever the error says.
  const openElsewhere = inApp || reason === 'unsupported';

  return (
    <Screen
      top={
        <Button variant="ghost" size="md" onClick={onBack} className="-ml-3 px-3 text-lead">
          <ArrowLeftIcon aria-hidden="true" className="size-[1em] shrink-0" /> Back
        </Button>
      }
      bodyClassName="items-center text-center"
      actions={
        <Button size="xl" block onClick={onRetry} disabled={asking} icon={<ReloadIcon className="size-7 short:size-6" />}>
          {asking ? 'Tap “Allow”…' : 'Try again'}
        </Button>
      }
    >
      <div className="my-auto flex w-full max-w-md flex-col items-center gap-6 py-2 short:gap-4 short:py-1">
        <div
          aria-hidden="true"
          className="flex size-24 shrink-0 items-center justify-center rounded-full border-2 border-warn bg-warn/15 text-[3rem] leading-none text-warn short:size-18 short:text-[2.5rem]"
        >
          {copy.icon}
        </div>

        <div className="flex flex-col gap-3 short:gap-2">
          <h1 className="font-display text-title font-bold tracking-tight text-balance">
            {inApp ? 'Open in Safari or Chrome to record' : copy.title}
          </h1>
          <p className="text-lead text-muted text-balance" role="alert">
            {inApp
              ? 'Looks like you opened this inside another app, and it won’t share the mic. Open this page in Safari or Chrome instead.'
              : copy.body}
          </p>
        </div>

        {openElsewhere && <CopyPageLink />}

        {reason === 'denied' && !inApp && (
          <>
            {silent && (
              <Card tone="raised" className="flex w-full flex-col gap-2 text-left">
                <p className="font-display text-lead font-bold">No pop-up asking for the mic?</p>
                <p className="text-body">
                  Turn on the microphone for this browser: <strong>Settings → Apps → your browser → Microphone</strong>,
                  then reload this page.
                </p>
              </Card>
            )}
            <DeniedHelp platform={platform} />
          </>
        )}
      </div>
    </Screen>
  );
}

function CopyPageLink() {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copy = async () => {
    const outcome = await copyLink(window.location.href, browserShareEnv());
    setState(outcome === 'copied' ? 'copied' : 'failed');
  };
  return (
    <div className="flex w-full flex-col gap-2">
      <Button variant="secondary" block onClick={copy}>
        {state === 'copied' ? (
          <>
            Link copied
            <CheckIcon aria-hidden="true" className="size-6 shrink-0 text-success" />
          </>
        ) : (
          'Copy link to this page'
        )}
      </Button>
      {state === 'failed' && (
        <p role="alert" className="text-body text-muted">
          Couldn’t copy. Copy the address from the bar at the top instead.
        </p>
      )}
    </div>
  );
}
