import React, { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { preparePortableBackup, type PortableBackupPart, type PreparedBackup } from '../lib/portableBackup';

export const PortableBackupPanel = () => {
  const { exportPortableBackupParts, importUserDataJSON, restorePortableBackup, cloudSyncStatus } = useApp();
  const sequence = useRef<AsyncGenerator<PortableBackupPart> | null>(null);
  const part = useRef(0);
  const stamp = useRef('');
  const [more, setMore] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<PreparedBackup>();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const disabled = busy || cloudSyncStatus === 'syncing';

  const inFlight = useRef(false);
  const run = async (fn: () => Promise<void>) => {
    if (inFlight.current || disabled) return;
    inFlight.current = true;
    setBusy(true); setError(''); setNote('');
    try { await fn(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Yedek işlemi tamamlanamadı.'); }
    finally { inFlight.current = false; setBusy(false); }
  };
  const saveArchive = (archive: File) => {
    const url=URL.createObjectURL(archive);
    const a=document.createElement('a');
    a.href=url; a.download=archive.name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  };
  const nextPart = (restart = false) => {
    void run(async () => {
      if (restart) {
        await sequence.current?.return(undefined);
        sequence.current = exportPortableBackupParts();
        part.current = 0;
        stamp.current = new Date().toISOString().replace(/[:.]/g,'-').slice(0,19);
      }
      const step = await sequence.current?.next().catch(error => { setMore(false); sequence.current = null; throw error; });
      if (!step || step.done) {
        setMore(false);
        sequence.current = null;
        setNote('Tüm parçalar hazırlandı. İndirilenler klasöründe aynı tarihli dosyaların hepsini sakla.');
        return;
      }
      const { blob, missingFiles, missingCovers, last } = step.value;
      const n = ++part.current;
      setMore(!last);
      if (last) { await sequence.current?.return(undefined); sequence.current = null; }
      saveArchive(new File([blob], `kutuphanem-${stamp.current}-parca-${String(n).padStart(2,'0')}.zip`, { type:'application/zip' }));
      setNote([
        last ? `İndirme başlatıldı. İndirilenler’de aynı tarihli ${n === 1 ? 'ZIP’i' : 'tüm ZIP parçalarını'} sakla.` : `Parça ${n} için indirme başlatıldı. İndikten sonra aynı düğmeyle sıradaki parçayı indir.`,
        missingFiles ? `${missingFiles} e-kitap dosyası cihazda bulunamadı.` : '',
        missingCovers ? `${missingCovers} kapak arşive eklenemedi.` : ''
      ].filter(Boolean).join(' '));
    });
  };
  const choose = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file=event.target.files?.[0]; event.target.value='';
    if(!file) return;
    setPreview(undefined);
    void run(async () => {
      if (/\.zip$/i.test(file.name)) { setPreview(await preparePortableBackup(file)); return; }
      const result = await importUserDataJSON(await file.text(), percent => setNote(`Yükleniyor: %${percent}`));
      if (!result.success) { setNote(''); throw new Error(result.message); }
      setNote(result.message);
    });
  };
  const button='inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50';
  return (
    <section aria-labelledby="portable-backup" className="space-y-3 rounded-2xl border border-[#B79A63]/40 bg-[#F8F5EF] p-4 dark:bg-[#141414]">
      <h3 id="portable-backup" className="text-sm font-bold">Cihaz yedeği</h3>
      <div className="grid gap-2 min-[420px]:grid-cols-2">
        <button type="button" disabled={disabled} className={button+' min-w-0 bg-[#742C3C] text-center text-white'} onClick={() => nextPart(!more)}>
          <Download aria-hidden="true" className="size-4 shrink-0" /> {more ? 'Sonraki parçayı indir' : 'Tam kütüphane yedeği indir'}
        </button>
        <button type="button" disabled={disabled} className={button+' min-w-0 text-center'} onClick={() => input.current?.click()}>
          <Upload aria-hidden="true" className="size-4 shrink-0" /> JSON yedeği seç ve geri yükle
        </button>
        <input ref={input} hidden type="file" accept=".json,.zip,application/json,application/zip" onChange={choose} aria-label="JSON veya ZIP yedeği" />
      </div>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">Tam yedek e-kitap ve kapakları ZIP olarak indirir. Büyük arşivler parçalara ayrılır. Geri yükleme JSON ve ZIP kabul eder.</p>
      {preview && <div className="space-y-2 rounded-xl border border-[#B79A63]/25 p-3">
        <p className="text-xs">{preview.catalog.books.length} kitap · {[...preview.media.values()].filter(x=>x.file).length} e-kitap · {[...preview.media.values()].filter(x=>x.cover).length} kapak</p>
        <p className="text-xs">Mevcut dosya ve kapaklar korunacak. Geri yükleme yalnızca bu cihazı etkiler.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button+' bg-[#742C3C] text-white'} disabled={disabled} onClick={()=>{
            void run(async()=>{const r=await restorePortableBackup(preview);setPreview(undefined);setNote(`${r.booksAdded} yeni kitap, ${r.filesAdded} e-kitap ve ${r.coversAdded} kapak eklendi. Önceden bulunan ${r.mediaKept} dosya veya kapak korundu.`);});
          }}>Kitaplığı birleştir</button>
          <button type="button" className={button} disabled={disabled} onClick={()=>setPreview(undefined)}>Vazgeç</button>
        </div>
      </div>}
      {busy && !note && <p role="status" className="text-xs">Yedek işleniyor…</p>}
      {note && <p role="status" className="text-xs">{note}</p>}
      {error && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{error}</p>}
    </section>
  );
};
