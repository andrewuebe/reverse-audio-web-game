import type { MetadataRoute } from 'next';

// Served by Next at /manifest.webmanifest (and linked from <head> automatically).
// Colours = design tokens --color-bg (src/app/globals.css). Icons are generated
// by scripts/generate-icons.mjs.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'BackWords',
    short_name: 'BackWords',
    description:
      "The pass-the-phone party game where you imitate your friends' voices played backwards.",
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F9F5EE',
    theme_color: '#F9F5EE',
    categories: ['games', 'entertainment'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
