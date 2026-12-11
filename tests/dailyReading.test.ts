import assert from 'node:assert/strict';
import test from 'node:test';
import type { ReadingSession, UserBook } from '../src/types';
import { pickDailyReading } from '../src/lib/dailyReading';

const book = (id: string, status: UserBook['status'] = 'reading', updatedAt = '2026-12-07'): UserBook =>
  ({id, status, title:id, updatedAt, createdAt:updatedAt, category:'', author:'', coverUrl:'', totalPages:100, currentPage:5});
const session = (bookId: string, date: string, hour: string): ReadingSession =>
  ({id:bookId+hour,bookId,date,bookTitle:bookId,createdAt:date+'T'+hour,pagesRead:5,isMultiVolume:false});

test('opens the most recent active book, not paused or completed books', () => {
  const list = [book('older'),book('done','completed'),book('read'),book('pause','paused')];
  const reads = [session('older','2026-12-10','08:00Z'),session('read','2026-12-10','19:00Z'),session('done','2026-12-11','10:00Z'),session('pause','2026-12-11','13:00Z')];
  assert.equal(pickDailyReading(list, reads)?.id,'read');
  assert.equal(list[0].id,'older');
});
test('falls back to the most recently updated active book if there is no reading session', () => {
  assert.equal(pickDailyReading([book('older'),book('current','reading','2026-12-10')],[])?.id,'current');
});
test('no active books means honest empty state', () => {
  assert.equal(pickDailyReading([book('paused','paused')],[]),undefined);
  assert.equal(pickDailyReading([],[]),undefined);
});
