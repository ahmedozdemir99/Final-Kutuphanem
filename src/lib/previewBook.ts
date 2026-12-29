import type { UserBook } from '../types';

const prefix = 'preview:';

/** A book shown in the detail window without being added to the library. */
export function previewBook(details: Pick<UserBook, 'title' | 'author' | 'category' | 'totalPages' | 'coverUrl' | 'description'> & Partial<UserBook>): UserBook {
  const now = new Date().toISOString();
  return { publisher: 'Klasik Yayınları', ...details, id: `${prefix}${details.title}`, currentPage: 0, status: 'want_to_read', createdAt: now, updatedAt: now };
}

export const isPreviewBook = (book: { id: string }) => book.id.startsWith(prefix);
