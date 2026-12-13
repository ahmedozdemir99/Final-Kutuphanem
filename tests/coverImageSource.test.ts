import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isValidCoverDimensions, resolveCoverImageSource } from '../src/lib/coverImageSource';
test('Open Library missing covers request a real failure instead of a white placeholder', () => {
 assert.equal(resolveCoverImageSource('https://covers.openlibrary.org/b/id/3293338-L.jpg'), 'https://covers.openlibrary.org/b/id/3293338-L.jpg?default=false');
 assert.equal(resolveCoverImageSource('https://covers.openlibrary.org/b/id/5-L.jpg?default=false'), 'https://covers.openlibrary.org/b/id/5-L.jpg?default=false');
 assert.equal(resolveCoverImageSource('data:image/jpeg;base64,abc'), 'data:image/jpeg;base64,abc');
 assert.equal(resolveCoverImageSource('https://example.org/real.jpg'), 'https://example.org/real.jpg');
 assert.ok(!isValidCoverDimensions(1, 1));
 assert.ok(!isValidCoverDimensions(0, 400));
 assert.ok(isValidCoverDimensions(320, 480));
});
