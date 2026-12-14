import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Spec 09: hide the floating Next dev badge (it sat over the thumb zone). Errors still surface.
  devIndicators: false,
  async headers() {
    return [
      {
        // Always revalidate the service worker so new deploys are picked up promptly.
        source: '/sw.js',
        headers: [
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache' },
        ],
      },
    ];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
