import { describe, expect, it } from 'vitest';
import { isId } from '../types';
import { newId, toBase64Url } from './ids';

describe('toBase64Url', () => {
  it('matches the platform encoding, without padding', () => {
    for (const length of [0, 1, 2, 3, 15, 16, 17]) {
      const bytes = new Uint8Array(length).map((_, i) => (i * 73 + 251) % 256);
      expect(toBase64Url(bytes)).toBe(Buffer.from(bytes).toString('base64url'));
    }
  });
});

describe('newId', () => {
  it('makes 22-character ids the contract accepts', () => {
    const ids = Array.from({ length: 200 }, () => newId());
    for (const id of ids) {
      expect(id).toHaveLength(22);
      expect(isId(id)).toBe(true);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });
});
