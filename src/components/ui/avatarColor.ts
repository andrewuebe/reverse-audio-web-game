/**
 * Deterministic avatar colour helpers (pure, unit-tested).
 * Class strings are literal so Tailwind can see them.
 */
export const AVATAR_COLORS = [
  'bg-avatar-1',
  'bg-avatar-2',
  'bg-avatar-3',
  'bg-avatar-4',
  'bg-avatar-5',
  'bg-avatar-6',
  'bg-avatar-7',
  'bg-avatar-8',
] as const;

/** Index into AVATAR_COLORS for a name (case/whitespace-insensitive, FNV-1a hash). */
export function avatarColorIndex(name: string): number {
  const key = name.trim().toLowerCase();
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % AVATAR_COLORS.length;
}

/** Tailwind background class for a name, e.g. "bg-avatar-3". */
export function avatarColor(name: string): (typeof AVATAR_COLORS)[number] {
  return AVATAR_COLORS[avatarColorIndex(name)];
}

/** First visible character, uppercased; "?" for blank names. */
export function avatarInitial(name: string): string {
  const first = Array.from(name.trim())[0];
  return first ? first.toLocaleUpperCase() : '?';
}
