import { describe, expect, it } from 'vitest';
import { encodeWav } from '@/audio/processing';
import { DEFAULT_LIFETIMES } from '../rules';
import { INVITE_TTL_MS, PLAY_TTL_MS } from '../types';
import { lifetimesFromEnv } from './lifetimes';
import { MemoryStore } from './memoryStore';
import { createRemoteGame, getRemoteGame, submitRemoteAttempt, type Deps, type ServiceResult } from './service';

const SHORT = { inviteMs: 60_000, playMs: 60_000 };

describe('lifetimesFromEnv', () => {
  it('keeps 7 days and 48 hours when the variable is not set', () => {
    expect(lifetimesFromEnv({})).toEqual({ inviteMs: INVITE_TTL_MS, playMs: PLAY_TTL_MS });
    expect(lifetimesFromEnv({ VERCEL_ENV: 'preview' })).toEqual(DEFAULT_LIFETIMES);
  });

  it('applies the override to both lifetimes off production', () => {
    expect(lifetimesFromEnv({ REMOTE_TTL_OVERRIDE_SEC: '60', VERCEL_ENV: 'preview' })).toEqual(SHORT);
    expect(lifetimesFromEnv({ REMOTE_TTL_OVERRIDE_SEC: '60', VERCEL_ENV: 'development' })).toEqual(SHORT);
    expect(lifetimesFromEnv({ REMOTE_TTL_OVERRIDE_SEC: ' 60 ' })).toEqual(SHORT);
  });

  it('ignores the override on production', () => {
    expect(lifetimesFromEnv({ REMOTE_TTL_OVERRIDE_SEC: '60', VERCEL_ENV: 'production' })).toEqual(DEFAULT_LIFETIMES);
  });

  it.each(['', '0', '-5', '1.5', '60s', 'abc', '1e3', '0x10', 'NaN', 'Infinity', '9999999999'])(
    'ignores the invalid value %j',
    (value) => {
      expect(lifetimesFromEnv({ REMOTE_TTL_OVERRIDE_SEC: value })).toEqual(DEFAULT_LIFETIMES);
    },
  );

  it('can shorten a lifetime but never lengthen one', () => {
    const threeDays = 3 * 24 * 60 * 60;
    expect(lifetimesFromEnv({ REMOTE_TTL_OVERRIDE_SEC: String(threeDays) })).toEqual({
      inviteMs: threeDays * 1000,
      playMs: PLAY_TTL_MS,
    });
    expect(lifetimesFromEnv({ REMOTE_TTL_OVERRIDE_SEC: '99999999' })).toEqual(DEFAULT_LIFETIMES);
  });
});

describe('service with shortened lifetimes', () => {
  const T0 = Date.UTC(2027, 0, 10, 12);
  const id = (label: string) => label.padEnd(22, '_');
  const GAME = id('game');

  function wav(): Uint8Array {
    const samples = new Float32Array(24000);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.sin(i / 20) * 0.4;
    return new Uint8Array(encodeWav(samples, 24000));
  }

  function view(result: ServiceResult) {
    if (!('body' in result) || !('view' in result.body) || !result.body.view) throw new Error('expected a view');
    return result.body.view;
  }

  it('stamps the short life on the view and the stored keys, for the invite and for play', async () => {
    const clock = { now: T0 };
    const store = new MemoryStore(() => clock.now);
    const deps = (): Deps => ({ store, now: clock.now, ip: '203.0.113.7', lifetimes: SHORT });

    const created = view(await createRemoteGame(deps(), GAME, { token: id('ana'), key: id('k1') }, wav()));
    expect(created).toMatchObject({ expiresAt: T0 + 60_000, daysLeft: 1 });

    clock.now += 59_999;
    const copied = view(await submitRemoteAttempt(deps(), GAME, { token: id('ben'), key: id('k2'), round: 1 }, wav()));
    expect(copied).toMatchObject({ expiresAt: clock.now + 60_000, daysLeft: 1 });
    expect(store.liveKeys(`rp:c:${GAME}:`)).toHaveLength(2);

    clock.now += 59_999;
    expect((await getRemoteGame(deps(), GAME, id('ana'), null)).status).toBe(200);
    clock.now += 1;
    expect((await getRemoteGame(deps(), GAME, id('ana'), null)).status).toBe(404);
    expect(store.liveKeys(`rp:g:${GAME}`)).toEqual([]);
    expect(store.liveKeys(`rp:c:${GAME}:`)).toEqual([]);
  });
});
