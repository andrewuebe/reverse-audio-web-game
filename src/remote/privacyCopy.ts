/**
 * Privacy copy shared by the privacy page and the remote play ("Back & Forth") screens.
 * Spec: docs/remote-play/PRD.md, "Privacy and trust" (P1, P3).
 */

/**
 * Address published on the privacy page for questions and deletion requests.
 * PLACEHOLDER: the owner has not supplied one yet (PRD, "Still needed from the owner").
 * Replace it with a real email address before launch. While it holds no "@", the privacy
 * page shows "Contact address coming soon." in its place.
 */
export const PRIVACY_CONTACT = 'CONTACT_ADDRESS_COMING_SOON';

/** P1: shown inline once per device, before a player's first send. Wording is fixed by the PRD. */
export const UPLOAD_NOTICE =
  'Sending uploads this sound so your friend can hear it. Anyone with the link can listen and join. Deleted when the game moves on, or after 2 days of quiet (7 if nobody answers).';
