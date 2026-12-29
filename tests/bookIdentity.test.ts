import test from 'node:test';
import assert from 'node:assert/strict';
import { bookIdentityKey, findSameBook, shelfStatus } from '../src/lib/bookIdentity';

test('accents and author spelling do not create a second record', () => {
  assert.equal(bookIdentityKey({ title: 'Kimyâ-yı Saâdet', author: 'İmâm-ı Gazâlî' }),
    bookIdentityKey({ title: 'Kimya-yı Saadet', author: 'İmam Gazali' }));
});

test('same title by another author or another volume stays separate', () => {
  const books = [{ title: 'Bütün Şiirleri', author: 'Orhan Veli Kanık' }];
  assert.equal(findSameBook(books, { title: 'Bütün Şiirleri', author: 'Sabahattin Ali' }), undefined);
  assert.notEqual(bookIdentityKey({ title: 'İhya', author: 'Gazali', isMultiVolume: true, volumeNumber: 1 }),
    bookIdentityKey({ title: 'İhya', author: 'Gazali', isMultiVolume: true, volumeNumber: 2 }));
});

test('an unread restored book is not put on the reading shelf', () => {
  assert.equal(shelfStatus({ status: 'reading', currentPage: 0 }), 'want_to_read');
  assert.equal(shelfStatus({ status: 'reading', currentPage: 12 }), 'reading');
  assert.equal(shelfStatus({ status: 'completed', currentPage: 0 }), 'completed');
});
