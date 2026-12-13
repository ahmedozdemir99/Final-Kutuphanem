import { useState } from 'react';
import { getPhonePdfFile } from '../lib/phonePdfFolder';
import { renderPdfFirstPageAsCover } from '../lib/pdfCoverRecovery';

export function PhonePdfCoverPreview({ bookId, onApply }: { bookId: string; onApply: (cover: string) => Promise<boolean> }) {
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  async function openPreview() {
    setPreview('');
    setBusy(true);
    setStatus('');
    try {
      const file = await getPhonePdfFile(bookId);
      if (!file) {
        setStatus('PDF açılamadı. Telefon PDF’leri bölümünden klasör erişimini yeniden açıp dosyanın hâlâ orada olduğunu kontrol et.');
        return;
      }
      const cover = await renderPdfFirstPageAsCover(file);
      if (cover) setPreview(cover);
      else setStatus('PDF’nin ilk sayfası görüntülenemedi. Dosya korumalı, bozuk veya çok büyük olabilir.');
    } catch {
      setStatus('PDF’nin ilk sayfası görüntülenemedi.');
    } finally { setBusy(false); }
  }

  return <section className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2" aria-label="Telefondaki PDF’den kapak">
    <h4 className="font-bold">Telefondaki PDF’den kapak</h4>
    <p>PDF telefonda kalır. İlk sayfayı kontrol et; gerçekten kapaksa kaydet.</p>
    {!preview && <button type="button" disabled={busy} onClick={() => void openPreview()} className="min-h-11 px-3 rounded-xl bg-[#742C3C] text-white disabled:opacity-50">
      {busy ? 'İlk sayfa hazırlanıyor…' : 'İlk sayfayı önizle'}
    </button>}
    {preview && <>
      <img className="mx-auto max-h-56 max-w-full rounded border object-contain" src={preview} alt="PDF ilk sayfa önizlemesi" />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={busy} onClick={() => { setPreview(''); setStatus(''); }} className="min-h-11 rounded-xl border px-2">Vazgeç</button>
        <button type="button" disabled={busy} className="min-h-11 rounded-xl bg-[#742C3C] px-2 text-white" onClick={async () => {
          setBusy(true);
          try {
            if (!await onApply(preview)) setStatus('Kaydedilemedi. Kitapta baskı kapağı varsa mevcut kapak korunur.');
          } catch { setStatus('Kapak kaydedilemedi.'); }
          finally { setBusy(false); }
        }}>Kapak olarak kaydet</button>
      </div>
    </>}
    {status && <p role="status">{status}</p>}
  </section>;
}
