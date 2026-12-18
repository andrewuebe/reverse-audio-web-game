'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { ArrowRightIcon, Cross2Icon, DownloadIcon } from '@radix-ui/react-icons';
import { Button, ICON_INLINE, cx } from '@/components/ui';

/** Chromium's install event (not in lib.dom). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'backtalk:installHintDismissed';

type Platform = 'none' | 'ios';

function readPlatform(): Platform {
  const nav = navigator as Navigator & { standalone?: boolean };
  const standalone =
    nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  if (standalone) return 'none';
  let dismissed = false;
  try {
    dismissed = localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    // storage blocked
  }
  if (dismissed) return 'none';
  const ios =
    /iphone|ipad|ipod/i.test(nav.userAgent) ||
    (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  return ios ? 'ios' : 'none';
}

const noopSubscribe = () => () => {};

export interface InstallHintProps {
  className?: string;
}

/**
 * Dismissible "Add to Home Screen" hint. Android/desktop Chromium: shows an
 * Install button once `beforeinstallprompt` fires. iOS Safari: share-sheet
 * instructions. Hidden when already installed or once dismissed (persisted).
 * Rendered as a compact single-row banner on the Home screen.
 */
export function InstallHint({ className }: InstallHintProps) {
  const platform = useSyncExternalStore<Platform>(noopSubscribe, readPlatform, () => 'none');
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDeferred(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // storage blocked: hide for this session only
    }
  };

  if (dismissed) return null;
  if (!deferred && platform !== 'ios') return null;

  // Compact single-row outline banner (spec 09 geometry, spec 16 paper), ~64px: icon · one line of text (+ iOS how-to) · action · dismiss.
  return (
    <div
      role="note"
      aria-label="Install BackWords"
      className={cx(
        'flex min-h-16 w-full items-center gap-2 rounded-button border-2 border-line bg-surface-2 py-1.5 pr-1 pl-2.5 text-left',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-stage text-[1.25rem] leading-none text-navy"
      >
        <DownloadIcon className="size-[1em]" />
      </span>
      {deferred ? (
        <>
          <p className="min-w-0 flex-1 font-display text-body font-semibold leading-tight text-ink">Get the app</p>
          <Button
            size="md"
            variant="secondary"
            className="shrink-0 px-3"
            onClick={async () => {
              await deferred.prompt();
              await deferred.userChoice.catch(() => undefined);
              setDeferred(null);
            }}
          >
            Install
          </Button>
        </>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="font-display text-body font-semibold leading-tight text-ink">Play it like an app</p>
          <p className="text-note leading-snug text-muted">
            Share <ArrowRightIcon aria-hidden="true" className={ICON_INLINE} />
            <span className="sr-only">, then</span> <span className="text-ink">Add to Home Screen</span>
          </p>
        </div>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss install hint"
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-body text-muted hover:bg-surface hover:text-ink"
      >
        <Cross2Icon aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}

export default InstallHint;
