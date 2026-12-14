'use client';

import type { ReactNode } from 'react';
import { cx } from './cx';

export interface ScreenProps {
  /** Optional top bar content (back button, title, pills). */
  top?: ReactNode;
  /** Sticky bottom action zone (thumb zone) — put primary Buttons here. */
  actions?: ReactNode;
  children?: ReactNode;
  /**
   * Fit mode (spec 09): the body is designed to fit the viewport without scrolling.
   * Children are allowed to shrink (give the flexible one `min-h-0 flex-1`); scrolling
   * stays only as a last-resort safety net. Use on every game screen except Setup and Recap.
   */
  fit?: boolean;
  /** Vertically centre the body content. */
  center?: boolean;
  className?: string;
  bodyClassName?: string;
}

/**
 * Full-height (100dvh) column: optional top bar, scrollable body,
 * sticky bottom action zone. Handles safe-area insets.
 */
export function Screen({ top, actions, children, fit, center, className, bodyClassName }: ScreenProps) {
  return (
    <div className={cx('flex h-dvh flex-col bg-bg text-ink px-safe pt-safe', !actions && 'pb-safe', className)}>
      {top != null && <header className="flex min-h-14 shrink-0 items-center gap-3 pb-2 short:min-h-12 short:pb-1">{top}</header>}
      <div
        className={cx(
          'flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain py-2 short:py-1',
          // In a scrolling column, children must overflow (scroll), never get squashed.
          !fit && '*:shrink-0',
          center && 'justify-center-safe',
          bodyClassName,
        )}
      >
        {children}
      </div>
      {actions != null && <footer className="flex shrink-0 flex-col gap-3 pt-3 pb-safe short:gap-2 short:pt-2">{actions}</footer>}
    </div>
  );
}
