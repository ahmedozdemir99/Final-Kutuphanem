import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isTemporaryBookCover } from '../src/lib/temporaryBookCovers';
import { calculateMatchConfidence, isBookMissingCover } from '../src/lib/coverFetcher';
import type { UserBook } from '../src/types';

test('temporary cover detector never flags a remote cover or an arbitrary local image', () => {
  for (const value of ['https://example.org/cover.jpg','data:image/jpeg;base64,abc','data:image/png;base64,abc','',undefined]) {
    assert.equal(isTemporaryBookCover(value), false);
  }
});
test('real Open Library covers using default=false are not mistaken for placeholders', () => {
  const check = (coverUrl: string) => isBookMissingCover({coverUrl} as UserBook);
  assert.equal(check('https://covers.openlibrary.org/b/id/1234-L.jpg?default=false'), false);
  assert.equal(check('https://example.org/default-cover.jpg?x=1'), true);
  assert.equal(check('https://example.org/placeholder.jpg'), true);
  assert.equal(check('https://images.unsplash.com/photo'), true);
});

test('score requires both title and author without ISBN, and rejects wrong volumes', () => {
  assert.ok(calculateMatchConfidence('Mişkâtü’l-Envâr','İmam Gazâlî','Mişkatu’l-Envar','Gazali') >= 80);
  assert.ok(calculateMatchConfidence('Barla Lâhikası','Bediüzzaman Said Nursî','Barla Lahikası','Said Nursi') >= 80);
  assert.ok(calculateMatchConfidence('Barla Lâhikası','Said Nursi','Barla Lahikası','Ahmet Yilmaz') < 80);
  assert.ok(calculateMatchConfidence('Barla Lâhikası','Said Nursi','Kastamonu Lahikası','Said Nursi') < 80);
  assert.equal(calculateMatchConfidence('İhyâu Ulûmi’d-Dîn (1. Cilt)','Gazali','İhyâu Ulûmi’d-Dîn (2. Cilt)','Gazali'),0);
  assert.equal(calculateMatchConfidence('İhyâu Ulûmi’d-Dîn (1. Cilt)','Gazali','İhyâu Ulûmi’d-Dîn','Gazali'),0);
});
