const sources: Record<string, RegExp> = {
  'covers.openlibrary.org': /^\/b\/(?:id|isbn)\/[0-9X]+-[SML]\.(?:jpe?g|png)$/i,
  'api.nobelkitap.com': /^\/uploads\/[a-z0-9_-]+\.(?:webp|png|jpe?g)$/i,
  'img.kitapyurdu.com': /^\/v1\/getImage\/[a-z0-9:/_-]+$/i,
  'cdn.kibo.com.tr': /^\/temp\/[a-z0-9/_.-]+\.(?:webp|png|jpe?g)$/i,
  'd3g3ru9u2lc58p.cloudfront.net': /^\/fit-in\/\d+x\d+\/images\/products\/[a-z0-9/_.-]+\.(?:webp|png|jpe?g)$/i,
  'static.nadirkitap.com': /^\/fotograf\/[a-z0-9/_.-]+\.(?:webp|png|jpe?g)$/i,
};

function approved(raw: string, archiveHop: boolean): URL | undefined {
  if (raw.length > 1800) return;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) return;
    if (Object.hasOwn(sources, url.hostname) && sources[url.hostname].test(url.pathname)) {
      if (url.hostname === 'covers.openlibrary.org') url.search = '?default=false';
      else if (url.search) return;
      return url;
    }
    if (archiveHop && (url.hostname === 'archive.org' || /^ia\d+\.[a-z]{2}\.archive\.org$/.test(url.hostname)) &&
      /^(?:\/\d+\/items|\/download)\/[slm]_covers_\d+\/[slm]_covers_[\d_]+\.zip\/\d+-[sml]\.jpg$/i.test(url.pathname) &&
      !url.search) return url;
    if (archiveHop && /^ia\d+\.[a-z]{2}\.archive\.org$/.test(url.hostname) &&
      url.pathname === '/view_archive.php' && [...url.searchParams].length === 2 &&
      /^\/\d+\/items\/[slm]_covers_\d+\/[slm]_covers_[\d_]+\.zip$/i.test(url.searchParams.get('archive') || '') &&
      /^\d+-[sml]\.jpg$/i.test(url.searchParams.get('file') || '')) return url;
  } catch { /* invalid URL */ }
}

export async function downloadBackupCover(raw: string, request = fetch): Promise<{mime: string; bytes: Buffer} | undefined> {
  let url = approved(raw, false);
  const fromOpenLibrary = url?.hostname === 'covers.openlibrary.org';
  const limit = 2 * 1024 * 1024;
  const signal = AbortSignal.timeout(10000);
  for (let hop = 0; url && hop < 4; hop++) {
    const response = await request(url, {signal, redirect:'manual', credentials:'omit',
      headers: {Accept:'image/png,image/jpeg,image/webp,image/gif'}});
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      await response.body?.cancel();
      if (!location) return;
      url = approved(new URL(location, url).href, fromOpenLibrary);
      continue;
    }
    const mime = response.headers.get('content-type')?.split(';',1)[0].trim().toLowerCase() || '';
    if (!response.ok || !/^image\/(jpeg|png|webp|gif)$/.test(mime) ||
      Number(response.headers.get('content-length')) > limit || !response.body) {
      await response.body?.cancel();
      return;
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const {done,value} = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > limit) { await reader.cancel(); return; }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const bytes = Buffer.concat(chunks, size);
    if (!((mime === 'image/jpeg' && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) ||
      (mime === 'image/png' && bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) ||
      (mime === 'image/webp' && bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP') ||
      (mime === 'image/gif' && /^(GIF87a|GIF89a)$/.test(bytes.toString('ascii',0,6))))) return;
    return {mime, bytes};
  }
}
