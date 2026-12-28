import { searchCoverCandidates } from './coverFetcher';
import { UserBook } from '../types';

// Katalog kapakları: sonuçlar saklanır ve aynı anda en fazla iki arama yapılır;
// yüzlerce kart birden aranırsa kitap servisleri istekleri reddediyor.
const CACHE_KEY = 'dk_catalog_cover_cache';
const MISS_RETRY_MS = 60 * 60 * 1000;
type Entry = { url: string; at: number };

function readCache(): Record<string, Entry> {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch { return {}; }
}

function writeCache(key: string, url: string) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ...readCache(), [key]: { url, at: Date.now() } }));
  } catch { /* Depolama doluysa kapak yalnızca bu oturumda gösterilir. */ }
}

let active = 0;
const waiting: Array<() => void> = [];
const pending = new Map<string, Promise<string | undefined>>();

async function limited<T>(job: () => Promise<T>): Promise<T> {
  if (active >= 2) await new Promise<void>(resolve => waiting.push(resolve));
  else active++;
  try {
    return await job();
  } finally {
    const next = waiting.shift();
    if (next) next(); else active--;
  }
}

export function lookupCatalogCover(title: string, author: string, category: string): Promise<string | undefined> {
  const key = `${title}|${author}`.toLocaleLowerCase('tr');
  const cached = readCache()[key];
  if (cached && (cached.url || Date.now() - cached.at < MISS_RETRY_MS)) return Promise.resolve(cached.url || undefined);
  let job = pending.get(key);
  if (!job) {
    const book = { id: 'cover-lookup', title, author, category, totalPages: 300, currentPage: 0, status: 'reading' } as unknown as UserBook;
    job = limited(async () => {
      const match = (await searchCoverCandidates(book, 8)).find(candidate => candidate.confidence >= 80);
      writeCache(key, match?.coverUrl ?? '');
      return match?.coverUrl;
    }).finally(() => pending.delete(key));
    pending.set(key, job);
  }
  return job;
}
