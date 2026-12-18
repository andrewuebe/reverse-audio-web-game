/**
 * In-memory `GameStore` with the same semantics as the Upstash one: compare-and-set on the
 * version, and a lifetime on every key. For unit tests and for running locally without a
 * database. Not for deployment: each server instance would have its own copy.
 */
import type { RemoteGame } from '../types';
import { COUNTER_TTL_SEC, keys, type Commit, type GameStore } from './store';

interface Entry {
  value: string | Uint8Array | number | Record<string, number>;
  expiresAt: number;
}

export class MemoryStore implements GameStore {
  private readonly data = new Map<string, Entry>();

  constructor(private readonly clock: () => number = Date.now) {}

  private read(key: string): Entry['value'] | undefined {
    const entry = this.data.get(key);
    if (!entry) return undefined;
    if (this.clock() >= entry.expiresAt) {
      this.data.delete(key);
      return undefined;
    }
    return entry.value;
  }

  private write(key: string, value: Entry['value'], ttlMs: number): void {
    this.data.set(key, { value, expiresAt: this.clock() + ttlMs });
  }

  async getGame(id: string): Promise<RemoteGame | null> {
    const doc = this.read(keys.game(id));
    return typeof doc === 'string' ? (JSON.parse(doc) as RemoteGame) : null;
  }

  private storedVersion(id: string): number {
    const doc = this.read(keys.game(id));
    return typeof doc === 'string' ? (JSON.parse(doc) as RemoteGame).v : 0;
  }

  async commit(write: Commit): Promise<boolean> {
    const id = write.game.id;
    if (this.storedVersion(id) !== write.expectedV) return false;
    this.write(keys.game(id), JSON.stringify(write.game), write.ttlMs);
    if (write.storeClip) this.write(keys.clip(id, write.storeClip.id), write.storeClip.bytes.slice(), write.ttlMs);
    for (const clipId of write.deleteClips) this.data.delete(keys.clip(id, clipId));
    for (const clipId of write.keepClips) {
      const entry = this.data.get(keys.clip(id, clipId));
      if (entry) entry.expiresAt = this.clock() + write.ttlMs;
    }
    return true;
  }

  async remove(id: string, expectedV: number, clipIds: string[]): Promise<boolean> {
    if (this.storedVersion(id) !== expectedV) return false;
    this.data.delete(keys.game(id));
    for (const clipId of clipIds) this.data.delete(keys.clip(id, clipId));
    return true;
  }

  async getClip(gameId: string, clipId: string): Promise<Uint8Array | null> {
    const bytes = this.read(keys.clip(gameId, clipId));
    return bytes instanceof Uint8Array ? bytes : null;
  }

  async hit(key: string, windowSec: number): Promise<number> {
    const full = keys.rate(key);
    const current = this.read(full);
    if (typeof current !== 'number') {
      this.write(full, 1, windowSec * 1000);
      return 1;
    }
    const entry = this.data.get(full)!;
    entry.value = current + 1;
    return current + 1;
  }

  async count(day: string, events: readonly string[]): Promise<void> {
    if (events.length === 0) return;
    const full = keys.counters(day);
    const current = this.read(full);
    const counters: Record<string, number> =
      current && typeof current === 'object' && !(current instanceof Uint8Array) ? current : {};
    for (const event of events) counters[event] = (counters[event] ?? 0) + 1;
    this.write(full, counters, COUNTER_TTL_SEC * 1000);
  }

  /** Test helpers: what is stored right now, expired keys excluded. */
  liveKeys(prefix = ''): string[] {
    return [...this.data.keys()].filter((key) => key.startsWith(prefix) && this.read(key) !== undefined).sort();
  }

  counters(day: string): Record<string, number> {
    const current = this.read(keys.counters(day));
    return current && typeof current === 'object' && !(current instanceof Uint8Array) ? { ...current } : {};
  }
}
