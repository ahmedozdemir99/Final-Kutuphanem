import type { UserBook } from '../types';
import { getBookFileFromIDB, getCoverFromIDB } from './indexedDb';

function localMediaIds(book: UserBook): string[] {
  return Array.isArray(book.localMediaIds) ? book.localMediaIds.filter(
    id => typeof id === 'string' && id.length > 0 && id !== book.id
  ) : [];
}

export function mergeMediaIds(target: UserBook, source: UserBook): string[] {
  return [...new Set([...localMediaIds(target), source.id, ...localMediaIds(source)])]
    .filter(id => typeof id === 'string' && id.length > 0 && id !== target.id);
}

export function portableFileUrl(value?: string): string | undefined {
  return typeof value === 'string' && value && !value.startsWith('blob:') ? value : undefined;
}

export function coverPriority(url?: string): number {
  if (typeof url !== 'string' || !url || url.startsWith('blob:') || url.includes('placeholder')) return 0;
  if (url.startsWith('data:image/')) return 3;
  if (url.includes('images.unsplash.com/')) return 1;
  return 2;
}

export async function readLocalBookFile(book: UserBook) {
  for (const id of [book.id, ...localMediaIds(book)]) {
    const entry = await getBookFileFromIDB(id);
    if (entry) return entry;
  }
  return null;
}

export async function restoreLocalBookMedia(book: UserBook): Promise<UserBook> {
  const [file, covers] = await Promise.all([
    readLocalBookFile(book),
    Promise.all([book.id, ...localMediaIds(book)].map(getCoverFromIDB))
  ]);
  // Dedicated storage is preferred over metadata when both have the same
  // quality: an image upload can commit just before the metadata snapshot.
  const [currentCover, ...olderCovers] = covers;
  let coverUrl = coverPriority(currentCover ?? undefined) > 1 ? currentCover! : '';
  if (!coverUrl) {
    for (const value of [book.coverUrl, ...olderCovers, currentCover]) {
      if (value && coverPriority(value) > coverPriority(coverUrl)) coverUrl = value;
    }
  }
  return {
    ...book,
    coverUrl,
    fileStorageUrl: file?.objectUrl ?? portableFileUrl(book.fileStorageUrl),
    fileName: file?.fileName ?? book.fileName,
    fileType: file?.fileType ?? book.fileType
  };
}
