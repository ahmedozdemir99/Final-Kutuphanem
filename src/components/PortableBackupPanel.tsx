import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, HardDrive, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PhonePdfFolderPanel } from './PhonePdfFolderPanel';
import { preparePortableBackup, type PreparedBackup } from '../lib/portableBackup';
import { backupReminderText, daysSinceBackup, markBackupDone } from '../lib/backupReminder';

export const PortableBackupPanel = () => {
  const { exportPortableBackupParts, importUserDataJSON, restorePortableBackup, cloudSyncStatus, userBooks } = useApp();
  const inputRef = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);

  const [busy, setBusy] = useState(false);
  const [zipProgress, setZipProgress] = useState<{ completed: number; total: number } | null>(null);
  const [previews, setPreviews] = useState<PreparedBackup[]>([]);
  const [note, setNote] = useState('');
  const [partial, setPartial] = useState(false);
  const [showPhonePdfs, setShowPhonePdfs] = useState(false);
  const [error, setError] = useState('');

  const disabled = busy || cloudSyncStatus === 'syncing';

  const run = async (fn: () => Promise<void>) => {
    if (inFlight.current || disabled) return;
    inFlight.current = true;
    setBusy(true);
    setZipProgress(null);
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
      setZipProgress(null);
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
    setPreviews([]);
    void run(async () => {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const generator = exportPortableBackupParts((completed, total) => {
        setZipProgress({ completed, total });
        const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
        setNote(`Yedek paketi hazırlanıyor… %${pct} (${completed}/${total} kitap)`);
      });
      let partNum = 0;
      let totalMissingFiles = 0;
      let totalMissingLinkedPdfs = 0;
      let totalMissingCovers = 0;
      let totalRemoteCoversSaved = 0, totalRemoteCoversSkipped = 0;
      const verified = { books: 0, files: 0, covers: 0 };
      let unverifiedParts = 0;

      try {
        while (true) {
          if (partNum > 0) {
            setNote(`Parça ${partNum + 1} hazırlanıyor…`);
          } else {
            setNote('Yedek paketi hazırlanıyor…');
          }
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

          // Read the archive back so the report states what is really inside it.
          try {
            const check = await preparePortableBackup(blob);
            verified.books += check.catalog.books.length;
            verified.files += [...check.media.values()].filter((x) => x.file).length;
            verified.covers += [...check.media.values()].filter((x) => x.cover).length;
          } catch { unverifiedParts++; }

          if (last) break;
          // Slight pause between sequential downloads so mobile Chrome accepts every part
          await new Promise((resolve) => setTimeout(resolve, 450));
        }
      } finally {
        await generator.return(undefined).catch(() => undefined);
      }

      const incomplete = !!(totalMissingFiles || totalMissingLinkedPdfs || totalMissingCovers || totalRemoteCoversSkipped);
      setPartial(incomplete || unverifiedParts > 0);
      if (!incomplete && !unverifiedParts) markBackupDone();
      const details = [
        incomplete ? 'ZIP indirildi, ancak yedekte eksikler var.' : partNum <= 1
          ? 'Tam kütüphane yedeğiniz (.ZIP) cihazınıza indirildi.'
          : `${partNum} parçalık tam kütüphane yedeğiniz (.ZIP) indirildi. Geri yüklerken bu parçaların tamamını birlikte seçebilirsiniz.`,
        unverifiedParts
          ? `${unverifiedParts} parça okunup doğrulanamadı; yedeği yeniden alın.`
          : `Doğrulandı: ${verified.books} kitap, ${verified.files} PDF/EPUB, ${verified.covers} kapak.`,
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
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (files.length === 0) return;
    setPreviews([]);

    void run(async () => {
      const preparedParts: PreparedBackup[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const header = new Uint8Array(await file.slice(0, 4).arrayBuffer());
        const isZipSignature = header[0] === 0x50 && header[1] === 0x4b && header[2] === 0x03 && header[3] === 0x04;
        if (/\.zip$/i.test(file.name) || /zip/i.test(file.type) || isZipSignature) {
          setNote(files.length > 1
            ? `ZIP yedeği doğrulanıyor… (${i + 1}/${files.length})`
            : 'ZIP yedeği doğrulanıyor…');
          const prepared = await preparePortableBackup(file);
          preparedParts.push(prepared);
          continue;
        }

        if (files.length > 1) {
          throw new Error('JSON yedeği tek dosya olarak seçilmelidir.');
        }

        const result = await importUserDataJSON(await file.text(), (percent) => {
          setNote(`JSON yedeği yükleniyor… %${percent}`);
        });
        if (!result.success) {
          setNote('');
          throw new Error(result.message);
        }
        setNote(result.message);
        return;
      }

      if (preparedParts.length > 0) {
        setPreviews(preparedParts);
        setNote('');
      }
    });
  };

  const previewSummary = previews.reduce(
    (acc, item) => ({
      books: acc.books + item.catalog.books.length,
      files: acc.files + [...item.media.values()].filter((x) => x.file).length,
      covers: acc.covers + [...item.media.values()].filter((x) => x.cover).length,
    }),
    { books: 0, files: 0, covers: 0 }
  );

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
        Kitaplar, okuma ilerlemesi, notlar, Kur&apos;an takibi, cihaza kayıtlı kapaklar ve erişilebilen PDF/EPUB dosyaları ZIP yedeğine eklenir. İnternetteki kapaklar mümkünse görsel olarak eklenir; indirilemeyenlerin bağlantısı saklanır. Kitap_pdf klasöründeki bağlı PDF’ler yalnızca bu cihaz yedeğine girer. Geri yükleme çok parçalı .ZIP ve .JSON dosyalarını destekler.
      </p>

      <p className="text-xs font-semibold">{backupReminderText(daysSinceBackup())}</p>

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
          multiple
          type="file"
          accept=".json,.zip,application/json,application/zip,application/x-zip-compressed"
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

      {previews.length > 0 && (
        <div className="space-y-2.5 rounded-xl border border-[#B79A63]/35 bg-white p-3.5 dark:bg-[#1C1C1C]">
          <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
            {previews.length > 1 ? `${previews.length} Parçalı Yedek İçeriği Doğrulandı` : 'Yedek İçeriği Doğrulandı'}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {previewSummary.books} kitap · {previewSummary.files} e-kitap (PDF/EPUB) · {previewSummary.covers} kapak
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
                  const totals = { booksAdded: 0, filesAdded: 0, coversAdded: 0, mediaKept: 0 };
                  for (let i = 0; i < previews.length; i++) {
                    if (previews.length > 1) {
                      setNote(`Parça ${i + 1}/${previews.length} geri yükleniyor…`);
                    }
                    const res = await restorePortableBackup(previews[i]);
                    totals.booksAdded += res.booksAdded;
                    totals.filesAdded += res.filesAdded;
                    totals.coversAdded += res.coversAdded;
                    totals.mediaKept += res.mediaKept;
                  }
                  setPreviews([]);
                  setNote(
                    `${totals.booksAdded} yeni kitap, ${totals.filesAdded} e-kitap ve ${totals.coversAdded} kapak eklendi.${totals.mediaKept > 0 ? ` Mevcut ${totals.mediaKept} dosya korundu.` : ''}`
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
              onClick={() => setPreviews([])}
            >
              Vazgeç
            </button>
          </div>
        </div>
      )}

      {busy && zipProgress && zipProgress.total > 0 && (
        <div className="space-y-1.5 rounded-xl border border-[#B79A63]/25 bg-white p-3 dark:bg-[#1C1C1C]">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            <span>{note || 'Yedek hazırlanıyor…'}</span>
            <span>%{Math.round((zipProgress.completed / zipProgress.total) * 100)}</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <div
              className="h-full rounded-full bg-[#742C3C] transition-all duration-300 dark:bg-[#B79A63]"
              style={{ width: `${Math.max(4, Math.round((zipProgress.completed / zipProgress.total) * 100))}%` }}
            />
          </div>
        </div>
      )}

      {busy && !note && !zipProgress && <p role="status" className="text-xs font-medium text-slate-600 dark:text-slate-300">Yedek hazırlanıyor…</p>}
      {note && !(busy && zipProgress) && (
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
