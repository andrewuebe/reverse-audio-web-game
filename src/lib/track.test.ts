import { afterEach, describe, expect, it, vi } from 'vitest';
import { track } from '@/lib/track';

describe('track', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('logs in development', () => {
    vi.stubEnv('NODE_ENV', 'development');
    const spy = vi.spyOn(console, 'debug').mockImplementation(() => {});
    track('game_started', { players: 2 });
    expect(spy).toHaveBeenCalledWith('[track]', 'game_started', { players: 2 });
  });

  it('is a no-op otherwise', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const spy = vi.spyOn(console, 'debug').mockImplementation(() => {});
    track('game_started');
    expect(spy).not.toHaveBeenCalled();
  });
});
