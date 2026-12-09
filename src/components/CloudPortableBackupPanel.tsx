import { useRef, useState } from 'react';
import { CloudDownload, CloudUpload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { auth, db, ensureFirestoreNetwork } from '../lib/firebase';
import { CLOUD_ARCHIVE_MAX, CLOUD_ARCHIVE_MIB, firebaseArchiveStore, loadCloudPortableBackup, saveCloudPortableBackup } from '../lib/cloudPortableBackup';
import { preparePortableBackup, type PreparedBackup } from '../lib/portableBackup';

function ownerUid() {
  const user = auth.currentUser;
  if (!user || user.isAnonymous || !user.emailVerified) throw new Error('Önce kendi Google hesabınla giriş yap.');
  return user.uid;
}

function errorText(error: unknown) {
  const code = (error as { code?: unknown } | null)?.code;
  if (code === 'permission-denied') return 'Bulut yedeğine erişim reddedildi. Bu yayının Firebase erişim ayarları doğrulanmalı.';
  if (code === 'resource-exhausted') return 'Firebase kotası doldu. Daha sonra tekrar dene veya cihazına ZIP yedeği indir.';
  if (code === 'unavailable' || code === 'deadline-exceeded') return 'Buluta ulaşılamadı. Bağlantını kontrol edip tekrar dene.';
  return error instanceof Error ? error.message : 'Bulut yedekleme işlemi tamamlanamadı.';
}

export function CloudPortableBackupPanel() {
  const { exportPortableBackup, restorePortableBackup, cloudSyncStatus } = useApp();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ backup: PreparedBackup; uid: string; createdAt: number }>();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const button = 'inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-center text-xs font-semibold disabled:opacity-50';
  const disabled = busy || cloudSyncStatus === 'syncing';
  const run = (operation: () => Promise<void>) => {
    if (running.current || disabled) return;
    running.current = true;
    setBusy(true); setError(''); setNote('');
    void operation().catch(e => { setNote(''); setError(errorText(e)); }).finally(() => { running.current = false; setBusy(false); });
  };
  const upload = () => {
    if (!window.confirm('Bu cihazdaki kitaplığın eksiksiz bir yedeği Firebase’e kaydedilecek. Başarılı olunca önceki bulut yedeğinin yerini alacak. Devam edilsin mi?')) return;
    setPreview(undefined);
    run(async () => {
      const uid = ownerUid();
      setNote('Dosyalar hazırlanıyor…');
      const { blob, missingFiles, missingPersonalCovers } = await exportPortableBackup();
      if (missingFiles || missingPersonalCovers) {
        throw new Error('Bu cihazda '+missingFiles+' e-kitap dosyası ve '+missingPersonalCovers+' kişisel kapak bulunamadı. Eski bulut yedeği korunuyor. Dosyaların bulunduğu cihazdan tekrar dene.');
      }
      if (blob.size > CLOUD_ARCHIVE_MAX) {
        throw new Error(`Bulut yedeği en fazla ${CLOUD_ARCHIVE_MIB} MB olabilir. Daha büyük arşivler için cihaz ZIP yedeğini kullan.`);
      }
      const prepared = await preparePortableBackup(blob);
      const assets = [...prepared.media.values()];
      const media = { files: assets.filter(x => x.file).length, covers: assets.filter(x => x.cover).length };
      if (ownerUid() !== uid) throw new Error('Google hesabı değişti. İşlem başlatılmadı.');
      await ensureFirestoreNetwork();
      if (ownerUid() !== uid) throw new Error('Google hesabı değişti. İşlem başlatılmadı.');
      const result = await saveCloudPortableBackup(firebaseArchiveStore(db, uid), blob,
        (done, total) => setNote('Buluta yükleniyor… %'+Math.round(done/total*100)), media);
      setNote(result.cleanupPending
        ? 'Yeni bulut yedeği kaydedildi. Önceki yedeğin dosyaları bir sonraki yedeklemede temizlenecek.'
        : 'Kitaplık ve dosyalar buluta yedeklendi.');
    });
  };
  const getBackup = () => {
    setPreview(undefined);
    run(async () => {
      const uid = ownerUid();
      setNote('Bulut yedeği aranıyor…');
      await ensureFirestoreNetwork();
      const { blob, createdAt } = await loadCloudPortableBackup(firebaseArchiveStore(db, uid),
        (done, total) => setNote('Yedek indiriliyor… %'+Math.round(done/total*100)));
      const backup = await preparePortableBackup(blob);
      if (ownerUid() !== uid) throw new Error('Google hesabı değişti. Yedek uygulanmadı.');
      setPreview({ backup, uid, createdAt });
      setNote('');
    });
  };
  const applyBackup = () => {
    if (!preview) return;
    run(async () => {
      if (ownerUid() !== preview.uid) throw new Error('Google hesabı değişti. Yedek uygulanmadı.');
      const result = await restorePortableBackup(preview.backup);
      setPreview(undefined);
      setNote(result.booksAdded+' yeni kitap, '+result.filesAdded+' e-kitap ve '+result.coversAdded+' kapak eklendi. Önceden bulunan '+result.mediaKept+' dosya veya kapak korundu.');
    });
  };
  return (
    <section aria-labelledby="cloud-portable-backup" className="space-y-3 rounded-2xl border border-[#B79A63]/40 bg-[#F8F5EF] p-4 dark:bg-[#141414]">
      <h3 id="cloud-portable-backup" className="text-sm font-bold">Dosyalar dahil bulut yedeği</h3>
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        Google hesabına bağlı Firebase alanında bir tam yedek tutulur: kitaplar, PDF/EPUB dosyaları ve yüklenen kapaklar. {CLOUD_ARCHIVE_MIB} MB üstü arşivler için cihaz ZIP yedeğini kullan.
      </p>
      <div className="grid gap-2 min-[420px]:grid-cols-2">
        <button type="button" className={button+' bg-[#742C3C] text-white'} disabled={disabled} onClick={upload}><CloudUpload className="size-4 shrink-0" aria-hidden="true" /> Buluta yedekle</button>
        <button type="button" className={button} disabled={disabled} onClick={getBackup}><CloudDownload className="size-4 shrink-0" aria-hidden="true" /> Buluttan geri yükle</button>
      </div>
      {preview && <div className="space-y-2 rounded-xl border border-[#B79A63]/30 p-3">
        <p className="text-xs font-semibold">Yedek tarihi: {new Date(preview.createdAt).toLocaleString('tr-TR')}</p>
        <p className="text-xs">{preview.backup.catalog.books.length} kitap · {[...preview.backup.media.values()].filter(x=>x.file).length} e-kitap · {[...preview.backup.media.values()].filter(x=>x.cover).length} kapak</p>
        <p className="text-xs">Bu cihazdaki mevcut dosya ve kapaklar silinmez.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button+' bg-[#742C3C] text-white'} disabled={disabled} onClick={applyBackup}>Kitaplığı birleştir</button>
          <button type="button" className={button} disabled={disabled} onClick={()=>setPreview(undefined)}>Vazgeç</button>
        </div>
      </div>}
      {note && <p role="status" className="text-xs">{note}</p>}
      {error && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{error}</p>}
    </section>
  );
}
