'use client';

import type { ReactNode } from 'react';
import { cx } from './cx';

export interface ScreenProps {
  /** Optional top bar content (back button, title, pills). */
  top?: ReactNode;
  /** Sticky bottom action zone (thumb zone) — put primary Buttons here. */
  actions?: ReactNode;
  children?: ReactNode;
  /** Vertically centre the body content. */
  center?: boolean;
  className?: string;
  bodyClassName?: string;
}

/**
 * Full-height (100dvh) column: optional top bar, scrollable body,
 * sticky bottom action zone. Handles safe-area insets.
 */
export function Screen({ top, actions, children, center, className, bodyClassName }: ScreenProps) {
  return (
    <div className={cx('flex h-dvh flex-col bg-bg text-ink px-safe pt-safe', !actions && 'pb-safe', className)}>
      {top != null && <header className="flex min-h-14 shrink-0 items-center gap-3 pb-2">{top}</header>}
      <div
        className={cx(
          // *:shrink-0: in a scrolling column, children must overflow (scroll), never get squashed.
          'flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain py-2 *:shrink-0',
          center && 'justify-center-safe',
          bodyClassName,
        )}
      >
        {children}
      </div>
      {actions != null && <footer className="flex shrink-0 flex-col gap-3 pt-3 pb-safe">{actions}</footer>}
    </div>
  );
}
