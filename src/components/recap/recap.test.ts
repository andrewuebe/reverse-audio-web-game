import { describe, expect, it } from 'vitest';
import type { ClipKind, ScoreRow, Turn, Verdict } from '@/game';
import {
  buildHighlights,
  joinNames,
  orderHighlights,
  pickClipOfTheGame,
  presentKinds,
  rankScores,
  shareFeedback,
  shareMetaFor,
  verdictBadge,
  winnerHeadline,
  type Highlight,
} from './recap';

const ALL: ClipKind[] = ['original', 'reversed', 'imitation', 'imitationReversed'];

function turn(index: number, verdict?: Verdict, listensUsed = 1): Turn {
  return {
    index,
    round: 0,
    recorderId: 'a',
    imitatorId: 'b',
    listensUsed,
    hasOriginal: true,
    hasImitation: true,
    verdict,
  };
}

const hl = (t: Turn, kinds: ClipKind[] = ALL): Highlight => ({ turn: t, kinds });
const row = (name: string, points: number): ScoreRow => ({ id: name, name, points, isTeam: false });

describe('presentKinds', () => {
  it('keeps canonical order and drops duplicates', () => {
    expect(presentKinds(['imitationReversed', 'original', 'original'])).toEqual(['original', 'imitationReversed']);
  });
});

describe('buildHighlights', () => {
  it('keeps judged turns or turns with audio', () => {
    const turns = [turn(0, 'correct'), turn(1), turn(2)];
    const kinds: Record<number, ClipKind[]> = { 0: [], 1: [], 2: ['reversed', 'original'] };
    const out = buildHighlights(turns, (i) => kinds[i]);
    expect(out.map((h) => h.turn.index)).toEqual([0, 2]);
    expect(out[1].kinds).toEqual(['original', 'reversed']);
  });
});

describe('pickClipOfTheGame', () => {
  it('needs at least two highlights', () => {
    expect(pickClipOfTheGame([hl(turn(0, 'miss'))])).toBeNull();
    expect(pickClipOfTheGame([])).toBeNull();
  });

  it('prefers miss over close over correct', () => {
    expect(pickClipOfTheGame([hl(turn(0, 'correct')), hl(turn(1, 'close')), hl(turn(2, 'miss'))])).toBe(2);
    expect(pickClipOfTheGame([hl(turn(0, 'correct')), hl(turn(1, 'close'))])).toBe(1);
  });

  it('breaks ties by clip count, then listens, then earliest', () => {
    expect(pickClipOfTheGame([hl(turn(0, 'miss'), ['original']), hl(turn(1, 'miss'))])).toBe(1);
    expect(pickClipOfTheGame([hl(turn(0, 'miss', 1)), hl(turn(1, 'miss', 3))])).toBe(1);
    expect(pickClipOfTheGame([hl(turn(0, 'miss')), hl(turn(1, 'miss'))])).toBe(0);
  });

  it('skips turns without audio', () => {
    expect(pickClipOfTheGame([hl(turn(0, 'miss'), []), hl(turn(1, 'correct'))])).toBe(1);
    expect(pickClipOfTheGame([hl(turn(0, 'miss'), []), hl(turn(1, 'close'), [])])).toBeNull();
  });
});

describe('orderHighlights', () => {
  const list = [hl(turn(0)), hl(turn(1)), hl(turn(2))];
  it('moves the featured turn to the front', () => {
    expect(orderHighlights(list, 2).map((h) => h.turn.index)).toEqual([2, 0, 1]);
  });
  it('keeps order without a feature', () => {
    expect(orderHighlights(list, null).map((h) => h.turn.index)).toEqual([0, 1, 2]);
  });
});

describe('joinNames', () => {
  it('joins naturally', () => {
    expect(joinNames([])).toBe('');
    expect(joinNames(['Ana'])).toBe('Ana');
    expect(joinNames(['Ana', 'Ben'])).toBe('Ana & Ben');
    expect(joinNames(['Ana', 'Ben', 'Cy'])).toBe('Ana, Ben & Cy');
  });
});

describe('shareMetaFor', () => {
  it('builds a slugified filename and copy', () => {
    const m = shareMetaFor('Zoë', 'Bob!');
    expect(m.filename).toBe('backwords-zoe-bob.wav');
    expect(m.title).toBe('BackWords: can you tell what Zoë said?');
    expect(m.text).toContain('Bob!');
  });
  it('falls back when names are missing or unsluggable', () => {
    const m = shareMetaFor(undefined, '★★');
    expect(m.filename).toBe('backwords-recorder-imitator.wav');
    expect(m.title).toBe('BackWords: can you tell what Someone said?');
  });
});

describe('winnerHeadline', () => {
  it('names a single winner', () => {
    expect(winnerHeadline([row('Ana', 5)])).toEqual({ title: 'Ana wins!', subtitle: '5 points' });
    expect(winnerHeadline([row('Ana', 1)]).subtitle).toBe('1 point');
  });
  it('handles ties', () => {
    const h = winnerHeadline([row('Ana', 3), row('Ben', 3)]);
    expect(h.title).toBe("It's a tie!");
    expect(h.subtitle).toBe('Ana & Ben · 3 points each');
  });
  it('handles no game', () => {
    expect(winnerHeadline([]).title).toBe('Game over!');
  });
});

describe('rankScores', () => {
  it('gives tied rows the same rank', () => {
    expect(rankScores([row('a', 5), row('b', 5), row('c', 3), row('d', 0)])).toEqual([1, 1, 3, 4]);
    expect(rankScores([])).toEqual([]);
  });
});

describe('shareFeedback / verdictBadge', () => {
  it('maps share results', () => {
    expect(shareFeedback('shared')?.text).toBe('Shared!');
    expect(shareFeedback('downloaded')?.text).toBe('Saved to downloads');
    expect(shareFeedback('failed')?.tone).toBe('danger');
    expect(shareFeedback('cancelled')).toBeNull();
  });
  it('maps verdicts', () => {
    expect(verdictBadge('miss').tone).toBe('danger');
    expect(verdictBadge(undefined).tone).toBe('neutral');
  });
});
