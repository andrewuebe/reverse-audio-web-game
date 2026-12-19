/**
 * Test-only: the real `/api/remote` route handlers behind a `fetch`-shaped function, on a fresh
 * in-memory store, so client tests exercise the true wire protocol in-process. Never import this
 * from app code (it pulls in the server).
 */
import * as eventsRoute from '@/app/api/remote/events/route';
import * as attemptRoute from '@/app/api/remote/games/[id]/attempt/route';
import * as clipRoute from '@/app/api/remote/games/[id]/clips/[clipId]/route';
import * as originalRoute from '@/app/api/remote/games/[id]/original/route';
import * as gameRoute from '@/app/api/remote/games/[id]/route';
import * as seatRoute from '@/app/api/remote/games/[id]/seat/route';
import * as gamesRoute from '@/app/api/remote/games/route';
import { encodeWav } from '@/audio/processing';
import { MemoryStore } from '../server/memoryStore';
import type { GameStore } from '../server/store';
import type { FetchLike } from './api';

export const TEST_BASE_URL = 'http://test.local/api/remote';

export interface TestServer {
  fetch: FetchLike;
  store: MemoryStore;
  /** Every request seen, as `METHOD /path?query`. */
  calls: string[];
  /** The next request never reaches the server. */
  failNextRequest(): void;
  /** The next request is handled, but its response is lost on the way back. */
  dropNextResponse(): void;
}

function context<T>(params: T): never {
  return { params: Promise.resolve(params) } as never;
}

async function route(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const parts = url.pathname.replace(/^\/api\/remote\//, '').split('/');
  const method = request.method;
  const [head, id, sub, clipId] = parts;

  if (head === 'events' && parts.length === 1 && method === 'POST') return eventsRoute.POST(request);
  if (head !== 'games') return new Response('not found', { status: 404 });
  if (parts.length === 1 && method === 'POST') return gamesRoute.POST(request);
  if (parts.length === 2 && method === 'GET') return gameRoute.GET(request, context({ id }));
  if (parts.length === 2 && method === 'DELETE') return gameRoute.DELETE(request, context({ id }));
  if (parts.length === 3 && method === 'POST') {
    if (sub === 'attempt') return attemptRoute.POST(request, context({ id }));
    if (sub === 'original') return originalRoute.POST(request, context({ id }));
    if (sub === 'seat') return seatRoute.POST(request, context({ id }));
  }
  if (parts.length === 4 && sub === 'clips' && method === 'GET') {
    return clipRoute.GET(request, context({ id, clipId }));
  }
  return new Response('not found', { status: 404 });
}

/** Install a fresh in-memory store for the route handlers and return a `fetch` that calls them. */
export function createTestServer(): TestServer {
  const store = new MemoryStore();
  (globalThis as typeof globalThis & { __backwordsRemoteStore?: GameStore }).__backwordsRemoteStore = store;
  const calls: string[] = [];
  let failNext = false;
  let dropNext = false;

  return {
    store,
    calls,
    failNextRequest: () => {
      failNext = true;
    },
    dropNextResponse: () => {
      dropNext = true;
    },
    async fetch(input, init) {
      const request = new Request(input, init);
      const url = new URL(request.url);
      calls.push(`${request.method} ${url.pathname.replace('/api/remote', '')}${url.search}`);
      if (failNext) {
        failNext = false;
        throw new TypeError('fetch failed');
      }
      const response = await route(request);
      if (dropNext) {
        dropNext = false;
        throw new TypeError('fetch failed');
      }
      return response;
    },
  };
}

/** A fake `AudioBuffer`: a mono tone of the given length. Enough for `encodeClip` in node. */
export function toneBuffer(seconds = 1, sampleRate = 24000): AudioBuffer {
  const samples = new Float32Array(Math.round(seconds * sampleRate));
  for (let i = 0; i < samples.length; i++) samples[i] = Math.sin(i / 20) * 0.4;
  return {
    numberOfChannels: 1,
    sampleRate,
    length: samples.length,
    duration: samples.length / sampleRate,
    getChannelData: () => samples,
  } as unknown as AudioBuffer;
}

export function toneWav(seconds = 1, sampleRate = 24000): Uint8Array {
  const buffer = toneBuffer(seconds, sampleRate);
  return new Uint8Array(encodeWav(buffer.getChannelData(0), sampleRate));
}

/** A `localStorage` stand-in backed by a Map. */
export function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}
