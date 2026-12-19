/**
 * The game link: copy it, or hand it to the system share sheet. The reminder is always the
 * player's own message through their own share sheet; the app sends nothing (PRD, UX requirements).
 * Browser APIs are only touched when a function runs: call these from tap handlers.
 */
import { remotePath } from './route';

export type LinkResult = 'shared' | 'copied' | 'cancelled' | 'failed';

export function gameUrl(gameId: string): string {
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  return `${origin}${remotePath(gameId)}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the selection fallback (clipboard blocked in some in-app browsers).
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Share `text` and the link through the share sheet; without one, copy the link. */
export async function shareLink(url: string, text: string): Promise<LinkResult> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ text, url });
      return 'shared';
    } catch (err) {
      const name = typeof err === 'object' && err !== null && 'name' in err ? String((err as { name: unknown }).name) : '';
      if (name === 'AbortError') return 'cancelled';
      // Anything else (gesture expired, unsupported data): fall back to copying.
    }
  }
  return (await copyText(url)) ? 'copied' : 'failed';
}

export function linkFeedback(result: LinkResult | null): string | null {
  switch (result) {
    case 'copied':
      return 'Link copied. Paste it in your chat.';
    case 'failed':
      return 'Couldn’t copy the link. Copy it from the address bar.';
    default:
      return null;
  }
}
