import React, { useState } from 'react';
import { CheckCircle2, Cloud, CloudDownload, CloudUpload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { auth, db, ensureFirestoreNetwork } from '../lib/firebase';
import { firebaseArchiveStore, loadCloudPortableBackup } from '../lib/cloudPortableBackup';
import { preparePortableBackup } from '../lib/portableBackup';

export function CloudPortableBackupPanel() {
  const {
    backupMetadataToCloud,
    restoreFromCloud,
    restorePortableBackup,
    cloudSyncStatus,
    cloudSyncProgress,
    cloudSyncStage,
    lastCloudSyncAt
  } = useApp();

  const [activeAction, setActiveAction] = useState<'backup' | 'restore' | null>(null);
  const [legacyProgress, setLegacyProgress] = useState<{ pct: number; stage: string } | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const isSyncing = activeAction !== null || cloudSyncStatus === 'syncing';
  const currentUser = auth.currentUser;
  const isGoogleLinked = !!(currentUser && !currentUser.isAnonymous);

  const handleCloudBackup = async () => {
    if (isSyncing) return;
    setActiveAction('backup');
    setLegacyProgress(null);
    setError('');
    setNote('');
    try {
      const res = await backupMetadataToCloud();
      if (res.success) {
        setNote(res.message);
      } else {
        setError(res.message);
      }
    } catch (e: any) {
      setError(e?.message || 'Bulut yedeklemesi tamamlanamadı.');
    } finally {
      setActiveAction(null);
    }
  };

  const handleCloudRestore = async () => {
    if (isSyncing) return;
    setActiveAction('restore');
    setLegacyProgress(null);
    setError('');
    setNote('');
    try {
      const res = await restoreFromCloud();
      let extraMediaNote = '';

      // Compatibility fallback: if an older portableMedia cloud archive exists under the same owner account, restore its files/covers silently too
      const user = auth.currentUser;
      if (user && !user.isAnonymous && user.emailVerified) {
        try {
          await ensureFirestoreNetwork();
          const store = firebaseArchiveStore(db, user.uid);
          const idxRaw = (await store.readIndex()) as { active?: unknown } | undefined;
          if (idxRaw && idxRaw.active) {
            setLegacyProgress({ pct: 5, stage: 'Eski bulut medya arşivi indiriliyor…' });
            const { blob } = await loadCloudPortableBackup(store, (done, total) => {
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              setLegacyProgress({ pct, stage: `Eski bulut medya arşivi indiriliyor (${done}/${total})…` });
            });
            setLegacyProgress({ pct: 95, stage: 'Eski medya arşivi birleştiriliyor…' });
            const prepared = await preparePortableBackup(blob);
            const mergedMedia = await restorePortableBackup(prepared);
            if (mergedMedia.filesAdded > 0 || mergedMedia.coversAdded > 0 || mergedMedia.booksAdded > 0) {
              extraMediaNote = ` (${mergedMedia.filesAdded} e-kitap ve ${mergedMedia.coversAdded} kapak da birleştirildi.)`;
            }
          }
        } catch {
          // Optional compatibility check: never block catalog restore or fail if Spark limits/rules prevent reading legacy portableMedia
        } finally {
          setLegacyProgress(null);
        }
      }

      if (res.success) {
        setNote(`${res.message}${extraMediaNote}`);
      } else if (extraMediaNote) {
        setNote(`Buluttaki medya arşivi başarıyla geri yüklendi.${extraMediaNote}`);
      } else {
        setError(res.message);
      }
    } catch (e: any) {
      setError(e?.message || 'Buluttan geri yükleme tamamlanamadı.');
    } finally {
      setActiveAction(null);
      setLegacyProgress(null);
    }
  };

  const displayProgress = legacyProgress ? legacyProgress.pct : cloudSyncProgress;
  const displayStage = legacyProgress ? legacyProgress.stage : cloudSyncStage;

  const btnBase =
    'inline-flex min-h-11 w-full min-w-0 items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-center text-xs font-bold transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer';

  const formattedLastSync = lastCloudSyncAt
    ? new Date(lastCloudSyncAt).toLocaleString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : null;

  return (
    <section aria-labelledby="cloud-portable-backup" className="space-y-3 rounded-2xl border border-[#B79A63]/35 bg-[#F8F5EF] p-4 dark:bg-[#141414]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cloud className="size-4 text-[#742C3C] dark:text-[#B79A63]" aria-hidden="true" />
          <h3 id="cloud-portable-backup" className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Bulut Yedeği (Google Hesabı)
          </h3>
        </div>
        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
          %100 Ücretsiz Plan
        </span>
      </div>

      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
        Kitap listeniz, okuma sayfalarınız, notlar, alıntılar ve Kur&apos;an takibi tek hamlede ücretsiz bulutta saklanır. Büyük PDF/EPUB dosyaları için yukarıdaki Cihaz Yedeği (.ZIP) kullanılır.
      </p>

      {formattedLastSync && (
        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Son bulut eşitlemesi: <span className="font-bold text-slate-700 dark:text-slate-200">{formattedLastSync}</span>
          {!isGoogleLinked && ' · Devam etmek için Google ile bağlanın.'}
        </p>
      )}

      <div className="grid grid-cols-1 gap-2.5 min-[440px]:grid-cols-2">
        <button
          type="button"
          className={`${btnBase} bg-[#742C3C] text-white hover:bg-[#5b212e] shadow-sm`}
          disabled={isSyncing}
          onClick={handleCloudBackup}
        >
          <CloudUpload className="size-4 shrink-0 text-[#B79A63]" aria-hidden="true" />
          <span>{activeAction === 'backup' && displayProgress > 0 ? `Eşitleniyor… %${displayProgress}` : 'Buluta Yedekle'}</span>
        </button>

        <button
          type="button"
          className={`${btnBase} border border-black/15 bg-white text-slate-800 hover:bg-slate-50 dark:border-white/15 dark:bg-[#1E1E1E] dark:text-slate-100 dark:hover:bg-[#252525]`}
          disabled={isSyncing}
          onClick={handleCloudRestore}
        >
          <CloudDownload className="size-4 shrink-0 text-[#742C3C] dark:text-[#B79A63]" aria-hidden="true" />
          <span>
            {(activeAction === 'restore' || (activeAction === null && cloudSyncStatus === 'syncing')) && displayProgress > 0
              ? `Geri yükleniyor… %${displayProgress}`
              : 'Buluttan Geri Yükle'}
          </span>
        </button>
      </div>

      {isSyncing && (
        <div className="space-y-1.5 rounded-xl border border-[#B79A63]/25 bg-white p-3 dark:bg-[#1C1C1C]">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            <span>{displayStage || 'Bulut ile iletişim kuruluyor…'}</span>
            <span>%{displayProgress}</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <div
              className="h-full rounded-full bg-[#742C3C] transition-all duration-300 dark:bg-[#B79A63]"
              style={{ width: `${Math.max(8, displayProgress)}%` }}
            />
          </div>
        </div>
      )}

      {note && !isSyncing && (
        <p role="status" className="flex items-start gap-2 rounded-xl bg-emerald-500/10 p-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{note}</span>
        </p>
      )}
      {error && !isSyncing && (
        <p role="alert" className="rounded-xl bg-rose-500/10 p-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
    </section>
  );
}
