import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeIsbn, lookupIsbn } from '../src/lib/isbnLookup';
import { suggestPdfBooks } from '../src/lib/phonePdfFolder';
import { backupReminderText } from '../src/lib/backupReminder';

test('ISBN biçimi doğrulanır; geçersiz numara için veri uydurulmaz', async () => {
  assert.equal(normalizeIsbn('978-975 9955748'), '9789759955748');
  assert.equal(normalizeIsbn('123'), null);
  assert.equal(await lookupIsbn('123'), null);
});
test('benzer dosya adı yalnızca öneri olarak çıkar', () => {
  const books = [
    { id: '1', title: 'Saatleri Ayarlama Enstitüsü', author: 'Ahmet Hamdi Tanpınar' },
    { id: '2', title: 'Huzur', author: 'Ahmet Hamdi Tanpınar' },
  ];
  assert.equal(suggestPdfBooks('tanpinar_saatleri_ayarlama_enstitusu_tam.pdf', books)[0]?.id, '1');
  assert.deepEqual(suggestPdfBooks('fatura-2024.pdf', books), []);
});
test('yedek hatırlatması', () => {
  assert.match(backupReminderText(null), /henüz/);
  assert.match(backupReminderText(9), /9 gün/);
});
