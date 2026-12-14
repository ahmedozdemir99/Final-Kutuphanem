/** Fold Turkish letters and accents for catalog search without changing displayed titles. */
export function normalizeLibrarySearch(value?: string | null): string {
  return (value ?? '').toLocaleLowerCase('tr').normalize('NFD')
    .replace(/\p{M}+/gu, '').replace(/ı/g, 'i').trim();
}
