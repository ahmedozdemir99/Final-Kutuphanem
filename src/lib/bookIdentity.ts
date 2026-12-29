// One rule for "is this the same book?", used by adding, restoring, merging and the cards.
// Tolerates accents and author spelling ("İmâm-ı Gazâlî" / "İmam Gazali") by comparing the surname.
export interface BookLike {
  title: string;
  author?: string;
  isMultiVolume?: boolean;
  volumeNumber?: number;
}

const plain = (value?: string) => (value || '')
  .toLocaleLowerCase('tr')
  .normalize('NFD')
  .replace(/\p{M}+/gu, '')
  .replace(/ı/g, 'i')
  .replace(/[^\p{L}\p{N}\s]+/gu, '')
  .replace(/\s+/g, ' ')
  .trim();

export function bookIdentityKey(book: BookLike): string {
  const surname = plain(book.author).split(' ').pop() || '';
  const volume = book.isMultiVolume ? `_cilt${book.volumeNumber || 1}` : '';
  return `${plain(book.title)}___${surname}${volume}`;
}

export function findSameBook<T extends BookLike>(books: readonly T[], book: BookLike): T | undefined {
  const key = bookIdentityKey(book);
  return books.find(item => bookIdentityKey(item) === key);
}

/** A book that was never opened belongs on "Okuyacağım", not "Okuyorum". */
export function shelfStatus<S extends string>(book: { status: S; currentPage?: number }): S | 'want_to_read' {
  return book.status === 'reading' && !book.currentPage ? 'want_to_read' : book.status;
}
