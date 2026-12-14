import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, HardDrive, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PhonePdfFolderPanel } from './PhonePdfFolderPanel';
import { preparePortableBackup, type PreparedBackup } from '../lib/portableBackup';

export const PortableBackupPanel = () => {
  const { exportPortableBackupParts, importUserDataJSON, restorePortableBackup, cloudSyncStatus, userBooks } = useApp();
  const inputRef = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);

  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<PreparedBackup>();
  const [note, setNote] = useState('');
  const [partial, setPartial] = useState(false);
  const [showPhonePdfs, setShowPhonePdfs] = useState(false);
  const [error, setError] = useState('');

  const disabled = busy || cloudSyncStatus === 'syncing';

  const run = async (fn: () => Promise<void>) => {
    if (inFlight.current || disabled) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    setNote('');
    setPartial(false);
    try {
      await fn();
    } catch (e) {
      setNote('');
      setError(e instanceof Error ? e.message : 'Yedek işlemi tamamlanamadı.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const triggerDownload = (archive: File) => {
    const url = URL.createObjectURL(archive);
    const link = document.createElement('a');
    link.href = url;
    link.download = archive.name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const handleDownloadFullBackup = () => {
    setPreview(undefined);
    void run(async () => {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const generator = exportPortableBackupParts();
      let partNum = 0;
      let totalMissingFiles = 0;
      let totalMissingLinkedPdfs = 0;
      let totalMissingCovers = 0;
      let totalRemoteCoversSaved = 0, totalRemoteCoversSkipped = 0;

      try {
        while (true) {
          setNote(partNum === 0 ? 'Yedek paketi hazırlanıyor…' : `Parça ${partNum + 1} hazırlanıyor…`);
          const step = await generator.next();
          if (step.done) break;

          const { blob, missingFiles, missingLinkedPdfs, missingCovers, remoteCoversSaved, remoteCoversSkipped, last } = step.value;
          partNum++;
          totalMissingFiles += missingFiles;
          totalMissingLinkedPdfs += missingLinkedPdfs;
          totalMissingCovers += missingCovers;
          totalRemoteCoversSaved += remoteCoversSaved;
          totalRemoteCoversSkipped += remoteCoversSkipped;

          const fileName = last && partNum === 1
            ? `dijital-kutuphanem-${stamp}.zip`
            : `dijital-kutuphanem-${stamp}-parca-${String(partNum).padStart(2, '0')}.zip`;

          triggerDownload(new File([blob], fileName, { type: 'application/zip' }));

          if (last) break;
          // Slight pause between sequential downloads so mobile Chrome accepts every part
          await new Promise((resolve) => setTimeout(resolve, 450));
        }
      } finally {
        await generator.return(undefined).catch(() => undefined);
      }

      const incomplete = !!(totalMissingFiles || totalMissingLinkedPdfs || totalMissingCovers || totalRemoteCoversSkipped);
      setPartial(incomplete);
      const details = [
        incomplete ? 'ZIP indirildi, ancak yedekte eksikler var.' : partNum <= 1
          ? 'Tam kütüphane yedeğiniz (.ZIP) cihazınıza indirildi.'
          : `${partNum} parçalık tam kütüphane yedeğiniz (.ZIP) indirildi. Geri yüklerken bu parçaların tamamını sırayla seçebilirsiniz.`,
        incomplete && partNum > 1 ? `İndirilen ${partNum} parçayı birlikte saklayın.` : '',
        totalMissingFiles ? `${totalMissingFiles} kitabın e-kitap dosyası henüz bu cihaza eklenmemiş.` : '',
        totalMissingLinkedPdfs ? `${totalMissingLinkedPdfs} bağlı PDF okunamadı ve bu yedeğe alınmadı. Klasör erişimini yeniden verip yedeği tekrar alabilirsiniz.` : '',
        totalMissingCovers ? `${totalMissingCovers} özel kapak dosyası okunamadı.` : '',
        totalRemoteCoversSaved ? `${totalRemoteCoversSaved} internet kapağı görsel olarak eklendi.` : '',
        totalRemoteCoversSkipped ? `${totalRemoteCoversSkipped} internet kapağı indirilemedi; bağlantıları saklandı.` : ''
      ].filter(Boolean).join(' ');

      setNote(details);
    });
  };

  const handleChooseFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPreview(undefined);

    void run(async () => {
      const header = new Uint8Array(await file.slice(0, 4).arrayBuffer());
      const isZipSignature = header[0] === 0x50 && header[1] === 0x4b && header[2] === 0x03 && header[3] === 0x04;
      if (/\.zip$/i.test(file.name) || /zip/i.test(file.type) || isZipSignature) {
        setNote('ZIP yedeği doğrulanıyor…');
        const prepared = await preparePortableBackup(file);
        setPreview(prepared);
        setNote('');
        return;
      }

      const result = await importUserDataJSON(await file.text(), (percent) => {
        setNote(`JSON yedeği yükleniyor… %${percent}`);
      });
      if (!result.success) {
        setNote('');
        throw new Error(result.message);
      }
      setNote(result.message);
    });
  };

  const btnBase =
    'inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-center text-xs font-bold transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer';

  return (
    <section aria-labelledby="portable-backup" className="space-y-3 rounded-2xl border border-[#B79A63]/35 bg-[#F8F5EF] p-4 dark:bg-[#141414]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <HardDrive className="size-4 text-[#742C3C] dark:text-[#B79A63]" aria-hidden="true" />
          <h3 id="portable-backup" className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Cihaz Yedeği (.ZIP / .JSON)
          </h3>
        </div>
        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
          Ücretsiz · Sınırsız
        </span>
      </div>

      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        Kitaplar, okuma ilerlemesi, notlar, cihaza kayıtlı kapaklar ve erişilebilen PDF/EPUB dosyaları ZIP yedeğine eklenir. İnternetteki kapaklar mümkünse görsel olarak eklenir; indirilemeyenlerin bağlantısı saklanır. Kitap_pdf klasöründeki bağlı PDF’ler yalnızca bu cihaz yedeğine girer. Geri yükleme .ZIP ve .JSON dosyalarını destekler.
      </p>

      <div className="grid grid-cols-1 gap-2.5 min-[440px]:grid-cols-2">
        <button
          type="button"
          disabled={disabled}
          className={`${btnBase} bg-[#742C3C] text-white hover:bg-[#5b212e] shadow-sm`}
          onClick={handleDownloadFullBackup}
        >
          <Download aria-hidden="true" className="size-4 shrink-0 text-[#B79A63]" />
          <span>Tam Yedek İndir (.ZIP)</span>
        </button>

        <button
          type="button"
          disabled={disabled}
          className={`${btnBase} border border-black/15 bg-white text-slate-800 hover:bg-slate-50 dark:border-white/15 dark:bg-[#1E1E1E] dark:text-slate-100 dark:hover:bg-[#252525]`}
          onClick={() => inputRef.current?.click()}
        >
          <Upload aria-hidden="true" className="size-4 shrink-0 text-[#742C3C] dark:text-[#B79A63]" />
          <span>Yedek Yükle (.ZIP / .JSON)</span>
        </button>

        <input
          ref={inputRef}
          hidden
          type="file"
          accept=".json,.zip,application/json,application/zip"
          onChange={handleChooseFile}
          aria-label="ZIP veya JSON yedeği seç"
        />
      </div>

      <button type="button" disabled={disabled} aria-expanded={showPhonePdfs}
        className={`${btnBase} border border-black/15 bg-white text-slate-800 dark:border-white/15 dark:bg-[#1E1E1E] dark:text-slate-100`}
        onClick={() => setShowPhonePdfs(value => !value)}>
        Telefon PDF’lerini yedeğe hazırla
      </button>
      {showPhonePdfs && <PhonePdfFolderPanel books={userBooks} onClose={() => setShowPhonePdfs(false)} />}

      {preview && (
        <div className="space-y-2.5 rounded-xl border border-[#B79A63]/35 bg-white p-3.5 dark:bg-[#1C1C1C]">
          <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
            Yedek İçeriği Doğrulandı
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {preview.catalog.books.length} kitap · {[...preview.media.values()].filter((x) => x.file).length} e-kitap (PDF/EPUB) · {[...preview.media.values()].filter((x) => x.cover).length} kapak
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Mevcut kitaplarınız, notlarınız ve PDF/kapak dosyalarınız silinmeden birleştirilir.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={`${btnBase} bg-[#742C3C] text-white hover:bg-[#5b212e]`}
              disabled={disabled}
              onClick={() => {
                void run(async () => {
                  const res = await restorePortableBackup(preview);
                  setPreview(undefined);
                  setNote(
                    `${res.booksAdded} yeni kitap, ${res.filesAdded} e-kitap ve ${res.coversAdded} kapak eklendi.${res.mediaKept > 0 ? ` Mevcut ${res.mediaKept} dosya korundu.` : ''}`
                  );
                });
              }}
            >
              Yedeği Uygula
            </button>
            <button
              type="button"
              className={`${btnBase} border border-black/15 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-white/10 dark:bg-white/5 dark:text-slate-200`}
              disabled={disabled}
              onClick={() => setPreview(undefined)}
            >
              Vazgeç
            </button>
          </div>
        </div>
      )}

      {busy && !note && <p role="status" className="text-xs font-medium text-slate-600 dark:text-slate-300">Yedek hazırlanıyor…</p>}
      {note && (
        <p role="status" className={`flex items-start gap-2 rounded-xl p-2.5 text-xs font-medium ${partial ? 'bg-amber-500/15 text-amber-900 dark:text-amber-200' : 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'}`}>
          {partial ? <AlertCircle className="mt-0.5 size-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" />}
          <span>{note}</span>
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-rose-500/10 p-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
    </section>
  );
};
