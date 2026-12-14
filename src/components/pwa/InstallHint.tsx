'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Button, Card, cx } from '@/components/ui';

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
 * Exported for the Home screen; not mounted by default.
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

  return (
    <Card tone="raised" className={cx('flex flex-col gap-3', className)} role="note">
      <p className="font-display text-lead text-ink">Play it like an app</p>
      {deferred ? (
        <p className="text-body text-muted">Add Backtalk to your home screen for full-screen fun.</p>
      ) : (
        <p className="text-body text-muted">
          Tap the Share button, then <span className="text-ink">Add to Home Screen</span>.
        </p>
      )}
      <div className="flex gap-3">
        {deferred && (
          <Button
            onClick={async () => {
              await deferred.prompt();
              await deferred.userChoice.catch(() => undefined);
              setDeferred(null);
            }}
          >
            Install
          </Button>
        )}
        <Button variant="ghost" onClick={dismiss}>
          Not now
        </Button>
      </div>
    </Card>
  );
}

export default InstallHint;
