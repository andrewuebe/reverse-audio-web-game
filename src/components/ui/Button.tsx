'use client';

import type { ComponentProps, ReactNode } from 'react';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'lg' | 'xl';

export interface ButtonProps extends ComponentProps<'button'> {
  /** primary = the one accent action per screen (spec 09); everything else is secondary/ghost. */
  variant?: ButtonVariant;
  /** md = 48px (tertiary/in-card only), lg = 56px min height (default), xl = 72px hero action (64px on short viewports). */
  size?: ButtonSize;
  /** Stretch to full width. */
  block?: boolean;
  /**
   * Optional leading icon (decorative; give the button text or aria-label). Emoji/text icons
   * are sized relative to the label (1.15em); SVG icons keep the size class you give them.
   */
  icon?: ReactNode;
}

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-ink shadow-pop active:shadow-pop-sm',
  secondary: 'bg-surface-2 text-ink border-2 border-line shadow-pop active:shadow-pop-sm',
  ghost: 'bg-transparent text-ink hover:bg-surface active:bg-surface-2',
  danger: 'bg-danger text-on-color shadow-pop active:shadow-pop-sm',
};

const sizes: Record<ButtonSize, string> = {
  md: 'min-h-12 px-4 text-body gap-2',
  lg: 'min-h-14 px-6 text-lead gap-2',
  xl: 'min-h-18 short:min-h-16 px-6 text-[1.75rem] short:text-[1.5rem] gap-3',
};

export function Button({
  variant = 'primary',
  size = 'lg',
  block,
  icon,
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        // Labels never wrap (spec 09): shorten copy or pass a smaller text class instead.
        'inline-flex min-w-14 select-none items-center justify-center whitespace-nowrap rounded-button font-display font-semibold leading-none',
        'transition-[transform,box-shadow,background-color] duration-100 active:translate-y-0.5',
        'disabled:pointer-events-none disabled:opacity-40',
        variants[variant],
        sizes[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {icon != null && (
        <span aria-hidden="true" className="inline-flex shrink-0 items-center justify-center text-[1.15em] leading-none">
          {icon}
        </span>
      )}
      {children}
    </button>
  );
}
