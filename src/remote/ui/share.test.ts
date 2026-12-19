import { describe, expect, it } from 'vitest';
import {
  ANOTHER_MESSAGE,
  INVITE_MESSAGE,
  REMINDER_MESSAGES,
  REPLY_MESSAGE,
  canShare,
  copyLink,
  gameLink,
  guessRoundFor,
  reminderMessage,
  replyMessage,
  shareLink,
  waitingMessage,
  waitingMessageKind,
  type ShareEnv,
} from './share';
import type { GameView, RoundView, Seat } from '../types';

const ID = 'AAAAAAAAAAAAAAAAAAAAAA';

function round(n: number, sender: Seat): RoundView {
  return { n, sender, original: `clip-${n}`, sentAt: n };
}

function view(you: Seat | null, rounds: RoundView[]): Pick<GameView, 'round' | 'rounds' | 'you'> {
  return { you, rounds, round: rounds[rounds.length - 1]?.n ?? 0 };
}

function abortError(): Error {
  const err = new Error('closed');
  err.name = 'AbortError';
  return err;
}

describe('gameLink', () => {
  it('is the origin plus /r/<id>', () => {
    expect(gameLink('https://backwords.example', ID)).toBe(`https://backwords.example/r/${ID}`);
  });

  it('does not double a trailing slash', () => {
    expect(gameLink('http://localhost:3000/', ID)).toBe(`http://localhost:3000/r/${ID}`);
  });
});

describe('messages', () => {
  it('uses the PRD wording for the first invite', () => {
    expect(INVITE_MESSAGE).toBe('I recorded something backwards. Bet you can’t work out what I said.');
  });

  it('puts a typed guess in front of the reply', () => {
    expect(replyMessage('purple banana')).toBe(
      'I guessed ‘purple banana’. Hear how I did, then it’s your turn.',
    );
  });

  it('leaves the guess out when there is none', () => {
    expect(replyMessage()).toBe(REPLY_MESSAGE);
    expect(replyMessage(null)).toBe(REPLY_MESSAGE);
    expect(replyMessage('   ')).toBe(REPLY_MESSAGE);
  });

  it('flattens and caps a guess', () => {
    expect(replyMessage('  purple\n\tbanana  ')).toContain('‘purple banana’');
    const long = replyMessage('x'.repeat(500));
    expect(long.length).toBeLessThan(140);
  });

  it('gets lighter on repeat reminders and then stays put', () => {
    expect(reminderMessage(0)).toBe(REMINDER_MESSAGES[0]);
    expect(reminderMessage(1)).toBe(REMINDER_MESSAGES[1]);
    expect(reminderMessage(99)).toBe(REMINDER_MESSAGES[REMINDER_MESSAGES.length - 1]);
    expect(reminderMessage(-3)).toBe(REMINDER_MESSAGES[0]);
    expect(reminderMessage(Number.NaN)).toBe(REMINDER_MESSAGES[0]);
  });

  it('never repeats the invite as a reminder', () => {
    expect(REMINDER_MESSAGES).not.toContain(INVITE_MESSAGE);
    expect(new Set(REMINDER_MESSAGES).size).toBe(REMINDER_MESSAGES.length);
  });
});

describe('waitingMessageKind', () => {
  it('is the invite for sound 1', () => {
    const v = view(1, [round(1, 1)]);
    expect(waitingMessageKind(v)).toBe('invite');
    expect(guessRoundFor(v)).toBeNull();
    expect(waitingMessage(v, 'ignored')).toBe(INVITE_MESSAGE);
  });

  it('is a reply when this player copied the round before', () => {
    const v = view(2, [round(1, 1), round(2, 2)]);
    expect(waitingMessageKind(v)).toBe('reply');
    expect(guessRoundFor(v)).toBe(1);
    expect(waitingMessage(v, 'purple banana')).toBe(replyMessage('purple banana'));
    expect(waitingMessage(v)).toBe(REPLY_MESSAGE);
  });

  it('is another serve when this player also sent the round before (stall rescue)', () => {
    const v = view(1, [round(1, 1), round(2, 1)]);
    expect(waitingMessageKind(v)).toBe('another');
    expect(guessRoundFor(v)).toBeNull();
    expect(waitingMessage(v, 'a guess that is not theirs')).toBe(ANOTHER_MESSAGE);
  });

  it('works on later rounds, where only two rounds are kept', () => {
    expect(waitingMessageKind(view(1, [round(4, 2), round(5, 1)]))).toBe('reply');
    expect(guessRoundFor(view(1, [round(4, 2), round(5, 1)]))).toBe(4);
  });

  it('falls back to the neutral message when the round before is unknown', () => {
    expect(waitingMessageKind(view(1, [round(3, 1)]))).toBe('another');
    expect(waitingMessageKind(view(null, [round(2, 1), round(3, 2)]))).toBe('another');
  });
});

describe('shareLink', () => {
  const message = { text: INVITE_MESSAGE, url: gameLink('https://backwords.example', ID) };

  it('opens the share sheet with the text and the link', async () => {
    const calls: unknown[] = [];
    const env: ShareEnv = {
      share: async (data) => {
        calls.push(data);
      },
      writeText: async () => {
        throw new Error('should not copy');
      },
    };
    expect(await shareLink(message, env)).toBe('shared');
    expect(calls).toEqual([{ text: message.text, url: message.url }]);
  });

  it('reports a closed share sheet as cancelled and copies nothing', async () => {
    let copied = false;
    const env: ShareEnv = {
      share: async () => {
        throw abortError();
      },
      writeText: async () => {
        copied = true;
      },
    };
    expect(await shareLink(message, env)).toBe('cancelled');
    expect(copied).toBe(false);
  });

  it('copies the link when the share sheet refuses', async () => {
    const copied: string[] = [];
    const env: ShareEnv = {
      share: async () => {
        const err = new Error('gesture expired');
        err.name = 'NotAllowedError';
        throw err;
      },
      writeText: async (text) => {
        copied.push(text);
      },
    };
    expect(await shareLink(message, env)).toBe('copied');
    expect(copied).toEqual([message.url]);
  });

  it('copies the link when there is no share sheet', async () => {
    const copied: string[] = [];
    const env: ShareEnv = {
      writeText: async (text) => {
        copied.push(text);
      },
    };
    expect(canShare(env)).toBe(false);
    expect(await shareLink(message, env)).toBe('copied');
    expect(copied).toEqual([message.url]);
  });

  it('fails without throwing when nothing works', async () => {
    expect(await shareLink(message, {})).toBe('failed');
    expect(
      await shareLink(message, {
        writeText: async () => {
          throw new Error('blocked');
        },
      }),
    ).toBe('failed');
  });
});

describe('copyLink', () => {
  it('copies the link alone', async () => {
    const copied: string[] = [];
    const url = gameLink('https://backwords.example', ID);
    expect(await copyLink(url, { writeText: async (text) => void copied.push(text) })).toBe('copied');
    expect(copied).toEqual([url]);
  });

  it('fails without a clipboard', async () => {
    expect(await copyLink('https://backwords.example/r/x', {})).toBe('failed');
  });
});
