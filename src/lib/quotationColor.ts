import type { CSSProperties } from 'react';
import type { Quotation } from '../types';

type QuoteSource = Pick<Quotation, 'bookId' | 'bookTitle' | 'author'>;
const genericIds = new Set(['', 'general', 'poet-archive']);

const normalizeSource = (text: string) => text.normalize('NFKC')
  .toLocaleLowerCase('tr-TR').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** A purely visual tint: linked books retain their color across renames/filters. */
export function quotationColor(quote: QuoteSource): CSSProperties {
  const id = quote.bookId.trim();
  const key = genericIds.has(id) ? JSON.stringify([normalizeSource(quote.bookTitle), normalizeSource(quote.author)]) : id;
  let hash = 0x811c9dc5;
  for (const character of key) {
    hash = Math.imul(hash ^ character.codePointAt(0)!, 0x01000193);
  }
  // Avalanche the hash so similarly named/imported book IDs spread across the palette.
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x7feb352d);
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x846ca68b);
  hash ^= hash >>> 16;
  const color = hash >>> 0;
  return {
    '--dk-quote-hue': (color % 3600) / 10,
    '--dk-quote-sat': `${50 + ((color >>> 12) % 23)}%`
  } as CSSProperties;
}
