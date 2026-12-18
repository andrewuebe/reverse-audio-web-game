// R0 SPIKE (throwaway). Stateless echo: accepts a small WAV upload and returns the same bytes.
// Nothing is stored or logged, so the spike needs no database.
import { decodeWav, SPIKE_MAX_BYTES } from '@/spike/wav';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(request: Request) {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > SPIKE_MAX_BYTES) {
    return Response.json({ error: 'too-large' }, { status: 413, headers: NO_STORE });
  }
  const body = await request.arrayBuffer();
  if (body.byteLength > SPIKE_MAX_BYTES) {
    return Response.json({ error: 'too-large' }, { status: 413, headers: NO_STORE });
  }
  const wav = decodeWav(body);
  if (!wav || wav.samples.length === 0 || wav.samples.length / wav.sampleRate > 6) {
    return Response.json({ error: 'not-a-valid-clip' }, { status: 400, headers: NO_STORE });
  }
  return new Response(body, {
    headers: {
      ...NO_STORE,
      'Content-Type': 'audio/wav',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
