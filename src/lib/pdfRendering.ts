const MAX_EDGE = 4096;
const MAX_PIXELS = 6_000_000;

export function pdfBitmapScale(width: number, height: number, zoom: number, dpr: number): number {
  if (![width, height, zoom].every(number => Number.isFinite(number) && number > 0)) {
    throw new Error('Invalid PDF dimensions');
  }
  const requested = zoom * Math.max(1, Math.min(dpr || 1, 2.5));
  return Math.min(requested, MAX_EDGE / Math.max(width, height), Math.sqrt(MAX_PIXELS / width / height));
}

export type PdfCrop = { left: number; top: number; right: number; bottom: number };

/** Measure blank edges on a thumbnail. Returns normalized insets; never edits the PDF. */
export function measurePdfMargins(canvas: HTMLCanvasElement): PdfCrop | null {
  const thumb = document.createElement('canvas');
  const scale = Math.min(1, 960 / Math.max(canvas.width, canvas.height));
  const width = thumb.width = Math.max(1, Math.round(canvas.width * scale));
  const height = thumb.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = thumb.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(canvas, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (Math.min(data[i],data[i + 1],data[i + 2]) >= 238) continue;
      x0 = Math.min(x0,x); y0 = Math.min(y0,y);
      x1 = Math.max(x1,x); y1 = Math.max(y1,y);
    }
  }
  // Do not crop blank pages, tiny isolated marks, or aggressively strip margins.
  if (x1 - x0 < width * .12 || y1 - y0 < height * .12) return null;
  const safe = (gap: number, size: number) => Math.max(0, Math.min(.18, gap / size - .025));
  return { left: safe(x0,width), right: safe(width - 1 - x1,width),
    top: safe(y0,height), bottom: safe(height - 1 - y1,height) };
}

export const foldPdfSearchText = (value: string) => value.toLocaleLowerCase('tr')
  .normalize('NFKD').replace(/\p{M}/gu, '').replace(/ı/g, 'i');

/** Treat an all-white result as undecided, not as a successfully displayed page. */
export function pdfPageHasVisibleInk(canvas: HTMLCanvasElement): boolean {
  const thumb = document.createElement('canvas');
  const scale = Math.min(1, 900 / Math.max(canvas.width, canvas.height));
  const width = thumb.width = Math.max(1, Math.round(canvas.width * scale));
  const height = thumb.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = thumb.getContext('2d', { willReadFrequently: true });
  // If the raster cannot be sampled, don't replace a potentially valid page.
  if (!ctx) return true;
  try {
    ctx.drawImage(canvas, 0, 0, width, height);
    const data = ctx.getImageData(0, 0, width, height).data;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 10 && Math.min(data[i], data[i + 1], data[i + 2]) < 242) return true;
    }
    return false;
  } catch { return true; }
  finally { thumb.width = thumb.height = 0; }
}
