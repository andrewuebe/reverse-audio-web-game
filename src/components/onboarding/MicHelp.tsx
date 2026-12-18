'use client';

import { useSyncExternalStore } from 'react';
import { ChevronDownIcon } from '@radix-ui/react-icons';
import { Card } from '@/components/ui';
import { DENIED_STEPS, PLATFORM_LABELS, detectPlatform, isInAppBrowser, type HelpPlatform } from './micHelpCopy';

const noopSubscribe = () => () => {};

/** User-agent derived info (client only; SSR snapshot is a neutral default). */
export function useBrowserInfo(): { platform: HelpPlatform; inApp: boolean } {
  const platform = useSyncExternalStore<HelpPlatform>(
    noopSubscribe,
    () => detectPlatform(navigator.userAgent, navigator.maxTouchPoints),
    () => 'desktop',
  );
  const inApp = useSyncExternalStore(noopSubscribe, () => isInAppBrowser(navigator.userAgent), () => false);
  return { platform, inApp };
}

function Steps({ platform }: { platform: HelpPlatform }) {
  return (
    <ol className="flex flex-col gap-2">
      {DENIED_STEPS[platform].map((step, i) => (
        <li key={step} className="flex gap-3 text-body">
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary font-display font-bold text-secondary-ink"
          >
            {i + 1}
          </span>
          <span className="pt-0.5">{step}</span>
        </li>
      ))}
    </ol>
  );
}

/** "How to unblock the mic": steps for this device first, the others collapsed. */
export function DeniedHelp({ platform }: { platform: HelpPlatform }) {
  const others = (Object.keys(DENIED_STEPS) as HelpPlatform[]).filter((p) => p !== platform);
  return (
    <div className="flex flex-col gap-3 text-left">
      <Card tone="raised" className="flex flex-col gap-3">
        <p className="font-display text-lead font-bold">{PLATFORM_LABELS[platform]}</p>
        <Steps platform={platform} />
      </Card>
      {others.map((p) => (
        <details key={p} className="group rounded-card bg-surface">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 font-display text-body font-semibold text-secondary [&::-webkit-details-marker]:hidden">
            {PLATFORM_LABELS[p]}
            <ChevronDownIcon aria-hidden="true" className="size-5 shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          <div className="px-5 pb-5">
            <Steps platform={p} />
          </div>
        </details>
      ))}
    </div>
  );
}
