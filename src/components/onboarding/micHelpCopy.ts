/** Per-platform copy for re-enabling a blocked microphone (MicPrimerScreen). Pure. */

export type HelpPlatform = 'ios' | 'android' | 'desktop';

export const PLATFORM_LABELS: Record<HelpPlatform, string> = {
  ios: 'iPhone / iPad (Safari)',
  android: 'Android (Chrome)',
  desktop: 'Computer',
};

export const DENIED_STEPS: Record<HelpPlatform, string[]> = {
  ios: [
    'Tap the “aA” or page-settings button in the address bar.',
    'Tap Website Settings.',
    'Set Microphone to Allow, then tap Try again.',
    'Not there? Open the Settings app › Safari › Microphone and pick Ask or Allow.',
  ],
  android: [
    'Tap the icon to the left of the web address.',
    'Tap Permissions (or Site settings).',
    'Turn Microphone on, then tap Try again.',
  ],
  desktop: [
    'Click the icon to the left of the web address.',
    'Set Microphone to Allow.',
    'Click Try again (or reload the page if it still says blocked).',
  ],
};

/** Pick the help to show first from the user agent. */
export function detectPlatform(userAgent: string, maxTouchPoints = 0): HelpPlatform {
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios';
  if (/macintosh/i.test(userAgent) && maxTouchPoints > 1) return 'ios'; // iPadOS desktop UA
  if (/android/i.test(userAgent)) return 'android';
  return 'desktop';
}

/** In-app browsers (social apps) that often block the microphone. */
export function isInAppBrowser(userAgent: string): boolean {
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|TikTok|musical_ly|Snapchat|LinkedInApp|Pinterest|; wv\)/i.test(
    userAgent,
  );
}
