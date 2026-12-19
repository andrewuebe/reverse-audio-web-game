/**
 * Shared plumbing for the `/api/remote` route handlers: pick the store, read the caller's
 * headers and body, and turn a `ServiceResult` into a `Response`. Every response is `no-store`.
 *
 * Request headers (all optional unless the endpoint needs them):
 *   x-bw-token   the device's seat token        x-bw-key     idempotency key for a write
 *   x-bw-round   round number for a write       x-bw-game    game id, on create only
 *   x-bw-name    display name, URI-encoded      x-bw-prompt  idea-card phrase, URI-encoded
 */
import { MAX_CLIP_BYTES } from '../types';
import { lifetimesFromEnv } from './lifetimes';
import { MemoryStore } from './memoryStore';
import type { Deps, ServiceResult, WriteMeta } from './service';
import type { GameStore } from './store';
import { UpstashStore, upstashConfig } from './upstashStore';

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

const globalStore = globalThis as typeof globalThis & { __backwordsRemoteStore?: GameStore };

/**
 * Upstash when it is configured. Otherwise an in-memory store, but never on Vercel, where each
 * server instance would hold different games: there the API answers 503 until a database exists.
 */
function pickStore(): GameStore | null {
  if (globalStore.__backwordsRemoteStore) return globalStore.__backwordsRemoteStore;
  const config = upstashConfig();
  let store: GameStore | null = null;
  if (config) store = new UpstashStore(config.url, config.token);
  else if (!process.env.VERCEL) store = new MemoryStore();
  if (store) globalStore.__backwordsRemoteStore = store;
  return store;
}

function json(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

function respond(result: ServiceResult): Response {
  if ('clip' in result) {
    // Copy into a plain ArrayBuffer: the store's bytes may be a view on a larger buffer.
    const bytes = new Uint8Array(result.clip);
    return new Response(bytes.buffer, { status: 200, headers: { ...NO_STORE, 'Content-Type': 'audio/wav' } });
  }
  if ('body' in result) return json(result.status, result.body);
  return new Response(null, { status: result.status, headers: NO_STORE });
}

function callerIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  return forwarded?.split(',')[0]?.trim() || 'local';
}

/** Run a service call with the store, clock and caller address; map store failures to 503. */
export async function handle(request: Request, run: (deps: Deps) => Promise<ServiceResult>): Promise<Response> {
  const store = pickStore();
  if (!store) return json(503, { error: 'unavailable', detail: 'not-configured' });
  try {
    return respond(await run({ store, now: Date.now(), ip: callerIp(request), lifetimes: lifetimesFromEnv() }));
  } catch {
    // Deliberately not logged with details: errors here can carry ids.
    console.error('remote play: storage request failed');
    return json(503, { error: 'unavailable' });
  }
}

function decoded(value: string | null): string | undefined {
  if (value === null) return undefined;
  try {
    return decodeURIComponent(value);
  } catch {
    return undefined;
  }
}

export function tokenOf(request: Request): string | null {
  return request.headers.get('x-bw-token');
}

export function metaOf(request: Request): WriteMeta {
  const headers = request.headers;
  return {
    token: headers.get('x-bw-token'),
    key: headers.get('x-bw-key'),
    round: headers.get('x-bw-round') ?? undefined,
    name: decoded(headers.get('x-bw-name')),
    promptText: decoded(headers.get('x-bw-prompt')),
  };
}

/** The request body, or null when it is over the clip size cap. */
export async function clipBody(request: Request): Promise<Uint8Array | null> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > MAX_CLIP_BYTES) return null;
  const body = new Uint8Array(await request.arrayBuffer());
  return body.byteLength > MAX_CLIP_BYTES ? null : body;
}

export function tooLarge(): Response {
  return json(413, { error: 'too-large' });
}

export async function jsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const value: unknown = JSON.parse((await request.text()).slice(0, 2000));
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
