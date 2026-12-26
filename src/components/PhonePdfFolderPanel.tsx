import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { UserBook } from '../types';
import {
  applyPhonePdfLinks, disconnectPhonePdfFolder, loadPhonePdfFolder, matchPhonePdfs, suggestPdfBooks, type PhonePdfFolder
} from '../lib/phonePdfFolder';

const panelButton = 'inline-flex min-h-11 min-w-0 items-center justify-center rounded-xl border px-2.5 py-2 text-center text-xs font-semibold leading-tight transition disabled:opacity-50';
const panelSecondary = panelButton + ' border-amber-800/25 bg-white/60 text-slate-800 hover:bg-amber-100 dark:border-white/20 dark:bg-black/20 dark:text-slate-100';
const panelPrimary = panelButton + ' border-transparent bg-[#742C3C] text-white hover:bg-[#4B1E2B]';

export function PhonePdfFolderPanel({ books, onClose }: {books: UserBook[]; onClose: () => void}) {
  const [saved, setSaved] = useState<string>();
  const [folder, setFolder] = useState<PhonePdfFolder | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<{name: string; bookId: string}[]>([]);
  const [hint, setHint] = useState('');
  const [page, setPage] = useState(0);
  const [onlyUnmatched, setOnlyUnmatched] = useState(false);
  const [busy, setBusy] = useState(false);
  const picker = (window as Window & {showDirectoryPicker?: (options: {mode: 'read'}) => Promise<PhonePdfFolder>}).showDirectoryPicker;
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => { void loadPhonePdfFolder().then(value => setSaved(value?.folder.name)); }, []);
  const preview = (names: string[]) => {
    setPage(0);
    setRows(matchPhonePdfs(names, books).map(row => ({name: row.name, bookId: row.book?.id ?? ''})));
  };
  const scan = async () => {
    if (!picker) { fileInput.current?.click(); return; }
    setBusy(true);
    setHint('');
    try {
      const chosen = await picker.call(window, {mode: 'read'});
      const names: string[] = [];
      for await (const entry of chosen.values()) {
        if (entry.kind === 'file' && /\.pdf$/i.test(entry.name)) names.push(entry.name);
      }
      setFolder(chosen); setFiles([]); preview(names);
      if (!names.length) setHint('Klasörün içinde PDF bulunamadı. Alt klasördeyse onu seç.');
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setHint('Klasör açılamadı. Bir alt klasör seç veya PDF’leri tek tek ya da toplu seç.');
    } finally { setBusy(false); }
  };
  const regrant = async () => {
    const current = await loadPhonePdfFolder();
    if (!current?.folder.requestPermission) { setHint('Erişim için klasörü yeniden seç.'); return; }
    try {
      const permission = await current.folder.requestPermission({mode:'read'});
      setHint(permission === 'granted' ? 'Klasör erişimi açık.' : 'Klasöre erişim verilmedi.');
    } catch { setHint('Erişim için klasörü yeniden seç.'); }
  };
  const count = rows.filter(x => x.bookId).length;
  const shown = rows.map((row, index) => ({row, index})).filter(x => !onlyUnmatched || !x.row.bookId);
  const lastPageIndex = Math.max(0, Math.ceil(shown.length / 12) - 1);
  const current = Math.min(page, lastPageIndex);
  return <div className="rounded-2xl border border-amber-500/35 bg-amber-500/5 p-4 space-y-3 text-sm" role="region" aria-label="Telefon PDF klasörü">
    <div className="flex items-center justify-between gap-3"><h2 className="font-bold">Telefon PDF klasörü</h2><button className={panelSecondary + " w-11 shrink-0"} onClick={onClose} type="button" aria-label="Telefon PDF panelini kapat"><X className="size-4" /></button></div>
    <p>Yalnızca seçtiğin klasör okunur. PDF’ler buluta yüklenmez ve özgün dosyalar değiştirilmez. Eşleşmeleri inceleyip onayla.</p>
    {saved && <p>Bağlı klasör: <strong>{saved}</strong>. Yeni PDF eklersen klasörü tekrar seç.</p>}
    <div className="grid grid-cols-2 items-stretch gap-2 sm:grid-cols-4" aria-label="PDF klasörü işlemleri">
      {picker && <button className={panelPrimary} onClick={scan} disabled={busy}>{saved ? 'Klasörü yeniden tara' : 'PDF klasörü bağla'}</button>}
      <button className={panelSecondary} onClick={() => fileInput.current?.click()} disabled={busy}>PDF’leri seç</button>
      {saved && <button className={panelSecondary} disabled={busy} onClick={regrant}>Klasör erişimini aç</button>}
      {saved && <button className={panelSecondary} disabled={busy} onClick={async () => { try { await disconnectPhonePdfFolder(); setSaved(undefined); setFolder(null); setRows([]); setHint('Klasör bağlantısı kaldırıldı. Dosyaların silinmedi.'); } catch { setHint('Klasör bağlantısı kaldırılamadı.'); } }}>Bağı kaldır</button>}
    </div>
    <input ref={fileInput} type="file" accept=".pdf,application/pdf" multiple className="hidden" aria-label="Telefondan PDF seç" onChange={e => {
      const picked = [...(e.currentTarget.files ?? [])].filter(f => /\.pdf$/i.test(f.name));
      e.currentTarget.value = '';
      if (!picked.length) return;
      const unique = picked.filter((f, i) => picked.findIndex(g => g.name === f.name) === i);
      setFolder(null); setFiles(unique); preview(unique.map(f => f.name));
      setHint(picked.length === unique.length ? 'Dosya seçimi bu oturum için geçerli. Kalıcı bağlantı için klasör bağla.' : 'Aynı adlı dosyalardan yalnızca ilki gösteriliyor. Farklı adlarla yeniden seçebilirsin.');
    }} />
    {!!rows.length && <><p>{rows.length} PDF bulundu, {count} tanesi bir kitaba bağlanmaya hazır.</p>
      <div className="max-h-72 overflow-y-auto space-y-2">{shown.slice(current * 12, (current + 1) * 12).map(({row, index}) => { const guesses = row.bookId ? [] : suggestPdfBooks(row.name, books).filter(book => !rows.some(r => r.bookId === book.id)); return <label key={row.name} className="block rounded-lg border p-2">
        <span className="block break-all">{row.name}</span>
        <select value={row.bookId} className="w-full rounded bg-white text-slate-900 dark:bg-slate-900 dark:text-white" onChange={e => setRows(old => old.map((r,i) => i === index ? {...r,bookId:e.target.value} : r))}>
          <option value="">Bağlama</option>{books.map(book => <option key={book.id} value={book.id} disabled={rows.some((r,i) => i !== index && r.bookId === book.id)}>{book.title} · {book.author}{book.volumeNumber ? ' · Cilt ' + book.volumeNumber : ''}</option>)}
        </select>
        {guesses.map(book => <button key={book.id} type="button" className={panelSecondary + " mt-1 mr-1"} onClick={e => { e.preventDefault(); setRows(old => old.map((r,i) => i === index ? {...r,bookId:book.id} : r)); }}>Öneri: {book.title}</button>)}
      </label>; })}</div>
      {shown.length > 12 && <div className="grid grid-cols-3 items-center gap-2 text-center">
        <button className={panelSecondary} disabled={!current} onClick={() => setPage(current - 1)}>Önceki</button><span>{current + 1} / {lastPageIndex + 1}</span>
        <button className={panelSecondary} disabled={current >= lastPageIndex} onClick={() => setPage(current + 1)}>Sonraki</button>
      </div>}
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={onlyUnmatched} onChange={e => { setOnlyUnmatched(e.target.checked); setPage(0); }} /> Yalnız bağlanmayanları göster ({rows.length - count})</label>
      <button className={panelPrimary + " w-full sm:w-auto"} disabled={!count || busy} onClick={async () => {
        setBusy(true);
        try {
          await applyPhonePdfLinks(folder, rows.filter(r => r.bookId), files);
          if (folder) setSaved(folder.name);
          setHint(folder ? count + ' kitap bu klasöre bağlandı.' : count + ' kitap bu oturumda telefonundan okunabilir.');
          setRows([]); setFiles([]); setFolder(null);
        } catch { setHint('Bağlantı kaydedilemedi. PDF’leri seçme seçeneğini deneyebilirsin.'); }
        finally { setBusy(false); }
      }}>Eşleşmeleri uygula</button></>}
    {!!hint && <p role="status">{hint}</p>}
  </div>;
}
