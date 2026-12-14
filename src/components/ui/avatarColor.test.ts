import { describe, expect, it } from 'vitest';
import { AVATAR_COLORS, avatarColor, avatarColorIndex, avatarInitial } from './avatarColor';

describe('avatarColor', () => {
  it('is deterministic and ignores case/whitespace', () => {
    expect(avatarColor('Sam')).toBe(avatarColor(' sam '));
    expect(avatarColor('Sam')).toBe(avatarColor('Sam'));
  });

  it('stays within the palette', () => {
    for (const n of ['', 'a', 'Player 1', 'Player 2', 'Zoë', '🎉 party']) {
      const i = avatarColorIndex(n);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(AVATAR_COLORS.length);
    }
  });

  it('spreads common default names across colours', () => {
    const set = new Set(Array.from({ length: 8 }, (_, i) => avatarColor(`Player ${i + 1}`)));
    expect(set.size).toBeGreaterThan(3);
  });
});

describe('avatarInitial', () => {
  it('uppercases the first character', () => {
    expect(avatarInitial('  alex')).toBe('A');
    expect(avatarInitial('élise')).toBe('É');
  });
  it('handles blanks and emoji', () => {
    expect(avatarInitial('   ')).toBe('?');
    expect(avatarInitial('🎉 party')).toBe('🎉');
  });
});
