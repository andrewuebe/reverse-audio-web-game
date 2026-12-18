/**
 * `GameStore` on Upstash Redis, through its REST API with plain `fetch` (no SDK dependency).
 *
 * A game is a hash `rp:g:<id>` with fields `v` (version) and `doc` (JSON). Clips are base64
 * strings at `rp:c:<id>:<clipId>`. `commit` and `remove` are Lua scripts, so the version check,
 * the document, the clip writes and deletes, and every lifetime change happen in one atomic step.
 *
 * NOT YET RUN AGAINST A REAL DATABASE (R2 was built before one existed). The first deploy must
 * run the scripted game in docs/remote-play/SETUP.md before anyone relies on it.
 */
import type { RemoteGame } from '../types';
import { COUNTER_TTL_SEC, keys, type Commit, type GameStore } from './store';

type RedisValue = string | number | null | RedisValue[];

/**
 * KEYS: game, [new clip], ...clips to delete, ...clips to keep
 * ARGV: expectedV, newV, doc, ttlMs, clipBase64 ('' for none), deleteCount
 */
const COMMIT_SCRIPT = `
local current = redis.call('HGET', KEYS[1], 'v')
local expected = tonumber(ARGV[1])
if expected == 0 then
  if current then return 0 end
else
  if not current or tonumber(current) ~= expected then return 0 end
end
local ttl = tonumber(ARGV[4])
redis.call('HSET', KEYS[1], 'v', ARGV[2], 'doc', ARGV[3])
redis.call('PEXPIRE', KEYS[1], ttl)
local i = 2
if ARGV[5] ~= '' then
  redis.call('SET', KEYS[2], ARGV[5], 'PX', ttl)
  i = 3
end
local deleteCount = tonumber(ARGV[6])
for k = i, i + deleteCount - 1 do
  redis.call('DEL', KEYS[k])
end
for k = i + deleteCount, #KEYS do
  redis.call('PEXPIRE', KEYS[k], ttl)
end
return 1
`;

/** KEYS: game, ...clips. ARGV: expectedV. */
const REMOVE_SCRIPT = `
local current = redis.call('HGET', KEYS[1], 'v')
if not current or tonumber(current) ~= tonumber(ARGV[1]) then return 0 end
for k = 1, #KEYS do
  redis.call('DEL', KEYS[k])
end
return 1
`;

/** KEYS: counter. ARGV: windowSec. */
const HIT_SCRIPT = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return n
`;

export class UpstashStore implements GameStore {
  private readonly url: string;

  constructor(
    url: string,
    private readonly token: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    this.url = url.replace(/\/+$/, '');
  }

  private async send(path: string, body: unknown): Promise<unknown> {
    const response = await this.fetcher(this.url + path, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
    // The error text is not included: it can echo arguments, and those may hold ids.
    if (!response.ok) throw new Error(`Upstash request failed with status ${response.status}`);
    return response.json();
  }

  private async command(args: (string | number)[]): Promise<RedisValue> {
    const reply = (await this.send('', args)) as { result?: RedisValue; error?: string };
    if (reply.error !== undefined) throw new Error('Upstash command failed');
    return reply.result ?? null;
  }

  private evalScript(script: string, scriptKeys: string[], args: (string | number)[]): Promise<RedisValue> {
    return this.command(['EVAL', script, scriptKeys.length, ...scriptKeys, ...args]);
  }

  async getGame(id: string): Promise<RemoteGame | null> {
    const doc = await this.command(['HGET', keys.game(id), 'doc']);
    return typeof doc === 'string' ? (JSON.parse(doc) as RemoteGame) : null;
  }

  async commit(write: Commit): Promise<boolean> {
    const id = write.game.id;
    const scriptKeys = [
      keys.game(id),
      ...(write.storeClip ? [keys.clip(id, write.storeClip.id)] : []),
      ...write.deleteClips.map((clipId) => keys.clip(id, clipId)),
      ...write.keepClips.map((clipId) => keys.clip(id, clipId)),
    ];
    const clip = write.storeClip ? Buffer.from(write.storeClip.bytes).toString('base64') : '';
    const result = await this.evalScript(COMMIT_SCRIPT, scriptKeys, [
      write.expectedV,
      write.game.v,
      JSON.stringify(write.game),
      Math.max(1, Math.floor(write.ttlMs)),
      clip,
      write.deleteClips.length,
    ]);
    return result === 1;
  }

  async remove(id: string, expectedV: number, clipIds: string[]): Promise<boolean> {
    const scriptKeys = [keys.game(id), ...clipIds.map((clipId) => keys.clip(id, clipId))];
    return (await this.evalScript(REMOVE_SCRIPT, scriptKeys, [expectedV])) === 1;
  }

  async getClip(gameId: string, clipId: string): Promise<Uint8Array | null> {
    const value = await this.command(['GET', keys.clip(gameId, clipId)]);
    return typeof value === 'string' ? new Uint8Array(Buffer.from(value, 'base64')) : null;
  }

  async hit(key: string, windowSec: number): Promise<number> {
    return Number(await this.evalScript(HIT_SCRIPT, [keys.rate(key)], [windowSec]));
  }

  async count(day: string, events: readonly string[]): Promise<void> {
    if (events.length === 0) return;
    const key = keys.counters(day);
    const commands: (string | number)[][] = events.map((event) => ['HINCRBY', key, event, 1]);
    commands.push(['EXPIRE', key, COUNTER_TTL_SEC]);
    const replies = (await this.send('/pipeline', commands)) as { error?: string }[];
    if (replies.some((reply) => reply.error !== undefined)) throw new Error('Upstash counter update failed');
  }
}

/** Connection details from the environment, under either naming Vercel's integration may use. */
export function upstashConfig(env: NodeJS.ProcessEnv = process.env): { url: string; token: string } | null {
  const url = env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN ?? env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}
