import { getAppDataFromIDB, saveBrowserRecord } from './indexedDb';
import type { UserBook } from '../types';

type Book = Pick<UserBook, 'id' | 'title' | 'author' | 'isbn' | 'volumeNumber'>;
export type PhonePdfFolder = FileSystemDirectoryHandle & {
  values(): AsyncIterable<FileSystemDirectoryHandle | FileSystemFileHandle>;
  requestPermission?(options: { mode: 'read' }): Promise<PermissionState>;
  queryPermission?(options: { mode: 'read' }): Promise<PermissionState>;
};
type Link = { bookId: string; name: string };
const key = 'phone_pdf_folder_v1';
const selectedFiles = new Map<string, File>();
type Saved = { folder: PhonePdfFolder; links: Link[] };
let state: Saved | null | undefined;

const normalize = (s: string) => s.toLocaleLowerCase('tr').normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/ı/g, 'i').replace(/[^\p{L}\p{N}]/gu, ' ').trim().replace(/ +/g, ' ');

export function matchPhonePdfs(names: string[], books: Book[]) {
  const candidates = names.map(name => {
    const basename = name.replace(/\.pdf$/i, '');
    const n = normalize(basename);
    const hits = /\.pdf$/i.test(name) ? books.filter(book => {
      const title = normalize(book.title);
      const author = normalize(book.author);
      const isbn = (book.isbn ?? '').replace(/[^\dX]/gi, '');
      return (isbn.length >= 10 && basename.replace(/[^\dX]/gi, '') === isbn)
        || (!book.volumeNumber && !!title && n === title)
        || (!book.volumeNumber && !!title && !!author && (n === title + ' ' + author || n === author + ' ' + title));
    }) : [];
    return { name, hits };
  });
  const counts = new Map<string, number>();
  for (const {hits} of candidates) if (hits.length === 1) counts.set(hits[0].id, (counts.get(hits[0].id) ?? 0) + 1);
  return candidates.map(({name, hits}) => ({name, book: hits.length === 1 && counts.get(hits[0].id) === 1 ? hits[0] : null}));
}

/** Looser guesses for files that did not match exactly. The user must confirm them. */
export function suggestPdfBooks<T extends Book>(name: string, books: T[], limit = 3): T[] {
  const words = new Set(normalize(name.replace(/\.pdf$/i, '')).split(' ').filter(w => w.length > 2));
  return books.map(book => {
    const title = normalize(book.title).split(' ').filter(w => w.length > 2);
    const hit = title.filter(w => words.has(w)).length;
    const author = normalize(book.author).split(' ').some(w => w.length > 2 && words.has(w));
    return { book, score: title.length ? hit / title.length + (hit && author ? 0.2 : 0) : 0 };
  }).filter(x => x.score >= 0.6).sort((a, b) => b.score - a.score).slice(0, limit).map(x => x.book);
}

export async function loadPhonePdfFolder() {
  if (state === undefined) state = (await getAppDataFromIDB(key)) ?? null;
  return state;
}

export async function applyPhonePdfLinks(folder: PhonePdfFolder | null, links: Link[], files: File[]) {
  if (folder) {
    const saved = { folder, links };
    await saveBrowserRecord(key, saved);
    state = saved;
    selectedFiles.clear();
  }
  for (const link of links) {
    const f = files.find(file => file.name === link.name);
    if (f) selectedFiles.set(link.bookId, f);
  }
}

export async function disconnectPhonePdfFolder() {
  await saveBrowserRecord(key, null);
  state = null;
  selectedFiles.clear();
}

export async function listPhonePdfBookIds(): Promise<Set<string>> {
  const saved = await loadPhonePdfFolder();
  return new Set([...(saved?.links.map(link => link.bookId) ?? []), ...selectedFiles.keys()]);
}

export async function getPhonePdfFile(bookId: string): Promise<File | null> {
  try {
    let f = selectedFiles.get(bookId);
    if (!f) {
      const saved = await loadPhonePdfFolder();
      const link = saved?.links.find(x => x.bookId === bookId);
      if (!saved || !link || (saved.folder.queryPermission && await saved.folder.queryPermission({mode:'read'}) !== 'granted')) return null;
      f = await (await saved.folder.getFileHandle(link.name)).getFile();
    }
    const head = await f.slice(0, 1024).text();
    return head.includes('%PDF-') ? f : null;
  } catch { return null; }
}

export async function openPhonePdf(bookId: string) {
  const f = await getPhonePdfFile(bookId);
  return f ? {objectUrl: URL.createObjectURL(f), fileName: f.name, fileType: 'pdf' as const} : null;
}
