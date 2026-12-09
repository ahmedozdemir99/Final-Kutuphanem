import React, { useRef, useState } from 'react';
import { Download, FolderArchive, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { preparePortableBackup, type PortableBackupPart, type PreparedBackup } from '../lib/portableBackup';

export const PortableBackupPanel = () => {
  const { exportPortableBackupParts, restorePortableBackup, cloudSyncStatus } = useApp();
  const sequence = useRef<AsyncGenerator<PortableBackupPart> | null>(null);
  const part = useRef(0);
  const stamp = useRef('');
  const [saved, setSaved] = useState(false);
  const [more, setMore] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<PreparedBackup>();
  const [archive, setArchive] = useState<File>();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const disabled = busy || cloudSyncStatus === 'syncing';

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(''); setNote('');
    try { await fn(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Yedek işlemi tamamlanamadı.'); }
    finally { setBusy(false); }
  };
  const saveArchive = () => {
    if (!archive) return;
    const url=URL.createObjectURL(archive);
    const a=document.createElement('a');
    a.href=url; a.download=archive.name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    setSaved(true);
  };
  const nextPart = (restart = false) => {
    setArchive(undefined);
    setSaved(false);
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
      setArchive(new File([blob], `kutuphanem-${stamp.current}-parca-${String(n).padStart(2,'0')}.zip`, { type:'application/zip' }));
      setNote([
        last ? `Son parça (${n}) hazır. Aynı tarihli tüm ZIP’leri sakla.` : `Parça ${n} hazır.`,
        missingFiles ? `${missingFiles} e-kitap dosyası cihazda bulunamadı.` : '',
        missingCovers ? `${missingCovers} kapak arşive eklenemedi.` : ''
      ].filter(Boolean).join(' '));
    });
  };
  const choose = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file=event.target.files?.[0]; event.target.value='';
    if(!file) return;
    setPreview(undefined);
    void run(async () => { setPreview(await preparePortableBackup(file)); });
  };
  const share = archive && typeof navigator.share === 'function' && navigator.canShare?.({ files:[archive] });
  const button='inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-50';
  return (
    <section aria-labelledby="portable-backup" className="space-y-3 rounded-2xl border border-[#B79A63]/40 bg-[#F8F5EF] p-4 dark:bg-[#141414]">
      <h3 id="portable-backup" className="flex items-center gap-2 text-sm font-bold"><FolderArchive className="size-4" aria-hidden="true" /> Dosyalar dahil cihaz yedeği</h3>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">Büyük kitaplıklar parça parça hazırlanır. Her ZIP’i indir, ardından sonraki parçaya geç. Geri yüklerken ZIP’leri aynı sırayla tek tek seç.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={disabled || more} className={button+' bg-[#742C3C] text-white'} onClick={() => nextPart(true)}><Download aria-hidden="true" className="size-4"/> ZIP yedeğini başlat</button>
        <button type="button" disabled={disabled} className={button} onClick={()=>input.current?.click()}><Upload aria-hidden="true" className="size-4"/> ZIP seç</button>
        <input ref={input} hidden type="file" accept=".zip,application/zip" onChange={choose} aria-label="Kütüphanem ZIP yedeği" />
      </div>
      {archive && <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={disabled} onClick={saveArchive}>ZIP’i indir</button>
        {share && <button type="button" className={button} disabled={disabled} onClick={() => {
          void navigator.share({ files:[archive], title:'Dijital Kütüphanem yedeği' }).then(() => setSaved(true)).catch(e=>{
            if(e?.name!=='AbortError') setNote('Paylaşım açılamadı. ZIP’i indirerek Google Drive’a kendin yükleyebilirsin.');
          });
        }}>ZIP’i paylaş</button>}
      </div>}
      {more && <div className="flex flex-wrap gap-2">
        {saved && <button type="button" className={button} disabled={disabled} onClick={() => nextPart()}>Sonraki parçayı hazırla</button>}
        <button type="button" className={button} disabled={disabled} onClick={() => {
          void sequence.current?.return(undefined); sequence.current = null;
          setMore(false); setArchive(undefined); setSaved(false); setNote('Yedekleme durdu. İndirilen parçalar cihazda kalır.');
        }}>Durdur</button>
      </div>}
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
      {busy && <p role="status" className="text-xs">Yedek işleniyor…</p>}
      {note && <p role="status" className="text-xs">{note}</p>}
      {error && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{error}</p>}
    </section>
  );
};
