import { describe, expect, it } from 'vitest';
import { friendLabel, keepsFor, recordingProblem, sendProblem, serveCopy, servedFirstLine } from './copy';
import { clearKeptTake, keepTake, peekKeptTake } from './keptTake';

describe('friendLabel', () => {
  it('uses the name when there is one', () => {
    expect(friendLabel('Ben')).toBe('Ben');
    expect(friendLabel(' Ben ', true)).toBe('Ben');
  });

  it('falls back to "your friend"', () => {
    expect(friendLabel(null)).toBe('your friend');
    expect(friendLabel('', true)).toBe('Your friend');
    expect(friendLabel(undefined, true)).toBe('Your friend');
  });

  it('keeps markup as plain text', () => {
    expect(friendLabel('<b>Ben</b>')).toBe('<b>Ben</b>');
  });
});

describe('keepsFor', () => {
  it('speaks in whole days', () => {
    expect(keepsFor(7)).toBe('Keeps for 7 days.');
    expect(keepsFor(2)).toBe('Keeps for 2 days.');
    expect(keepsFor(1.2)).toBe('Keeps for 2 days.');
  });

  it('never counts down below a day', () => {
    expect(keepsFor(1)).toBe('Keeps for a day.');
    expect(keepsFor(0)).toBe('Keeps for a day.');
  });

  it('says nothing when the time left is unknown', () => {
    expect(keepsFor(undefined)).toBe('');
    expect(keepsFor(null)).toBe('');
    expect(keepsFor(Number.NaN)).toBe('');
  });
});

describe('serveCopy', () => {
  it('names the friend in a reply and in a stall rescue', () => {
    expect(serveCopy('reply', 'Ben').recordHint).toContain('Ben');
    expect(serveCopy('another', 'Ben').sendHint).toContain('Ben');
    expect(serveCopy('reply', null).sendHint).toMatch(/^Your friend /);
  });

  it('differs between the three kinds', () => {
    const titles = new Set([serveCopy('new', null).sendTitle, serveCopy('reply', null).sendTitle, serveCopy('another', null).sendTitle]);
    expect(titles.size).toBe(3);
  });

  it('has the SB3 line', () => {
    expect(servedFirstLine('Ben')).toBe('Ben just sent one. Copy theirs first.');
    expect(servedFirstLine(null)).toBe('Your friend just sent one. Copy theirs first.');
  });
});

describe('recordingProblem', () => {
  it('has words for a bad take and none for mic failures', () => {
    expect(recordingProblem('too-short')).toBeTruthy();
    expect(recordingProblem('silent')).toBeTruthy();
    expect(recordingProblem('error')).toBeTruthy();
    expect(recordingProblem('denied')).toBeNull();
    expect(recordingProblem(null)).toBeNull();
  });
});

describe('sendProblem', () => {
  it('lets a lost connection be retried with the same take', () => {
    expect(sendProblem('network', 'new').action).toBe('retry');
    expect(sendProblem('unavailable', 'reply').action).toBe('retry');
    expect(sendProblem('rate-limited', 'another').action).toBe('retry');
  });

  it('asks for a new recording when the clip is refused', () => {
    expect(sendProblem('bad-clip', 'new').action).toBe('retake');
    expect(sendProblem('too-large', 'reply').action).toBe('retake');
  });

  it('sends the player back to the game when it has moved on', () => {
    expect(sendProblem('stale', 'reply').action).toBe('leave');
    expect(sendProblem('gone', 'another').action).toBe('leave');
    expect(sendProblem('gone', 'new').action).toBe('retry');
  });

  it('always has plain words', () => {
    for (const code of ['network', 'bad-response', 'id-taken', 'bad-request', 'busy', 'not-ready'] as const) {
      expect(sendProblem(code, 'new').text.length).toBeGreaterThan(10);
    }
  });
});

describe('kept take', () => {
  it('keeps one take per game until cleared', () => {
    const take = { buffer: 'forward', reversed: 'backward', durationSec: 1.5, promptText: 'banana pancakes' };
    expect(peekKeptTake('game-a')).toBeNull();
    keepTake('game-a', take);
    expect(peekKeptTake<string>('game-a')).toEqual(take);
    expect(peekKeptTake('game-b')).toBeNull();
    keepTake('game-a', { ...take, durationSec: 2 });
    expect(peekKeptTake<string>('game-a')?.durationSec).toBe(2);
    clearKeptTake('game-a');
    expect(peekKeptTake('game-a')).toBeNull();
  });
});
