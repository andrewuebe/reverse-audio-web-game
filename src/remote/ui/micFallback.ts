/**
 * What to show when the copier cannot record (PRD CO5). Pure.
 */
import type { MicPermission, RecorderErrorReason } from '@/audio';

export type MicFallbackKind =
  /** No usable microphone in this browser (typically an in-app browser): open the link elsewhere. */
  | 'unavailable'
  /** Refused with no browser prompt: the browser app itself has no microphone access (R0 finding). */
  | 'settings'
  /** The player (or an earlier choice) blocked the microphone for this site. */
  | 'blocked';

/**
 * `permission` is the permission state read after the failure. A `denied` result while the state
 * still reads `prompt` means the browser never asked: the fix is in the system settings.
 */
export function micFallbackKind(
  error: RecorderErrorReason | null | undefined,
  permission: MicPermission,
  inApp: boolean,
): MicFallbackKind | null {
  if (error === 'unsupported' || error === 'no-device') return 'unavailable';
  if (error !== 'denied') return null;
  if (inApp || permission === 'unsupported') return 'unavailable';
  return permission === 'prompt' ? 'settings' : 'blocked';
}

export interface BrowserNames {
  /** The browser to send the player to: "Safari", "Chrome" or "your browser". */
  openIn: string;
  /** The browser they are in now, as the system settings list it. */
  current: string;
}

export function browserNames(userAgent: string, maxTouchPoints = 0): BrowserNames {
  const ios = /iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && maxTouchPoints > 1);
  if (ios) {
    const current = /CriOS/i.test(userAgent)
      ? 'Chrome'
      : /FxiOS/i.test(userAgent)
        ? 'Firefox'
        : /EdgiOS/i.test(userAgent)
          ? 'Edge'
          : 'Safari';
    return { openIn: 'Safari', current };
  }
  if (/android/i.test(userAgent)) {
    const current = /Firefox/i.test(userAgent)
      ? 'Firefox'
      : /SamsungBrowser/i.test(userAgent)
        ? 'Samsung Internet'
        : /EdgA/i.test(userAgent)
          ? 'Edge'
          : 'Chrome';
    return { openIn: 'Chrome', current };
  }
  return { openIn: 'your browser', current: 'your browser' };
}

export interface MicFallbackCopy {
  title: string;
  text: string;
}

export function micFallbackCopy(kind: MicFallbackKind, names: BrowserNames): MicFallbackCopy {
  switch (kind) {
    case 'unavailable':
      return {
        title: `Open in ${names.openIn === 'your browser' ? 'your browser' : names.openIn} to record`,
        text: 'This browser can’t use the microphone. You can still listen here.',
      };
    case 'settings':
      return {
        title: 'The microphone is off',
        text: `Turn on the microphone for this browser: Settings → Apps → ${
          names.current === 'your browser' ? 'your browser' : names.current
        } → Microphone, then reload.`,
      };
    default:
      return {
        title: 'The microphone is blocked',
        text: 'Allow the microphone for this site in your browser’s site settings, then reload.',
      };
  }
}
