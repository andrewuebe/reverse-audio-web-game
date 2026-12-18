// R0 SPIKE (throwaway). Serves a generated test clip so the page can test fetch → decode → play.
import { connection } from 'next/server';
import { makeSampleWav } from '@/spike/wav';

export async function GET() {
  // Run per request (Cache Components would otherwise prerender this handler at build time).
  await connection();
  return new Response(makeSampleWav(), {
    headers: {
      'Content-Type': 'audio/wav',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
