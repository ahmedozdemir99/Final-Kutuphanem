import test from 'node:test';
import assert from 'node:assert/strict';
import { downloadBackupCover } from '../server/backupCover.ts';

test('public image fallback follows the known Open Library to Archive chain', async () => {
  const paths = [
    'https://archive.org/download/l_covers_0012/l_covers_0012_24.zip/0012242210-L.jpg',
    'https://ia600100.us.archive.org/view_archive.php?archive=/5/items/l_covers_0012/l_covers_0012_24.zip&file=0012242210-L.jpg'
  ];
  let calls = 0;
  const fetcher: typeof fetch = async (_url, init) => {
    assert.equal(init?.redirect, 'manual');
    return calls < 2 ? new Response(null,{status:302,headers:{location:paths[calls++]}}) :
      new Response(new Uint8Array([255,216,255,0]),{headers:{'content-type':'image/jpeg'}});
  };
  const result = await downloadBackupCover('https://covers.openlibrary.org/b/id/12242210-L.jpg', fetcher);
  assert.equal(result?.mime, 'image/jpeg');
});

test('unknown source and redirects outside supported cover URLs are not fetched', async () => {
  let calls = 0;
  const fetcher: typeof fetch = async () => {
    calls++;
    return new Response(null,{status:302,headers:{location:'https://example.com/not-a-cover'}});
  };
  assert.equal(await downloadBackupCover('https://example.com/test.jpg', fetcher), undefined);
  assert.equal(calls,0);
  assert.equal(await downloadBackupCover('https://api.nobelkitap.com/uploads/cover.webp', fetcher), undefined);
  assert.equal(calls,1);
});
