'use client';

import { avatarColor, avatarInitial } from './avatarColor';
import { cx } from './cx';

export interface AvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizes = {
  sm: 'size-10 text-lead',
  md: 'size-14 text-title',
  lg: 'size-24 text-hero',
} as const;

/** Round initial badge with a colour derived from the name. */
export function Avatar({ name, size = 'md', className }: AvatarProps) {
  return (
    <span
      role="img"
      aria-label={name || 'Player'}
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full border-2 border-navy font-sans font-bold leading-none text-on-color',
        sizes[size],
        avatarColor(name),
        className,
      )}
    >
      <span aria-hidden="true" className="text-[0.6em]">
        {avatarInitial(name)}
      </span>
    </span>
  );
}
