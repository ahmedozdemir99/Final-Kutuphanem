import { ORIGINAL_WISDOM_TEXTS } from './originalDailyWisdoms';

const DAY_MS = 86_400_000;
const DAY_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Istanbul',
  calendar: 'gregory',
  numberingSystem: 'latn',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});
const LABEL_FORMAT = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul',
  day: 'numeric',
  month: 'short',
});

// Interleave topics from adjacent entries in the curated list.
function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}
let stride = 157;
while (gcd(stride, ORIGINAL_WISDOM_TEXTS.length) !== 1) stride++;
export const DAILY_WISDOMS = Object.freeze(ORIGINAL_WISDOM_TEXTS.map((_, i) => {
  const textIndex = (i * stride) % ORIGINAL_WISDOM_TEXTS.length;
  return {
    id: textIndex + 1,
    text: ORIGINAL_WISDOM_TEXTS[textIndex],
    source: 'Özgün söz',
  };
}));

export function getWisdomDay(date: Date = new Date()): number {
  const parts = DAY_FORMAT.formatToParts(date);
  const part = (type: 'year' | 'month' | 'day') =>
    Number(parts.find(value => value.type === type)?.value);
  // Convert the Istanbul *civil* date to a day number, not to an instant.
  return Date.UTC(part('year'), part('month') - 1, part('day')) / DAY_MS;
}

export function getWisdomForDate(date: Date = new Date()) {
  const total = DAILY_WISDOMS.length;
  const index = ((getWisdomDay(date) % total) + total) % total;
  return DAILY_WISDOMS[index];
}

export function getWisdomDateLabel(date: Date): string {
  return LABEL_FORMAT.format(date);
}

export function getNextWisdomChangeAt(date: Date): number {
  const day = getWisdomDay(date);
  let before = date.getTime();
  let after = before + 26 * 60 * 60 * 1000;
  // Find the first millisecond on the next Istanbul date.
  while (after - before > 1) {
    const midpoint = Math.floor((before + after) / 2);
    if (getWisdomDay(new Date(midpoint)) === day) before = midpoint;
    else after = midpoint;
  }
  return after;
}
