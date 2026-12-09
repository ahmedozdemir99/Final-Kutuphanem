import React, { useRef, useState } from 'react';
import { Download, FolderArchive, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { preparePortableBackup, type PreparedBackup } from '../lib/portableBackup';

export const PortableBackupPanel = () => {
  const { exportPortableBackup, restorePortableBackup, cloudSyncStatus } = useApp();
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
    setNote('İndirilen ZIP’i İndirilenler klasöründe bulabilir ve Google Drive’a kendin yükleyebilirsin.');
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
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">Kitaplar, okuma kayıtları, alıntılar, sözlük ve bu cihazda bulunan PDF/EPUB ile yüklenmiş kapakları bir ZIP dosyasında saklar. ZIP’i başka cihaza taşıyabilir veya Google Drive’a kendin yükleyebilirsin. Otomatik bulut yüklemesi yoktur.</p>
      <p className="text-xs text-slate-500">ZIP en fazla 192 MB, e-kitap başına 96 MB, kapak başına 8 MB. ZIP kişisel notlar içerebilir; özel bir yerde sakla.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={disabled} className={button+' bg-[#742C3C] text-white'} onClick={() => {
          setArchive(undefined);
          void run(async()=>{const { blob, missingFiles, missingCovers }=await exportPortableBackup();setArchive(new File([blob],'kutuphanem-'+new Date().toISOString().slice(0,10)+'.zip',{type:'application/zip'}));setNote([
              'ZIP hazır.',
              missingFiles ? `${missingFiles} e-kitabın özgün dosyası bu tarayıcıda bulunamadı.` : '',
              missingCovers ? `${missingCovers} okunamayan eski kapak ZIP’e eklenmedi.` : '',
              !missingFiles && !missingCovers ? 'İndirebilir veya telefonun destekliyorsa paylaşabilirsin.' : ''
            ].filter(Boolean).join(' '));});
        }}><Download aria-hidden="true" className="size-4"/> ZIP hazırla</button>
        <button type="button" disabled={disabled} className={button} onClick={()=>input.current?.click()}><Upload aria-hidden="true" className="size-4"/> ZIP seç</button>
        <input ref={input} hidden type="file" accept=".zip,application/zip" onChange={choose} aria-label="Kütüphanem ZIP yedeği" />
      </div>
      {archive && <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={disabled} onClick={saveArchive}>ZIP’i indir</button>
        {share && <button type="button" className={button} disabled={disabled} onClick={() => {
          void navigator.share({ files:[archive], title:'Dijital Kütüphanem yedeği' }).catch(e=>{
            if(e?.name!=='AbortError') setNote('Paylaşım açılamadı. ZIP’i indirerek Google Drive’a kendin yükleyebilirsin.');
          });
        }}>ZIP’i paylaş</button>}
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
