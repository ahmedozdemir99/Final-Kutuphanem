import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchPhonePdfs, applyPhonePdfLinks, openPhonePdf } from '../src/lib/phonePdfFolder';

const book = (id: string, title: string, author: string, volumeNumber?:number) => ({id,title,author,volumeNumber});
const books = [book('1', 'İlm-i Hâl', 'Ahmet Arvâsî'), book('2', 'Yaşamak', 'Cahit Zarifoğlu'), book('3', 'Yaşamak', 'Başka Yazar'), book('4','Külliyat','Yazar',1), book('5','Külliyat','Yazar',2)];
test('exact Turkish titles/author match; duplicates, volumes and unrelated documents do not', () => {
  const names = ['ILM-I HAL.pdf','Yaşamak.pdf', 'Yaşamak - Cahit Zarifoğlu.pdf', 'Külliyat - Yazar.pdf','İlm-i Hâl Dergisi.pdf'];
  assert.deepEqual(matchPhonePdfs(names, books).map(x=>x.book?.id), ['1',undefined,'2',undefined,undefined]);
  assert.deepEqual(matchPhonePdfs(['İlm-i Hâl.pdf','İlm-i Hâl - Ahmet Arvâsî.pdf'], books).map(x=>x.book), [null,null]);
});
test('fallback is device-local and rejects files without PDF headers', async () => {
  const pdf = new File(['%PDF-1.4\n'], 'a.pdf');
  const bad = new File(['no'], 'b.pdf');
  await applyPhonePdfLinks(null, [{bookId:'1',name:'a.pdf'},{bookId:'2',name:'b.pdf'}], [pdf, bad]);
  const result = await openPhonePdf('1');
  assert.equal(result?.fileType, 'pdf');
  if (result) URL.revokeObjectURL(result.objectUrl);
  assert.equal(await openPhonePdf('2'), null);
});
