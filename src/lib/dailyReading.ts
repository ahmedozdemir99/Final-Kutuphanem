import type { ReadingSession, UserBook } from '../types';

export function pickDailyReading(books: readonly UserBook[], sessions: readonly ReadingSession[]): UserBook | undefined {
  const active = books.filter(({ status }) => status === 'reading');
  if (!active.length) return undefined;
  const recency = new Map<string, string>();
  for (const { bookId, date, createdAt } of sessions) {
    const key = (date || '') + '|' + (createdAt || '');
    if (key > (recency.get(bookId) || '')) recency.set(bookId, key);
  }

  return active.sort((a, b) =>
    (recency.get(b.id) || '').localeCompare(recency.get(a.id) || '') ||
    (b.startDate || '').localeCompare(a.startDate || '') ||
    (b.updatedAt || '').localeCompare(a.updatedAt || '') ||
    a.id.localeCompare(b.id))[0];
}
