// How many AI messages this visitor has left, counted in the browser.
// ponytail: the real limit is per connection and lives in the database, so two
// people sharing one can run out sooner; the server's own message covers that.
const KEY = 'portfolio_chat_sent';
const MAX = 5;
const WINDOW_MS = 15 * 60 * 1000;

function recent(now: number): number[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((t) => typeof t === 'number' && t <= now && now - t < WINDOW_MS) : [];
  } catch {
    return [];
  }
}

export const messagesLeft = (now = Date.now()) => Math.max(0, MAX - recent(now).length);

export const countMessage = (now = Date.now()) =>
  localStorage.setItem(KEY, JSON.stringify([...recent(now), now].slice(-MAX)));
