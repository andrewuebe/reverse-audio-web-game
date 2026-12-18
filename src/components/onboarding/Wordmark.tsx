'use client';

import { useEffect, useRef, useState } from 'react';
import type { AnimationItem } from 'lottie-web';
import { cx } from '@/components/ui';

export interface WordmarkProps {
  className?: string;
}

/**
 * Frame shown (and held) under prefers-reduced-motion: all nine letters and every
 * doodle are fully drawn here. The animation runs 0..181 at 30fps.
 */
const POSTER_FRAME = 90;

/**
 * The artwork only covers part of the 1179x858 comp: across the whole loop its bounds are
 * x 113..1095, y 84..755 (measured in the browser, before stroke widths). Cropping the
 * viewBox to that plus a stroke margin makes the logo about 15% larger in the same box.
 */
const ARTWORK_VIEWBOX = '85 55 1040 730';

const REDUCED_MOTION ='(prefers-reduced-motion: reduce)';

/**
 * The BackWords logo: the old app's Lottie animation (spec 16 section 7).
 *
 * Renders straight away, on the server too, as a reserved box (no layout shift, no text
 * flash) holding a screen-reader-only <h1> and an empty mount node. The player
 * (lottie-web's light SVG build) and the animation JSON are then fetched client-side
 * with dynamic import()s, so both ship as hashed /_next/static chunks and `/` stays
 * static. Reduced motion is handled here in JS (the global CSS kill-switch cannot stop
 * a JS-driven animation): the logo holds POSTER_FRAME and never plays.
 * If either import fails, the <h1> becomes the visible wordmark instead.
 */
export function Wordmark({ className }: WordmarkProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let cancelled = false;
    let anim: AnimationItem | null = null;
    const query = window.matchMedia(REDUCED_MOTION);

    const sync = () => {
      if (!anim) return;
      if (query.matches) anim.goToAndStop(POSTER_FRAME, true);
      else anim.play();
    };

    Promise.all([import('lottie-web/build/player/lottie_light'), import('@/assets/brand/logo-animation.json')])
      .then(([player, data]) => {
        if (cancelled) return;
        anim = player.default.loadAnimation({
          container,
          renderer: 'svg',
          loop: true,
          autoplay: !query.matches,
          // lottie-web completes (mutates) the data it is given; hand it a private copy so
          // a remount (back to Home, StrictMode) always starts from the pristine module.
          animationData: JSON.parse(JSON.stringify(data.default)),
          rendererSettings: { preserveAspectRatio: 'xMidYMid meet', viewBoxSize: ARTWORK_VIEWBOX },
        });
        anim.addEventListener('DOMLoaded', sync);
        sync();
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    query.addEventListener('change', sync);
    return () => {
      cancelled = true;
      query.removeEventListener('change', sync);
      anim?.destroy();
      anim = null;
    };
  }, []);

  return (
    // Sizing: the logo takes whatever vertical space its flex column has spare (so it never
    // pushes siblings down), from a 7.5rem floor up to the height at which the artwork spans
    // the full content width (0.702 = 730/1040), capped at 24rem on large screens.
    <div
      className={cx(
        'flex max-h-[min(24rem,calc((100vw-2.5rem)*0.702))] min-h-[7.5rem] w-full flex-[1_1_0] flex-col items-center select-none',
        className,
      )}
    >
      <div className="relative flex min-h-0 w-full flex-1 items-center justify-center">
        <h1 className={failed ? 'font-brand text-hero tracking-normal pr-[0.08em] text-ink' : 'sr-only'}>BackWords</h1>
        <div ref={mountRef} aria-hidden="true" className={cx('absolute inset-0', failed && 'hidden')} />
      </div>
    </div>
  );
}
