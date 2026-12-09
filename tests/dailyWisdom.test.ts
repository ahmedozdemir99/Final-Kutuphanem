import test from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_WISDOMS, getNextWisdomChangeAt, getWisdomDateLabel, getWisdomDay, getWisdomForDate } from '../src/data/dailyWisdomData';

const DAY_MS = 86_400_000;
const normalized = (value: string) => value.normalize('NFKC').toLocaleLowerCase('tr-TR').replace(/[^\p{L}\p{N}]/gu, '');

test('all 400 Turkish originals are unique, short, and explicitly unattributed', () => {
  assert.ok(DAILY_WISDOMS.length >= 400);
  assert.equal(new Set(DAILY_WISDOMS.map(w => normalized(w.text))).size, DAILY_WISDOMS.length);
  assert.equal(new Set(DAILY_WISDOMS.map(w => w.id)).size, DAILY_WISDOMS.length);
  for (const wisdom of DAILY_WISDOMS) {
    assert.ok(wisdom.text.length >= 20 && wisdom.text.length <= 110);
    assert.equal(wisdom.source, 'Özgün söz');
  }
});

test('Istanbul midnight advances exactly once, independently of device timezone', () => {
  const before = new Date('2026-12-31T20:59:59.999Z');
  const midnight = new Date('2026-12-31T21:00:00.000Z');
  const endOfDay = new Date('2027-01-01T20:59:59.999Z');
  assert.equal(getWisdomDay(midnight), getWisdomDay(before) + 1);
  assert.equal(getNextWisdomChangeAt(before), midnight.getTime());
  assert.equal(getNextWisdomChangeAt(midnight), midnight.getTime() + DAY_MS);
  assert.notEqual(getWisdomForDate(before).id, getWisdomForDate(midnight).id);
  assert.equal(getWisdomForDate(midnight).id, getWisdomForDate(endOfDay).id);
  assert.match(getWisdomDateLabel(midnight), /^1\s/);
});

test('leap day has its own quote; a whole cycle is unique even across two calendar years', () => {
  const start = Date.parse('2027-12-31T21:00:00Z');
  const count = DAILY_WISDOMS.length;
  const ids = Array.from({ length: count + 1 }, (_, offset) => getWisdomForDate(new Date(start + offset * DAY_MS)).id);
  assert.equal(new Set(ids.slice(0, count)).size, count);
  assert.equal(ids[0], ids[count]);
  assert.equal(getWisdomDay(new Date('2028-02-29T12:00:00Z')), getWisdomDay(new Date('2028-02-28T12:00:00Z')) + 1);
  assert.equal(getWisdomDay(new Date('2028-03-01T12:00:00Z')), getWisdomDay(new Date('2028-02-29T12:00:00Z')) + 1);
});
