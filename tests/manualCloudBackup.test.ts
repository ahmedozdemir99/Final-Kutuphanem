import assert from 'node:assert/strict';
import test from 'node:test';
import { MANUAL_CLOUD_BACKUP_LIMIT_BYTES, MANUAL_CLOUD_BACKUP_LIMIT_MESSAGE, measureManualCloudBackup } from '../src/lib/manualCloudBackup.ts';

test('manual cloud limit uses UTF-8 serialized bytes, exactly inclusive at the cutoff', () => {
  const empty = { snapshotVersion: '2.0', notes: '' };
  const overhead = new TextEncoder().encode(JSON.stringify(empty)).byteLength;
  const byteBudget = MANUAL_CLOUD_BACKUP_LIMIT_BYTES - overhead;
  const notes = 'ğ'.repeat(Math.floor(byteBudget / 2)) + 'a'.repeat(byteBudget % 2);
  const exact = { ...empty, notes };
  assert.equal(JSON.stringify(exact).length < MANUAL_CLOUD_BACKUP_LIMIT_BYTES, true);
  assert.deepEqual(measureManualCloudBackup(exact), { byteSize: MANUAL_CLOUD_BACKUP_LIMIT_BYTES, fits: true });
  assert.deepEqual(measureManualCloudBackup({ ...exact, notes: notes + '🙂' }), { byteSize: MANUAL_CLOUD_BACKUP_LIMIT_BYTES + 4, fits: false });
});

test('checking a v2 metadata snapshot does not change its version or truncate the records', () => {
  const previousSchema = {
    snapshotVersion: '2.0',
    customBooks: [{ title: 'Deneme', description: 'a'.repeat(500), userNotes: 'Not' }],
    readingSessions: Array.from({ length: 405 }, (_, n) => ({ id: 'read-' + n, pagesRead: 2 })),
    quotations: [{ id: 'quote-1', text: 'Örnek alıntı' }],
  };
  const expected = structuredClone(previousSchema);
  assert.equal(measureManualCloudBackup(previousSchema).fits, true);
  assert.deepEqual(previousSchema, expected);
  assert.match(MANUAL_CLOUD_BACKUP_LIMIT_MESSAGE, /Önceki bulut yedeği değiştirilmedi/);
  assert.match(MANUAL_CLOUD_BACKUP_LIMIT_MESSAGE, /Tam Yedek İndir/);
});
