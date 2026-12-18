import { describe, expect, it } from 'vitest';
import {
  CHAIN_LINE_MAX,
  chainLine,
  chainShareMeta,
  clipKindForPosition,
  linkSubLabel,
  nameOr,
  phraseRowText,
  refKey,
} from './chain';

describe('chainLine', () => {
  it('joins short chains in full', () => {
    expect(chainLine(['Ana', 'Ben', 'Cleo'])).toBe('Ana → Ben → Cleo');
    expect(chainLine(['Ana', 'Ben', 'Cleo', 'Dev'])).toBe('Ana → Ben → Cleo → Dev');
  });

  it('collapses the middle when the full line is too long', () => {
    const names = ['Player 1', 'Player 2', 'Player 3', 'Player 4'];
    expect(names.join(' → ').length).toBeGreaterThan(CHAIN_LINE_MAX);
    expect(chainLine(names)).toBe('Player 1 → … → Player 4');
  });

  it('never collapses two names and handles empty input', () => {
    expect(chainLine(['Abcdefghijkl', 'Mnopqrstuvwx'])).toBe('Abcdefghijkl → Mnopqrstuvwx');
    expect(chainLine([])).toBe('');
  });

  it('respects a custom limit', () => {
    expect(chainLine(['Ana', 'Ben', 'Cleo'], 5)).toBe('Ana → … → Cleo');
  });
});

describe('labels', () => {
  it('row sub-label and analytics kind follow the position', () => {
    expect(linkSubLabel(1)).toBe('backwards');
    expect(linkSubLabel(2)).toBe('copy');
    expect(linkSubLabel(8)).toBe('copy');
    expect(clipKindForPosition(1)).toBe('target');
    expect(clipKindForPosition(3)).toBe('take');
  });

  it('refKey is unique per clip', () => {
    expect(refKey({ turnIndex: 0, kind: 'reversed' })).toBe('0:reversed');
    expect(refKey({ turnIndex: 0, kind: 'original' })).not.toBe(refKey({ turnIndex: 0, kind: 'reversed' }));
    expect(refKey({ turnIndex: 2, kind: 'imitation' })).toBe('2:imitation');
  });

  it('nameOr falls back on blank names', () => {
    expect(nameOr(' Ana ')).toBe('Ana');
    expect(nameOr('')).toBe('Someone');
    expect(nameOr(undefined, 'Player')).toBe('Player');
  });
});

describe('phraseRowText', () => {
  it('asks the question until the original has played', () => {
    expect(phraseRowText('Ana', 'mamma mia', false)).toEqual({ text: 'What did Ana actually say?', quoted: false });
    expect(phraseRowText('Ana', undefined, false)).toEqual({ text: 'What did Ana actually say?', quoted: false });
  });

  it('shows the idea in quotes afterwards', () => {
    expect(phraseRowText('Ana', ' mamma mia ', true)).toEqual({ text: '“mamma mia”', quoted: true });
  });

  it('asks the starter to say it when no idea was used', () => {
    expect(phraseRowText('Ana', undefined, true)).toEqual({ text: 'Ana, tell everyone what you said', quoted: false });
    expect(phraseRowText('Ana', '   ', true).quoted).toBe(false);
  });
});

describe('chainShareMeta', () => {
  it('uses the chain filename and a chain title', () => {
    const meta = chainShareMeta('Ana', 'Zoë');
    expect(meta.filename).toBe('backwords-chain-ana-zoe.wav');
    expect(meta.title).toBe('BackWords chain');
    expect(meta.text).toContain('Ana → … → Zoë');
  });
});
