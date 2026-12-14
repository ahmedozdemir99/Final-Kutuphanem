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

test('export normalizes legacy/incomplete records without failing and produces valid restorable ZIP', async () => {
  const dirtyBooks = [
    { id: 'dup', title: 'Kitap 1', author: undefined as any, category: undefined as any, totalPages: '120' as any, currentPage: -5 as any, status: 'bilinmiyor' as any, coverUrl: '', createdAt: { seconds: 1700000000 } as any, updatedAt: undefined as any },
    { id: 'dup', title: 'Kitap 2', author: 'Yazar', category: 'Tarih', totalPages: 250, currentPage: 12, status: 'reading' as const, coverUrl: '', createdAt: when, updatedAt: when }
  ];
  const dirtyQuotes = [
    { id: 'q-1', bookId: undefined as any, bookTitle: undefined as any, author: undefined as any, quoteText: 'Hikmetli bir söz', createdAt: undefined as any },
    { id: 'q-1', bookId: 'dup', bookTitle: 'Kitap 2', author: 'Yazar', quoteText: 'İkinci söz', createdAt: when }
  ];
  const parts: Blob[] = [];
  for await (const part of makePortableBackupParts({
    books: dirtyBooks,
    sessions: [{ id: 's-1', bookId: '', bookTitle: '', date: '', pagesRead: '15' as any, isMultiVolume: false, createdAt: '' }],
    reviews: [{ id: 'r-1', bookId: 'dup', bookTitle: 'Kitap 2', author: '', rating: '5' as any, content: 'Güzel', createdAt: '', updatedAt: '' }],
    quotes: dirtyQuotes,
    words: [{ id: 'w-1', word: 'Hikmet', meaning: 'Bilgelik', isLearned: false, createdAt: '' }]
  }, async () => new Map())) {
    parts.push(part.blob);
  }
  assert.equal(parts.length, 1);
  const restored = await preparePortableBackup(parts[0]);
  assert.equal(restored.catalog.books.length, 2);
  assert.notEqual(restored.catalog.books[0].id, restored.catalog.books[1].id);
  assert.equal(restored.catalog.quotes.length, 2);
  assert.notEqual(restored.catalog.quotes[0].id, restored.catalog.quotes[1].id);
});


test('device ZIP includes readable linked phone PDFs, keeps existing files, and counts unreadable links', async () => {
  const pdf = new File(['%PDF-1.4\nphone-data\n%%EOF'], 'Bağlı Kitap.pdf', { type: 'application/pdf' });
  const existing = new File(['%PDF-1.4\nexisting-data\n%%EOF'], 'Var Olan.pdf', { type: 'application/pdf' });
  const books = [makeBook('phone','Bağlı Kitap'), makeBook('existing','Var Olan'), makeBook('missing','İzin Gerekli'), makeBook('plain','Sıradan Kitap')];
  const linked = new Set(['phone', 'existing', 'missing']);
  const requested: string[] = [];
  const read = async (ids: string[]) => new Map(ids.includes('existing') ?
    [['existing', { bookId: 'existing', file: { blob: existing, fileName: existing.name, fileType: 'pdf' as const } }]] : []);
  const iter = makePortableBackupParts({ books, ...blank }, read, undefined, {
    ids: linked, read: async id => { requested.push(id); return id === 'phone' ? pdf : null; },
  });
  const first = await iter.next();
  assert.equal(first.done, false);
  if (first.done) throw new Error('Expected ZIP part');
  assert.equal(first.value.missingLinkedPdfs, 1);
  assert.deepEqual(requested, ['phone','missing']);
  const restored = await preparePortableBackup(first.value.blob);
  assert.equal(restored.media.get('phone')?.file?.fileName, pdf.name);
  assert.deepEqual(await restored.media.get('phone')?.file?.blob.arrayBuffer(), await pdf.arrayBuffer());
  assert.deepEqual(await restored.media.get('existing')?.file?.blob.arrayBuffer(), await existing.arrayBuffer());
  assert.equal(restored.media.get('missing')?.file, undefined);
});

test('full device ZIP embeds readable remote cover bytes and keeps the URL when download fails', async t => {
  const good = 'https://covers.example.com/good.png';
  const bad = 'https://covers.example.com/blocked.png';
  const fake = 'https://covers.example.com/default.png';
  const books = [
    {...makeBook('good', 'Cover'), coverUrl: good},
    {...makeBook('bad', 'Blocked'), coverUrl: bad},
    {...makeBook('fake', 'Placeholder'), coverUrl: fake},
  ];
  const request = t.mock.method(globalThis, 'fetch', async (url: URL, init: RequestInit) => {
    assert.equal(init.credentials, 'omit');
    assert.equal(init.mode, 'cors');
    return url.href === good
      ? new Response(Buffer.from(png.split(',')[1], 'base64'), {headers: {'content-type': 'image/png'}})
      : new Response('not an image', {headers: {'content-type': 'image/png'}});
  });
  const generator = makePortableBackupParts({books, ...blank}, async () => new Map(), undefined, undefined, true);
  const result = await generator.next();
  if (result.done) throw new Error('Expected device archive');
  assert.equal(request.mock.callCount(), 2);
  assert.equal(result.value.remoteCoversSaved, 1);
  assert.equal(result.value.remoteCoversSkipped, 1);
  const restored = await preparePortableBackup(result.value.blob);
  assert.equal(restored.media.get('good')?.cover, png);
  assert.equal(restored.catalog.books.find(b => b.id === 'good')?.coverUrl, good);
  assert.equal(restored.catalog.books.find(b => b.id === 'bad')?.coverUrl, bad);
  assert.equal(restored.media.get('bad'), undefined);
  await generator.return(undefined);
});

test('ZIP backup preserves optional extras (quranProgress, userProfile, deletedBookIds) and reports progress', async () => {
  const { isSafePublicHttpsUrl } = await import('../server/backupCover.ts');
  assert.equal(await isSafePublicHttpsUrl('http://127.0.0.1/a.jpg'), null);
  assert.equal(await isSafePublicHttpsUrl('https://169.254.169.254/latest'), null);
  assert.equal(await isSafePublicHttpsUrl('https://192.168.1.1/cover.png'), null);
  assert.equal(await isSafePublicHttpsUrl('https://localhost/cover.png'), null);

  const books = [makeBook('b1', 'Deneme Kitap 1'), makeBook('b2', 'Deneme Kitap 2')];
  const progressCalls: Array<[number, number]> = [];
  const iter = makePortableBackupParts(
    {
      books,
      ...blank,
      extras: {
        userProfile: { displayName: 'Okur', dailyTargetPages: 50, badges: ['b-1'] },
        quranProgress: { lastReadPage: 120, completedJuzs: [1, 2, 3], completedHatimCount: 2 },
        deletedBookIds: ['bk-old']
      }
    },
    async () => new Map(),
    undefined,
    undefined,
    false,
    (done, total) => { progressCalls.push([done, total]); }
  );
  const first = await iter.next();
  assert.equal(first.done, false);
  if (first.done) throw new Error('Expected ZIP part');
  assert.ok(progressCalls.some(([done, total]) => done === 2 && total === 2));

  const restored = await preparePortableBackup(first.value.blob);
  assert.equal(restored.extras?.userProfile?.dailyTargetPages, 50);
  assert.equal(restored.extras?.quranProgress?.lastReadPage, 120);
  assert.deepEqual(restored.extras?.quranProgress?.completedJuzs, [1, 2, 3]);
  assert.deepEqual(restored.extras?.deletedBookIds, ['bk-old']);
  await iter.return(undefined);
});

