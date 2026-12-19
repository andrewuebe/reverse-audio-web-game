/**
 * The short-lifetime override for the deletion proof (PRD, Lifetime and deletion, QA line).
 *
 * `REMOTE_TTL_OVERRIDE_SEC` is one whole number of seconds that replaces both lifetimes (7 days
 * for an unanswered invite, 48 hours of play), so expiry can be watched on a preview deployment
 * in a minute instead of a week. Server only: it is read here and nowhere else.
 *
 * It is ignored when `VERCEL_ENV` is `production`, and it can only shorten: a value longer than
 * a real lifetime leaves that lifetime as it is. Anything that is not a whole number of seconds,
 * 1 or more, is ignored.
 */
import { DEFAULT_LIFETIMES, type Lifetimes } from '../rules';

export const TTL_OVERRIDE_ENV = 'REMOTE_TTL_OVERRIDE_SEC';

const WHOLE_SECONDS = /^[1-9]\d{0,8}$/;

export function lifetimesFromEnv(env: Record<string, string | undefined> = process.env): Lifetimes {
  if (env.VERCEL_ENV === 'production') return DEFAULT_LIFETIMES;
  const raw = env[TTL_OVERRIDE_ENV]?.trim();
  if (!raw || !WHOLE_SECONDS.test(raw)) return DEFAULT_LIFETIMES;
  const overrideMs = Number(raw) * 1000;
  return {
    inviteMs: Math.min(DEFAULT_LIFETIMES.inviteMs, overrideMs),
    playMs: Math.min(DEFAULT_LIFETIMES.playMs, overrideMs),
  };
}
