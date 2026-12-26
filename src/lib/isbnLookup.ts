export interface IsbnResult { title: string; author: string; publisher: string; totalPages?: number; description: string; }

export function normalizeIsbn(value: string): string | null {
  const isbn = value.replace(/[-\s]/g, '').toUpperCase();
  return /^(?:\d{9}[\dX]|\d{13})$/.test(isbn) ? isbn : null;
}

async function json(url: string): Promise<any> {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

/** Real catalogue lookup. Returns null when no catalogue knows the number; never invents data. */
export async function lookupIsbn(value: string): Promise<IsbnResult | null> {
  const isbn = normalizeIsbn(value);
  if (!isbn) return null;
  let failed = 0;
  try {
    const info = (await json(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}`))?.items?.[0]?.volumeInfo;
    if (info?.title) return {
      title: [info.title, info.subtitle].filter(Boolean).join(': '), author: info.authors?.join(', ') ?? '',
      publisher: info.publisher ?? '', totalPages: info.pageCount || undefined, description: info.description ?? ''
    };
  } catch { failed++; }
  try {
    const book = (await json(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`))?.[`ISBN:${isbn}`];
    if (book?.title) return {
      title: book.title, author: book.authors?.map((a: any) => a.name).join(', ') ?? '',
      publisher: book.publishers?.[0]?.name ?? '', totalPages: book.number_of_pages || undefined, description: ''
    };
  } catch { failed++; }
  if (failed === 2) throw new Error('Kataloglara ulaşılamadı.');
  return null;
}

/** Reads an EAN-13 barcode from a photo where the browser supports it (Android Chrome does). */
export async function readIsbnBarcode(photo: Blob): Promise<string | null> {
  const Detector = (globalThis as any).BarcodeDetector;
  if (!Detector) throw new Error('Bu tarayıcı barkod okuyamıyor; numarayı elle yazın.');
  const bitmap = await createImageBitmap(photo);
  try {
    const codes = await new Detector({ formats: ['ean_13'] }).detect(bitmap);
    return codes.map((c: any) => String(c.rawValue)).find((v: string) => /^97[89]\d{10}$/.test(v)) ?? null;
  } finally { bitmap.close(); }
}
