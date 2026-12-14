'use client';

import type { CSSProperties } from 'react';
import { AVATAR_COLORS, cx } from '@/components/ui';

const PIECES = 28;

// Deterministic pseudo-random spread so server and client markup match.
function spread(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * CSS-only confetti burst for a correct guess. Decorative, pointer-transparent,
 * hidden entirely for `prefers-reduced-motion`.
 */
export function Confetti({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cx('pointer-events-none fixed inset-0 z-40 overflow-hidden motion-reduce:hidden', className)}
    >
      <style>{`
        @keyframes bt-confetti-fall {
          0% { transform: translate3d(0, -12vh, 0) rotate(0deg); opacity: 1; }
          85% { opacity: 1; }
          100% { transform: translate3d(var(--bt-drift), 105vh, 0) rotate(var(--bt-spin)); opacity: 0; }
        }
      `}</style>
      {Array.from({ length: PIECES }, (_, i) => {
        const style = {
          left: `${Math.round(spread(i, 1) * 100)}%`,
          width: `${8 + Math.round(spread(i, 2) * 8)}px`,
          height: `${12 + Math.round(spread(i, 3) * 10)}px`,
          animation: `bt-confetti-fall ${1.6 + spread(i, 4) * 1.4}s cubic-bezier(0.25, 0.6, 0.4, 1) ${spread(i, 5) * 0.5}s both`,
          '--bt-drift': `${Math.round((spread(i, 6) - 0.5) * 30)}vw`,
          '--bt-spin': `${Math.round((spread(i, 7) - 0.5) * 1440)}deg`,
        } as CSSProperties;
        return (
          <span
            key={i}
            className={cx('absolute top-0 rounded-sm', AVATAR_COLORS[i % AVATAR_COLORS.length])}
            style={style}
          />
        );
      })}
    </div>
  );
}
