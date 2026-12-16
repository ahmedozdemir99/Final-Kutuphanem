import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foldPdfSearchText, pdfBitmapScale } from '../src/lib/pdfRendering';

test('large PDF scans preserve zoom without allocating huge canvas bitmaps', () => {
  const scale = pdfBitmapScale(3600,5500,3.5,2);
  assert(5500 * scale <= 4096);
  assert(3600 * 5500 * scale * scale <= 6_000_001);
  assert.equal(pdfBitmapScale(600,800,1,2),2);
  assert.throws(() => pdfBitmapScale(0,800,1,2));
});

test('PDF search compares Turkish and English case and accented text safely', () => {
  assert.equal(foldPdfSearchText('NEW EDITION'), 'new edition');
  assert.equal(foldPdfSearchText('IŞIK / İLİM'), foldPdfSearchText('ışık / ilim'));
});
