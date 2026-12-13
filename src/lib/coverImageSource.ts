export function resolveCoverImageSource(source?: string): string | undefined {
  if (!source?.trim()) return undefined;
  try {
    const url = new URL(source);
    if (url.protocol === 'https:' && url.hostname === 'covers.openlibrary.org') {
      url.searchParams.set('default', 'false');
      return url.href;
    }
  } catch { /* Relative and local cover URLs are returned as supplied. */ }
  return source;
}

export function isValidCoverDimensions(width: number, height: number): boolean {
  return Number.isFinite(width) && Number.isFinite(height) && width >= 20 && height >= 20;
}
