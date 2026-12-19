import type { Metadata } from 'next';
import { RemoteApp } from '@/remote/ui/RemoteApp';

/*
 * Back & Forth (docs/remote-play/PRD.md): `/r` starts a game, `/r/<id>` is the game.
 *
 * This page is one static shell for every id. It never reads `params`: the service worker serves
 * the cached `/r` HTML for every `/r/<id>`, so the id is read in the browser by `RemoteApp`.
 * Nothing here may depend on the request, and there is no route segment config (Cache Components).
 *
 * P4 and P5: game pages are not indexed, and the link preview is generic. No names, no ids.
 */

const TITLE = 'Someone sent you a backwards sound';
const DESCRIPTION = 'Copy it, hear how you did, then send one back. A BackWords game for two.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: false, follow: false },
  openGraph: { type: 'website', siteName: 'BackWords', title: TITLE, description: DESCRIPTION },
  twitter: { card: 'summary', title: TITLE, description: DESCRIPTION },
};

export default function RemotePage() {
  return <RemoteApp />;
}
