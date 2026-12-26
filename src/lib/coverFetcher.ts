import { UserBook, CoverFetchResult } from '../types';
import { resolveCoverImageSource } from './coverImageSource';

export function cleanTitleForSearch(title: string): string {
  return title
    .replace(/\([^)]*\)/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalized(value: string): string {
  return value.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/ı/g, 'i').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  let row = Array.from({length:b.length + 1}, (_, i) => i);
  for (let i=1; i<=a.length; ++i) {
    const next = [i];
    for (let j=1; j<=b.length; ++j) next[j] = Math.min(next[j-1]+1,row[j]+1,row[j-1]+Number(a[i-1]!==b[j-1]));
    row = next;
  }
  return 100 * (1 - row[b.length]/Math.max(a.length,b.length));
}

function volumeIn(title: string): string | undefined {
  const roman: Record<string,string> = {i:'1',ii:'2',iii:'3',iv:'4',v:'5',vi:'6',vii:'7',viii:'8',ix:'9',x:'10'};
  const s = normalized(title);
  const token = s.match(/\b(?:cilt|cild|volume|vol) (\d+|[ivx]{1,5})\b/)?.[1]
    ?? s.match(/\b(\d+|[ivx]{1,5}) (?:cilt|cild|volume|vol)\b/)?.[1];
  return token ? (roman[token] ?? token) : undefined;
}

function normalizedAuthor(value: string) {
  const a = normalized(value).replace(/\b(?:imam|imami|hazretleri|bediuzzaman)\b/g, '').replace(/ +/g,' ').trim();
  return ['bilinmiyor','anonim','unknown','yazar'].includes(a) ? '' : a;
}

export function calculateMatchConfidence(
  bookTitle: string, bookAuthor: string, matchedTitle?: string, matchedAuthor?: string,
  isIsbnMatch = false, declaredVolume?: number
): number {
  const required = declaredVolume ? String(declaredVolume) : volumeIn(bookTitle);
  const offered = matchedTitle ? volumeIn(matchedTitle) : undefined;
  if (required && offered && required !== offered) return 0;
  if (isIsbnMatch) return 100;
  if (!matchedTitle || !matchedAuthor || (required && !offered)) return 0;
  const t1 = normalized(bookTitle);
  const t2 = normalized(matchedTitle);
  // Subtitle differences are acceptable; unrelated titles and authors are not.
  const base1 = normalized(bookTitle.split(/[:(]/, 1)[0]);
  const base2 = normalized(matchedTitle.split(/[:(]/, 1)[0]);
  const titleScore = Math.max(similarity(t1,t2), base1.length >= 8 && base2.length >= 8 ? similarity(base1,base2) : 0);
  const actual = normalizedAuthor(bookAuthor);
  const authorScore = Math.max(...matchedAuthor.split(/[,;]+/).map(author => similarity(actual,normalizedAuthor(author))));
  return Math.floor(Math.min(titleScore,authorScore)+1e-8);
}

async function fetchCatalog(url: string, method = 'GET') {
  return fetch(url, { method, signal: AbortSignal.timeout(7_000) });
}

/** Several choices for manual picking, including weaker matches the user can judge by eye. */
export async function searchCoverCandidates(book: UserBook, limit = 8): Promise<CoverFetchResult[]> {
  const query = encodeURIComponent(`${cleanTitleForSearch(book.title)} ${book.author && book.author !== 'Bilinmiyor' ? book.author : ''}`.trim());
  const results: CoverFetchResult[] = [];
  const add = (url: string, source: 'google_books' | 'open_library', title: string, authors: string[] | undefined) => {
    const coverUrl = resolveCoverImageSource(url) || url;
    if (results.some(r => r.coverUrl === coverUrl)) return;
    results.push({ bookId: book.id, coverUrl, source, matchedTitle: title, matchedAuthor: authors?.join(', '),
      confidence: calculateMatchConfidence(book.title, book.author, title, authors?.join(', ') ?? '', false, book.volumeNumber) });
  };
  try {
    const res = await fetchCatalog(`https://www.googleapis.com/books/v1/volumes?q=${query}&maxResults=10`);
    for (const item of res.ok ? (await res.json()).items ?? [] : []) {
      const info = item.volumeInfo;
      const image = info?.imageLinks?.thumbnail || info?.imageLinks?.smallThumbnail;
      if (image) add(image.replace('http://', 'https://'), 'google_books', info.title, info.authors);
    }
  } catch { /* the other catalogue may still answer */ }
  try {
    const res = await fetchCatalog(`https://openlibrary.org/search.json?q=${query}&limit=10`);
    for (const doc of res.ok ? (await res.json()).docs ?? [] : [])
      if (doc.cover_i) add(`https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg?default=false`, 'open_library', doc.title, doc.author_name);
  } catch { /* keep what was found */ }
  return results.sort((a, b) => b.confidence - a.confidence).slice(0, limit);
}

export async function fetchCoverFromGoogleBooks(book: UserBook): Promise<CoverFetchResult | null> {
  try {
    const cleanTitle = cleanTitleForSearch(book.title);
    const cleanAuthor = book.author && book.author !== 'Bilinmiyor' ? book.author : '';

    const queries: string[] = [];
    const isbn = book.isbn?.replace(/[-\s]/g,'');
    if (isbn && /^(?:\d{9}[\dXx]|\d{13})$/.test(isbn)) queries.push(`isbn:${isbn}`);
    if (cleanTitle) {
      queries.push(encodeURIComponent(`${cleanTitle} ${cleanAuthor}`.trim()));
      queries.push(encodeURIComponent(cleanTitle));
    }

    for (const q of queries) {
      const res = await fetchCatalog(`https://www.googleapis.com/books/v1/volumes?q=${q}&maxResults=5`);
      if (res.status === 429 || res.status === 403) break;
      if (!res.ok) continue;

      const data = await res.json();
      if (!data.items || data.items.length === 0) continue;

      for (const item of data.items) {
        const volumeInfo = item.volumeInfo;
        const imageLinks = volumeInfo?.imageLinks;
        if (imageLinks && (imageLinks.thumbnail || imageLinks.smallThumbnail || imageLinks.medium || imageLinks.large)) {
          let imageUrl = imageLinks.thumbnail || imageLinks.smallThumbnail || imageLinks.medium || imageLinks.large;
          imageUrl = imageUrl.replace('http://', 'https://');

          const isIsbnMatch = !!(isbn && volumeInfo.industryIdentifiers?.some((id: any) => id.identifier === isbn));
          const confidence = calculateMatchConfidence(
            book.title,
            book.author,
            [volumeInfo.title, volumeInfo.subtitle].filter(Boolean).join(': '),
            volumeInfo.authors ? volumeInfo.authors.join(', ') : '',
            isIsbnMatch, book.volumeNumber
          );

          if (confidence >= 80) {
            return {
              bookId: book.id,
              coverUrl: resolveCoverImageSource(imageUrl) || imageUrl,
              source: 'google_books',
              confidence,
              matchedTitle: volumeInfo.title,
              matchedAuthor: volumeInfo.authors?.join(', '),
              matchedIsbn: volumeInfo.industryIdentifiers?.[0]?.identifier
            };
          }
        }
      }
    }
  } catch (err) {
    console.warn("Google Books API fetch error:", err);
  }
  return null;
}

export async function fetchCoverFromOpenLibrary(book: UserBook): Promise<CoverFetchResult | null> {
  try {
    const cleanTitle = cleanTitleForSearch(book.title);
    const cleanAuthor = book.author && book.author !== 'Bilinmiyor' ? book.author : '';

    if (book.isbn && book.isbn.trim().length >= 10) {
      const cleanIsbn = book.isbn.trim().replace(/[-\s]/g, '');
      if (/^(?:\d{9}[\dXx]|\d{13})$/.test(cleanIsbn)) {
        const coverUrl = resolveCoverImageSource(`https://covers.openlibrary.org/b/isbn/${cleanIsbn}-L.jpg?default=false`)!;
        const testRes = await fetchCatalog(coverUrl, 'HEAD');
        if (testRes.ok) {
          return {
            bookId: book.id,
            coverUrl,
            source: 'open_library',
            confidence: 100,
            matchedIsbn: cleanIsbn
          };
        }
        const isbnSearch = await fetchCatalog(`https://openlibrary.org/search.json?isbn=${encodeURIComponent(cleanIsbn)}&limit=3`);
        if (isbnSearch.ok) {
          const isbnData = await isbnSearch.json();
          const hit = Array.isArray(isbnData?.docs) ? isbnData.docs.find((d: any) => d?.cover_i) : undefined;
          if (hit?.cover_i) {
            const hitUrl = resolveCoverImageSource(`https://covers.openlibrary.org/b/id/${hit.cover_i}-L.jpg?default=false`)!;
            return {
              bookId: book.id,
              coverUrl: hitUrl,
              source: 'open_library',
              confidence: 100,
              matchedTitle: hit.title,
              matchedAuthor: Array.isArray(hit.author_name) ? hit.author_name.join(', ') : undefined,
              matchedIsbn: cleanIsbn
            };
          }
        }
      }
    }

    const query = encodeURIComponent(`${cleanTitle} ${cleanAuthor}`.trim());
    const res = await fetchCatalog(`https://openlibrary.org/search.json?q=${query}&limit=5`);
    if (!res.ok) return null;

    const data = await res.json();
    if (data.docs && data.docs.length > 0) {
      for (const docItem of data.docs) {
        if (docItem.cover_i) {
          const coverUrl = resolveCoverImageSource(`https://covers.openlibrary.org/b/id/${docItem.cover_i}-L.jpg?default=false`)!;
          const confidence = calculateMatchConfidence(
            book.title,
            book.author,
            docItem.title,
            docItem.author_name ? docItem.author_name.join(', ') : '', false, book.volumeNumber
          );

          if (confidence >= 80) {
            return {
              bookId: book.id,
              coverUrl,
              source: 'open_library',
              confidence,
              matchedTitle: docItem.title,
              matchedAuthor: docItem.author_name?.join(', ')
            };
          }
        }
      }
    }
  } catch (err) {
    console.warn("Open Library fetch error:", err);
  }
  return null;
}

export function isBookMissingCover(book: UserBook): boolean {
  if (!book.coverUrl || book.coverUrl.trim() === '') return true;
  if (book.coverSource === 'missing') return true;
  if (book.coverUrl.startsWith('data:image/')) return false;
  // Open Library's ?default=false means reject a missing image, not that
  // a successful cover URL is a default/placeholder illustration.
  const path = book.coverUrl.split(/[?#]/, 1)[0].toLowerCase();
  if (path.includes('placeholder') || /(?:^|[\/_-])default(?:[.\/_-]|$)/.test(path)) return true;
  if (path.includes('unsplash.com')) return true;
  return false;
}

export async function findSmartCoverForBook(book: UserBook, forceRefetch: boolean = false): Promise<CoverFetchResult | null> {
  // If book has verified custom cover and not forcing refetch
  if (!forceRefetch && book.coverUrl && !isBookMissingCover(book) && book.coverSource === 'user') {
    return {
      bookId: book.id,
      coverUrl: book.coverUrl,
      source: 'user',
      confidence: 100
    };
  }

  // 1. Query Google Books API with multi-pass search
  const googleRes = await fetchCoverFromGoogleBooks(book);
  if (googleRes && googleRes.confidence >= 80) {
    return googleRes;
  }

  // 2. Query Open Library
  const openLibRes = await fetchCoverFromOpenLibrary(book);
  if (openLibRes && openLibRes.confidence >= 80) {
    return openLibRes;
  }

  return googleRes || openLibRes || null;
}
