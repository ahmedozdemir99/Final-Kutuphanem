import type { UserBook } from '../types';
import { readPortableMedia } from './indexedDb';
import { getPhonePdfFile } from './phonePdfFolder';

export async function recoverCoverFromAttachedPdf(book: UserBook): Promise<string | null> {
  const ids = [book.id, ...(book.localMediaIds ?? [])];
  const media = await readPortableMedia(ids);
  const file = ids.map(id => media.get(id)?.file).find(file => file?.fileType === 'pdf');
  if (file) return renderPdfFirstPageAsCover(file.blob);
  for (const id of ids) {
    const phonePdf = await getPhonePdfFile(id);
    if (phonePdf) return renderPdfFirstPageAsCover(phonePdf);
  }
  return null;
}

export async function renderPdfFirstPageAsCover(blob: Blob): Promise<string | null> {
  if (blob.size < 5 || blob.size > 128 * 1024 * 1024) return null;
  const [pdf, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  ]);
  pdf.GlobalWorkerOptions.workerSrc ||= worker.default;
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-') return null;
  const task = pdf.getDocument({ data: bytes, enableXfa: false });
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let render: {cancel():void} | undefined;
  let canvas: HTMLCanvasElement | undefined;
  try {
    const result = async () => {
      const doc = await task.promise;
      const page = await doc.getPage(1);
      const natural = page.getViewport({ scale: 1 });
      if (!Number.isFinite(natural.width + natural.height) || natural.width < 1 || natural.height < 1) return null;
      const viewport = page.getViewport({ scale: Math.min(600 / natural.width, 900 / natural.height, 2) });
      const target = canvas = document.createElement('canvas');
      target.width = Math.max(1, Math.ceil(viewport.width));
      target.height = Math.max(1, Math.ceil(viewport.height));
      const context = target.getContext('2d', { alpha: false });
      if (!context) return null;
      const job = page.render({ canvas: target, canvasContext: context, viewport, background: '#fff' });
      render = job;
      await job.promise;
      const cover = target.toDataURL('image/jpeg', 0.84);
      return cover.startsWith('data:image/jpeg;') ? cover : null;
    };
    return await Promise.race([
      result(),
      new Promise<null>(resolve => { timeout = setTimeout(() => resolve(null), 12_000); })
    ]);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
    render?.cancel();
    await task.destroy().catch(() => {});
    if (canvas) canvas.width = canvas.height = 0;
  }
}
