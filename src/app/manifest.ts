import type { MetadataRoute } from 'next';

// Served by Next at /manifest.webmanifest (and linked from <head> automatically).
// Colours = design tokens --color-bg (src/app/globals.css). Icons are generated
// by scripts/generate-icons.mjs.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Backtalk',
    short_name: 'Backtalk',
    description:
      "The pass-the-phone party game where you imitate your friends' voices played backwards.",
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#140c2b',
    theme_color: '#140c2b',
    categories: ['games', 'entertainment'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
