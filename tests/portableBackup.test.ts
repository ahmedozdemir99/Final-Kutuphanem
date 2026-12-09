import assert from 'node:assert/strict';
import test from 'node:test';
import JSZip from 'jszip';
import { makePortableBackup, makePortableBackupParts, preparePortableBackup, PORTABLE_LIMITS } from '../src/lib/portableBackup';
import type { UserBook } from '../src/types';
import type { PortableMediaRecord } from '../src/lib/indexedDb';
const when='2026-12-09T00:00:00.000Z';
const makeBook=(id:string, title:string):UserBook => ({ id,title,author:'Deneme',category:'Edebiyat',totalPages:100,currentPage:7,status:'reading',coverUrl:'',createdAt:when,updatedAt:when });
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR54AAAAASUVORK5CYII=';
const blank={sessions:[],reviews:[],quotes:[],words:[]};
test('ZIP restores exact PDF, EPUB, uploaded PNG, note and reading page across old media aliases', async()=>{
  const pdf=new Blob(['%PDF-1.4\n',new Uint8Array([0,12,122,255]),'\n%%EOF']);
  const epubZip=new JSZip();epubZip.file('mimetype','application/epub+zip');
  epubZip.file('META-INF/container.xml','<container/>');
  const epub=new Blob([await epubZip.generateAsync({type:'arraybuffer'})]);
  const books=[{...makeBook('pdf-current','PDF'),localMediaIds:['pdf-old'],fileStorageUrl:'blob:temporary',userNotes:'not'},makeBook('epub','EPUB')];
  const media=new Map<string,PortableMediaRecord>([
    ['pdf-old',{bookId:'pdf-old',file:{blob:pdf,fileName:'örnek.pdf',fileType:'pdf'},cover:png}],
    ['epub',{bookId:'epub',file:{blob:epub,fileName:'örnek.epub',fileType:'epub'}}]
  ]);
  const archive=await makePortableBackup({books,...blank},media);
  const parsed=await preparePortableBackup(archive);
  assert.equal(parsed.catalog.books[0].fileStorageUrl,undefined);
  assert.equal(parsed.catalog.books[0].localMediaIds,undefined);
  assert.equal(parsed.catalog.books[0].userNotes,'not');
  assert.equal(parsed.catalog.books[0].currentPage,7);
  assert.equal(parsed.media.get('pdf-current')?.cover,png);
  assert.deepEqual(await parsed.media.get('pdf-current')?.file?.blob.arrayBuffer(),await pdf.arrayBuffer());
  assert.deepEqual(await parsed.media.get('epub')?.file?.blob.arrayBuffer(),await epub.arrayBuffer());
  const damaged=new Uint8Array(await archive.arrayBuffer());
  const fileMagic=damaged.findIndex((v,i)=>v===37&&damaged[i+1]===80&&damaged[i+2]===68);
  assert(fileMagic>=0);
  damaged[fileMagic+4]^=1;
  await assert.rejects(preparePortableBackup(new Blob([damaged])),/CRC32/i);
});
test('Oversized and unexpected ZIPs fail; no partial library is produced', async()=>{
  const tooBig={size:PORTABLE_LIMITS.archive+1,arrayBuffer(){throw new Error('must not read');}} as unknown as Blob;
  await assert.rejects(preparePortableBackup(tooBig),/boyut/);
  const fakeFile={size:PORTABLE_LIMITS.file+1,arrayBuffer(){throw new Error('must not read');}} as unknown as Blob;
  const book=makeBook('x','Örnek');
  await assert.rejects(makePortableBackup({books:[book],...blank},new Map([['x',{bookId:'x',file:{blob:fakeFile,fileName:'x.pdf',fileType:'pdf'}}]])),/96 MB/);
  const hostile=new JSZip();hostile.file('kutuphanem.json','{}');hostile.file('stuff.txt','wrong');
  const bytes=await hostile.generateAsync({type:'arraybuffer',compression:'DEFLATE'});
  await assert.rejects(preparePortableBackup(new Blob([bytes])),/geçerli/);
});

test('large libraries export in numbered, independently restorable parts without losing records', async()=>{
  const books=[makeBook('a','A'),makeBook('b','B'),makeBook('c','C')];
  const media = new Map<string, PortableMediaRecord>();
  const original = new Blob(['%PDF-1.4\n',new Uint8Array(1024 * 1024), '\n%%EOF']);
  for (const book of books) media.set(book.id, {bookId:book.id, file:{blob:original,fileName:book.id+'.pdf',fileType:'pdf'}});
  const notes = books.map(book => ({id:'note-'+book.id, bookId:book.id, bookTitle:book.title, author:book.author, quoteText:'not', createdAt:when}));
  const archives = makePortableBackupParts({books,...blank,quotes:notes}, async (ids) =>
    new Map(ids.flatMap(key => media.has(key) ? [[key,media.get(key)!] as const] : [])), 1500 * 1024);
  const all = [];
  for await (const part of archives) {
    const restored = await preparePortableBackup(part.blob);
    const book = restored.catalog.books[0];
    assert.equal(restored.catalog.books.length,1);
    assert.equal(restored.catalog.quotes[0].bookId, book.id);
    assert.deepEqual(await restored.media.get(book.id)?.file?.blob.arrayBuffer(), await original.arrayBuffer());
    all.push([book.id,part.last]);
  }
  assert.deepEqual(all,[['a',false],['b',false],['c',true]]);
});
