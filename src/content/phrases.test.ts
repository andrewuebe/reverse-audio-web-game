import { describe, expect, it } from 'vitest';
import { MAX_WORDS, MIN_WORDS, PHRASES, getRandomPhrase, wordCount } from './phrases';

describe('PHRASES', () => {
  it('has at least 80 entries', () => {
    expect(PHRASES.length).toBeGreaterThanOrEqual(80);
  });

  it('has no duplicates (case/space-insensitive)', () => {
    const norm = PHRASES.map((p) => p.toLowerCase().replace(/\s+/g, ' ').trim());
    expect(new Set(norm).size).toBe(PHRASES.length);
  });

  it('keeps every phrase within word and length bounds', () => {
    for (const p of PHRASES) {
      expect(p, p).toBe(p.trim());
      expect(wordCount(p), p).toBeGreaterThanOrEqual(MIN_WORDS);
      expect(wordCount(p), p).toBeLessThanOrEqual(MAX_WORDS);
      expect(p.length, p).toBeGreaterThanOrEqual(5);
      expect(p.length, p).toBeLessThanOrEqual(32);
      expect(p, p).toMatch(/^[A-Za-z' ]+$/);
    }
  });
});

describe('getRandomPhrase', () => {
  it('returns a phrase from the list', () => {
    expect(PHRASES).toContain(getRandomPhrase());
  });

  it('never returns an excluded phrase while others remain', () => {
    const exclude = PHRASES.slice(0, PHRASES.length - 1);
    for (const r of [0, 0.5, 0.9999]) {
      expect(getRandomPhrase(exclude, () => r)).toBe(PHRASES[PHRASES.length - 1]);
    }
  });

  it('avoids an immediate repeat across many draws', () => {
    let prev = getRandomPhrase();
    for (let i = 0; i < 500; i++) {
      const next = getRandomPhrase([prev]);
      expect(next).not.toBe(prev);
      prev = next;
    }
  });

  it('falls back when everything is excluded, still skipping the last one', () => {
    const last = PHRASES[3];
    const exclude = [...PHRASES.filter((p) => p !== last), last];
    for (const r of [0, 0.3, 0.9999]) {
      const got = getRandomPhrase(exclude, () => r);
      expect(PHRASES).toContain(got);
      expect(got).not.toBe(last);
    }
  });

  it('is safe when random() returns 1', () => {
    expect(PHRASES).toContain(getRandomPhrase([], () => 1));
  });
});
