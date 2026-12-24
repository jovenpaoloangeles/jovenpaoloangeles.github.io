import { beforeEach, describe, expect, it } from 'vitest';
import { countMessage, messagesLeft } from './chat-allowance';
import { followUps } from './chat-followups';

describe('followUps', () => {
  it('starts with the item the reply is about', () => {
    expect(followUps('It plots peaks.\n[[card:project:xrd-analyzer]]', ['What is XRD Analyzer?'])[0]).toBe('What is XRD Analyzer built with?');
  });

  it('never repeats a question, in any wording, and gives at most three', () => {
    const next = followUps('Text.', ['who is joven', 'What has he built?']);
    expect(next).toHaveLength(3);
    expect(next).not.toContain('What does Joven do?');
    expect(next).not.toContain('What has he built?');
  });
});

describe('messagesLeft', () => {
  beforeEach(() => localStorage.clear());

  it('counts down and recovers after 15 minutes', () => {
    for (let i = 0; i < 6; i++) countMessage(1000 + i);
    expect(messagesLeft(2000)).toBe(0);
    expect(messagesLeft(1000 + 15 * 60_000 + 10)).toBe(5);
  });

  it('survives a broken stored value', () => {
    localStorage.setItem('portfolio_chat_sent', '{oops');
    expect(messagesLeft()).toBe(5);
  });
});
