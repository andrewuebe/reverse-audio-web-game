'use client';

import Link from 'next/link';
import { ReloadIcon } from '@radix-ui/react-icons';
import { SpinnerIcon } from '@/components/audio';
import { BigTitle, Button, Screen } from '@/components/ui';

const HOME_LINK =
  'inline-flex min-h-12 w-full items-center justify-center rounded-button px-4 font-sans text-body font-bold leading-none text-ink hover:bg-surface active:bg-surface';

/** Also the prerendered shell: it must not depend on the URL or on anything stored. */
export function LoadingScreen() {
  return (
    <Screen fit center>
      <div role="status" className="flex flex-col items-center gap-4 text-center">
        <SpinnerIcon className="size-12 text-secondary motion-safe:animate-spin" />
        <p className="font-display text-lead font-semibold text-muted">Loading…</p>
      </div>
    </Screen>
  );
}

export function ErrorScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <Screen
      fit
      center
      actions={
        <>
          <Button size="xl" block onClick={onRetry} icon={<ReloadIcon className="size-7 short:size-6" />}>
            Try again
          </Button>
          <Link href="/" className={HOME_LINK}>
            Back to Home
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-center">
        <BigTitle>Couldn’t load this game</BigTitle>
        <p className="text-lead text-muted">Check your connection, then try again.</p>
      </div>
    </Screen>
  );
}

/** L3: an expired, deleted or unknown link. `friend` is null when this device never knew the name. */
export function ExpiredScreen({ friend, onFresh }: { friend: string | null; onFresh: () => void }) {
  return (
    <Screen
      fit
      center
      actions={
        <>
          <Button size="xl" block onClick={onFresh} className="px-4! text-[1.375rem]!">
            {friend ? (
              <span className="flex min-w-0 items-center">
                <span className="shrink-0 whitespace-pre">Send </span>
                <span className="min-w-0 truncate">{friend}</span>
                <span className="shrink-0 whitespace-pre"> a fresh sound</span>
              </span>
            ) : (
              'Send a fresh sound'
            )}
          </Button>
          <Link href="/" className={HOME_LINK}>
            Back to Home
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-center">
        <BigTitle>This one went quiet.</BigTitle>
        <p className="text-lead text-muted text-balance">Games fade after 2 days without a new sound.</p>
      </div>
    </Screen>
  );
}
