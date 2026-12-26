import { normalizeLibrarySearch } from '../lib/librarySearch';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { 
  X, Image as ImageIcon, Sparkles, RefreshCw, CheckCircle2, 
  AlertCircle, Upload, Search, Link as LinkIcon, ShieldCheck, Download, Layers
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { findSmartCoverForBook, isBookMissingCover, searchCoverCandidates } from '../lib/coverFetcher';
import { CoverCropper } from './CoverCropper';
import { recoverCoverFromAttachedPdf } from '../lib/pdfCoverRecovery';
import { restoreLocalBookMedia } from '../lib/bookMedia';
import { UserBook } from '../types';
import { listPhonePdfBookIds } from '../lib/phonePdfFolder';
import { isTemporaryBookCover } from '../lib/temporaryBookCovers';
import { PhonePdfCoverPreview } from './PhonePdfCoverPreview';
import { resolveCoverImageSource } from '../lib/coverImageSource';
import { notifyAppToast } from '../lib/appToast';

async function verifyOnlineImage(url: string) {
  const resolved = resolveCoverImageSource(url) || url;
  if (!resolved.startsWith('https://')) return false;
  const image = new Image();
  image.referrerPolicy = 'no-referrer';
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    image.src = resolved;
    return await Promise.race([image.decode().then(() => image.naturalWidth >= 100 && image.naturalHeight >= 125),
      new Promise<false>(resolve => { timer = setTimeout(() => resolve(false), 7000); })]);
  } catch { return false; }
  finally { clearTimeout(timer); }
}

interface CoverManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  waitingCoverIds?: ReadonlySet<string>;
}

export const CoverManagerModal: React.FC<CoverManagerModalProps> = ({ isOpen, onClose, waitingCoverIds }) => {
  const { userBooks, updateBookCover, attachBookFile } = useApp();
  
  const [activeFilter, setActiveFilter] = useState<'all' | 'missing' | 'embedded' | 'external' | 'temporary' | 'phone'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [pdfAttachSuccess, setPdfAttachSuccess] = useState<string | null>(null);
  
  // Auto-completion state
  const [isAutoRunning, setIsAutoRunning] = useState(false);
  const [runMode, setRunMode] = useState<'local'|'online'>('local');
  const [progressPercent, setProgressPercent] = useState(0);
  const onlineChecked = useRef(new Set<string>());
  const [autoReport, setAutoReport] = useState<{ found: number; missing: number; scanned: number } | null>(null);

  // Single book edit state
  const [editingBook, setEditingBook] = useState<UserBook | null>(null);
  const [customCoverUrl, setCustomCoverUrl] = useState('');
  const [isSearchingApi, setIsSearchingApi] = useState(false);
  const [apiResults, setApiResults] = useState<any[]>([]);

  const [phoneBooks, setPhoneBooks] = useState<Set<string>>(new Set());
  const [brokenThumbs, setBrokenThumbs] = useState<Set<string>>(new Set());
  const [scanTick, setScanTick] = useState(0);
  const [cropFile, setCropFile] = useState<{ file: File; bookId: string } | null>(null);
  const temporaryIds = useMemo(() => isOpen
    ? new Set(userBooks.filter(b => isTemporaryBookCover(b.coverUrl)).map(b => b.id))
    : new Set<string>(), [userBooks, isOpen]);
  useEffect(() => {
    if (!isOpen) return;
    let disposed = false;
    setBrokenThumbs(new Set());
    listPhonePdfBookIds().then(ids => { if (!disposed) setPhoneBooks(ids); });
    return () => { disposed = true; };
  }, [isOpen]);
  if (!isOpen) return null;

  // Stats calculation using isBookMissingCover + broken/temporary detection
  const totalBooks = userBooks.length;
  const isBrokenWaiting = (book: UserBook) => !!waitingCoverIds?.has(book.id) || brokenThumbs.has(book.id);
  const isWaiting = (book: UserBook) =>
    isBrokenWaiting(book) || isBookMissingCover(book) || temporaryIds.has(book.id);
  const isEmbeddedCover = (book: UserBook) => !!book.coverUrl?.startsWith('data:') || book.coverSource === 'embedded';
  const realCoverBooks = userBooks.filter(b => !isWaiting(b));
  const withCoverCount = realCoverBooks.length;
  const waitingCount = totalBooks - withCoverCount;
  const embeddedCount = realCoverBooks.filter(isEmbeddedCover).length;
  const externalCount = withCoverCount - embeddedCount;
  const normalizedQuery = normalizeLibrarySearch(searchTerm);
  const onlineRemainingCount = (() => {
    void scanTick;
    return userBooks.filter(b => isWaiting(b) && !onlineChecked.current.has(b.id)).length;
  })();

  // Filter books
  const filteredBooks = userBooks.filter(b => {
    const waiting = isWaiting(b);
    const embedded = isEmbeddedCover(b);
    if (activeFilter === 'missing' && !waiting) return false;
    if (activeFilter === 'embedded' && (waiting || !embedded)) return false;
    if (activeFilter === 'external' && (waiting || embedded)) return false;
    if (activeFilter === 'temporary' && !temporaryIds.has(b.id)) return false;
    if (activeFilter === 'phone' && !phoneBooks.has(b.id) && !b.localMediaIds?.some(id => phoneBooks.has(id))) return false;
    if (normalizedQuery) return [b.title, b.author, b.isbn].some(value => normalizeLibrarySearch(value).includes(normalizedQuery));

    return true;
  });

  const handleRunAutoCompletion = async (useOnline: boolean) => {
    if (isAutoRunning) return;
    setRunMode(useOnline ? 'online' : 'local');
    setIsAutoRunning(true);
    setProgressPercent(0);
    setAutoReport(null);
    const booksMissing = useOnline
      ? userBooks.filter(book => isWaiting(book) && !onlineChecked.current.has(book.id))
          .sort((a, b) => Number(b.status === 'reading') - Number(a.status === 'reading')).slice(0, 20)
      : userBooks.filter(isWaiting);
    let found = 0;
    try {
      for (let i = 0; i < booksMissing.length; i++) {
        const book = booksMissing[i];
        const replaceMode = isBrokenWaiting(book) ? 'waiting' : 'temporary-or-missing';
        try {
          if (useOnline) {
            onlineChecked.current.add(book.id);
            setScanTick(t => t + 1);
            const match = await findSmartCoverForBook(book, true);
            if (match && match.confidence >= 80 && match.coverUrl && await verifyOnlineImage(match.coverUrl)) {
              const resolvedUrl = resolveCoverImageSource(match.coverUrl) || match.coverUrl;
              if (await updateBookCover(book.id, resolvedUrl, match.source, match.confidence, replaceMode)) {
                setBrokenThumbs(prev => {
                  if (!prev.has(book.id)) return prev;
                  const next = new Set(prev);
                  next.delete(book.id);
                  return next;
                });
                found++;
              }
            }
            continue;
          }
          // The old cover might still be stored under this book or a merged book's ID (including linked phone PDFs).
          const hydrated = await restoreLocalBookMedia(book);
          if (hydrated.fileStorageUrl?.startsWith('blob:') && hydrated.fileStorageUrl !== book.fileStorageUrl) {
            URL.revokeObjectURL(hydrated.fileStorageUrl);
          }
          let saved = false;
          if (hydrated.coverUrl?.startsWith('data:image/') &&
              !hydrated.coverUrl.startsWith('data:image/svg') &&
              !isTemporaryBookCover(hydrated.coverUrl)) {
            saved = await updateBookCover(book.id, hydrated.coverUrl, book.coverSource === 'user' ? 'user' : 'embedded', 100, replaceMode);
          }
          if (!saved) {
            const localPage = await recoverCoverFromAttachedPdf(book);
            if (localPage) saved = await updateBookCover(book.id, localPage, 'embedded', 100, replaceMode);
          }
          if (saved) {
            setBrokenThumbs(prev => {
              if (!prev.has(book.id)) return prev;
              const next = new Set(prev);
              next.delete(book.id);
              return next;
            });
            found++;
          }
        } catch {
          // A damaged PDF or one failed write must not stop other books.
        } finally {
          setProgressPercent(Math.round(((i + 1) / Math.max(1, booksMissing.length)) * 100));
        }
      }
    } finally {
      setIsAutoRunning(false);
      setAutoReport({ found, missing: booksMissing.length - found, scanned: booksMissing.length });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, bookId: string) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) setCropFile({ file, bookId });
  };
  const saveCroppedCover = async (bookId: string, dataUrl: string) => {
    if (await updateBookCover(bookId, dataUrl, 'user', 100)) { setCropFile(null); setEditingBook(null); }
    else notifyAppToast('Kapak bu cihazda kaydedilemedi. Tarayıcıda boş depolama alanı olduğundan emin olun.', 'error');
  };

  const handleManualSearchApi = async () => {
    if (!editingBook) return;
    setIsSearchingApi(true);
    setApiResults([]);
    
    const found = await searchCoverCandidates(editingBook);
    setApiResults(found);
    if (!found.length) notifyAppToast('Kataloglarda kapak bulunamadı. Kamerayla çekebilirsiniz.', 'error');
    setIsSearchingApi(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
      <div className="bg-[#F8F5EF] dark:bg-[#1E1E1E] w-full max-w-4xl max-h-[90vh] rounded-3xl shadow-2xl border border-[#B79A63]/30 flex flex-col overflow-hidden">
        
        {/* Modal Header */}
        <div className="bg-[#742C3C] text-white p-5 sm:p-6 flex justify-between items-center shadow-md shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#B79A63]/20 text-[#F6E2BA] border border-[#B79A63]/30">
              <ImageIcon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-[#E9C996]">
                Gömülü Kapaklar ve Çevrimiçi Arama
              </p>
              <h2 className="font-serif-title text-lg sm:text-xl font-bold text-white">
                Kitap Kapağı Yönetim Paneli
              </h2>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 transition-colors text-white/80 hover:text-white"
            aria-label="Kapat"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 bg-[#F7F2E8] dark:bg-[#191416]">
          
          {/* Dashboard Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-[#FFFCF6] dark:bg-[#221B1D] p-3.5 rounded-xl border border-[#A78254]/20 dark:border-[#C2A06E]/20 space-y-1 text-center">
              <p className="text-[11px] text-[#78635A] dark:text-[#BBA798] font-semibold">Toplam Kitap</p>
              <p className="text-2xl font-bold font-serif-title tabular-nums text-[#742C3C] dark:text-[#E6CA9C]">{totalBooks}</p>
            </div>

            <div className="bg-[#FFFCF6] dark:bg-[#221B1D] p-3.5 rounded-xl border border-[#A78254]/20 dark:border-[#C2A06E]/20 space-y-1 text-center">
              <p className="text-[11px] text-[#78635A] dark:text-[#BBA798] font-semibold">Gerçek Kapak</p>
              <p className="text-2xl font-bold font-serif-title tabular-nums text-emerald-700 dark:text-emerald-400">{withCoverCount}</p>
            </div>

            <div className="bg-[#FFFCF6] dark:bg-[#221B1D] p-3.5 rounded-xl border border-[#A78254]/20 dark:border-[#C2A06E]/20 space-y-1 text-center">
              <p className="text-[11px] text-[#78635A] dark:text-[#BBA798] font-semibold">Gömülü Kapak</p>
              <p className="text-2xl font-bold font-serif-title tabular-nums text-[#9A713C] dark:text-[#E6CA9C]">{embeddedCount}</p>
            </div>

            <div className="bg-[#FFFCF6] dark:bg-[#221B1D] p-3.5 rounded-xl border border-[#A78254]/20 dark:border-[#C2A06E]/20 space-y-1 text-center">
              <p className="text-[11px] text-[#78635A] dark:text-[#BBA798] font-semibold">Çevrimiçi Kapak</p>
              <p className="text-2xl font-bold font-serif-title tabular-nums text-[#742C3C] dark:text-[#E6CA9C]">{externalCount}</p>
            </div>

            <div className="bg-[#FFFCF6] dark:bg-[#221B1D] p-3.5 rounded-xl border border-[#A78254]/20 dark:border-[#C2A06E]/20 space-y-1 text-center col-span-2 md:col-span-1">
              <p className="text-[11px] text-[#78635A] dark:text-[#BBA798] font-semibold">Kapak Eksik</p>
              <p className="text-2xl font-bold font-serif-title tabular-nums text-rose-700 dark:text-rose-400">{waitingCount}</p>
            </div>
          </div>

          {/* Auto Cover Fetcher Action Banner */}
          <div className="bg-gradient-to-r from-[#742C3C] to-[#4B1E2B] text-white p-5 rounded-2xl shadow-md border border-[#B79A63]/30 space-y-4">
            <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
              <div className="space-y-1">
                <h3 className="font-serif-title font-bold text-lg flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#B79A63]" />
                  <span>Otomatik Kapak Bulma ve Tamamlama</span>
                </h3>
                <p className="text-xs text-white/80">
                  <strong>{waitingCount} kitap gerçek kapak bekliyor ({temporaryIds.size} geçici tasarım).</strong> Önce bu cihazda kayıtlı kapakları ve PDF’lerin ilk sayfasını kullanın. Çevrimiçi tarama sıradaki 20 kitabı kontrol eder. ISBN zorunlu değil; eser ve yazar en az %80 eşleşmeli.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleRunAutoCompletion(false)}
                  disabled={isAutoRunning || !waitingCount}
                  className="px-4 py-3 rounded-xl bg-white text-[#742C3C] font-bold text-xs disabled:opacity-50 cursor-pointer"
                >PDF ve kayıtlı kapaklardan tamamla</button>
                <button
                  type="button"
                  onClick={() => void handleRunAutoCompletion(true)}
                  disabled={isAutoRunning || onlineRemainingCount === 0}
                  className="px-4 py-3 rounded-xl bg-[#B79A63] text-slate-900 font-bold text-xs hover:bg-[#a38752] transition-colors flex items-center justify-center gap-2 shrink-0 shadow-lg disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${isAutoRunning ? 'animate-spin' : ''}`} />
                  <span>{isAutoRunning && runMode === 'online' ? 'Kapaklar Taranıyor...' : `Çevrimiçi kapak tara (${Math.min(20, onlineRemainingCount)} kitap)`}</span>
                </button>
                {onlineChecked.current.size > 0 && !isAutoRunning && (
                  <button
                    type="button"
                    onClick={() => {
                      onlineChecked.current.clear();
                      setScanTick(t => t + 1);
                      setAutoReport(null);
                    }}
                    className="px-3 py-3 rounded-xl border border-white/25 text-white/90 hover:bg-white/10 text-xs font-semibold cursor-pointer"
                  >
                    Taramayı Sıfırla
                  </button>
                )}
              </div>
            </div>

            {/* Progress Bar */}
            {isAutoRunning && (
              <div className="space-y-1.5 pt-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span>{runMode === 'local' ? 'Cihazdaki kapaklar ve PDF’ler taranıyor…' : 'Kayıtlı ve çevrimiçi kapaklar kontrol ediliyor…'}</span>
                  <span>%{progressPercent}</span>
                </div>
                <div className="w-full bg-black/30 h-2.5 rounded-full overflow-hidden">
                  <div 
                    className="bg-[#B79A63] h-full transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Report Output */}
            {autoReport && (
              <div className="p-3 bg-white/10 rounded-xl text-xs flex items-center gap-2 animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-[#B79A63]" />
                <span>
                  <strong>{autoReport.scanned} kitap tarandı, {autoReport.found} kapak kaydedildi.</strong> {autoReport.missing > 0 && autoReport.missing + ' kitap bu turda eşleşmedi.'}
                </span>
              </div>
            )}
          </div>

          {/* Search & Tabs */}
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 bg-black/5 dark:bg-white/5 p-1 rounded-xl w-full md:w-auto text-xs font-semibold">
              <button
                onClick={() => setActiveFilter('all')}
                className={`px-3 py-1.5 rounded-lg transition-all ${activeFilter === 'all' ? 'bg-[#742C3C] text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
              >
                Tümü ({totalBooks})
              </button>
              <button
                onClick={() => setActiveFilter('missing')}
                className={`px-3 py-1.5 rounded-lg transition-all ${activeFilter === 'missing' ? 'bg-[#742C3C] text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
              >
                Gerçek kapak eksik ({waitingCount})
              </button>
              <button
                onClick={() => setActiveFilter('embedded')}
                className={`px-3 py-1.5 rounded-lg transition-all ${activeFilter === 'embedded' ? 'bg-[#742C3C] text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
              >
                Gömülü ({embeddedCount})
              </button>
              <button
                onClick={() => setActiveFilter('external')}
                className={`px-3 py-1.5 rounded-lg transition-all ${activeFilter === 'external' ? 'bg-[#742C3C] text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'}`}
              >
                Çevrimiçi ({externalCount})
              </button>
              <button type="button" aria-pressed={activeFilter === 'temporary'} onClick={() => setActiveFilter('temporary')}
                className={`min-h-10 rounded-lg px-2 ${activeFilter === 'temporary' ? 'bg-[#742C3C] text-white' : 'text-slate-700 dark:text-slate-300'}`}>
                Geçici Kapaklar ({temporaryIds.size})
              </button>
              <button type="button" aria-pressed={activeFilter === 'phone'} onClick={() => setActiveFilter('phone')}
                className={`min-h-10 rounded-lg px-2 ${activeFilter === 'phone' ? 'bg-[#742C3C] text-white' : 'text-slate-700 dark:text-slate-300'}`}>
                Telefondaki PDF’ler ({phoneBooks.size})
              </button>
            </div>

            <div className="relative w-full md:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Kitap veya ISBN ara..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white dark:bg-[#141414] border border-black/10 dark:border-white/10 text-xs"
              />
            </div>
          </div>

          {/* Book Covers List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredBooks.map(book => {
              const isMissing = isBookMissingCover(book);
              const failed = isWaiting(book) && !isMissing && !temporaryIds.has(book.id);
              return (
                <div 
                  key={book.id} 
                  className="bg-white dark:bg-[#141414] p-3 rounded-2xl border border-black/5 dark:border-white/5 flex items-center gap-3 shadow-sm hover:border-[#B79A63]/40 transition-all"
                >
                  <div className="w-14 h-20 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800 book-shadow book-spine-effect relative shrink-0">
                    {book.coverUrl && !isMissing && !failed ? (
                      <img
                        src={resolveCoverImageSource(book.coverUrl) || book.coverUrl}
                        alt={book.title}
                        referrerPolicy="no-referrer"
                        onError={() => {
                          setBrokenThumbs(prev => {
                            if (prev.has(book.id)) return prev;
                            const next = new Set(prev);
                            next.add(book.id);
                            return next;
                          });
                        }}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-1 text-center bg-[#742C3C]/10 text-[#742C3C] dark:text-[#B79A63]">
                        <ImageIcon className="w-5 h-5 opacity-40 mb-1" />
                        <span className="text-[8px] font-bold leading-tight line-clamp-2">{book.title}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <h4 className="font-serif-title font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                      {book.title}
                    </h4>
                    <p className="text-xs text-slate-500 truncate">{book.author}</p>
                    
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isMissing ? 'bg-rose-500/10 text-rose-600' : temporaryIds.has(book.id) ? 'bg-orange-500/10 text-orange-700 dark:text-orange-300' :
                        book.coverSource === 'embedded' ? 'bg-amber-500/10 text-amber-600' :
                        'bg-blue-500/10 text-blue-600'
                      }`}>
                        {isMissing ? 'Kapak yok' : failed ? 'Kapak açılmadı' : temporaryIds.has(book.id) ? 'Geçici Kapak' : book.coverSource === 'embedded' ? 'Gömülü' : 'Bağlı kapak'}
                      </span>
                      {book.isbn && (
                        <span className="text-[10px] text-slate-400 font-mono">ISBN: {book.isbn}</span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => setEditingBook(book)}
                    className="px-3 py-1.5 rounded-xl bg-[#742C3C] text-white text-xs font-semibold hover:bg-[#4B1E2B] transition-colors shrink-0"
                  >
                    Manuel Yükle
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Edit Cover Sub-Modal */}
        {editingBook && (
          <div className="fixed inset-0 z-60 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#1E1E1E] w-full max-w-lg max-h-[90dvh] overflow-y-auto p-4 sm:p-6 rounded-3xl shadow-2xl space-y-5 border border-[#B79A63]/40 animate-in zoom-in-95 duration-200">
              <div className="flex justify-between items-center border-b border-black/10 dark:border-white/10 pb-3">
                <h3 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#B79A63]">
                  Manuel Kapak Yükle: {editingBook.title}
                </h3>
                <button onClick={() => setEditingBook(null)} className="p-1 rounded-full hover:bg-black/5">
                  <X className="w-5 h-5 opacity-60" />
                </button>
              </div>

              {/* Cover options */}
              <div className="space-y-4 text-xs">
                {isWaiting(editingBook) && (() => {
                  const phoneId = [editingBook.id, ...(editingBook.localMediaIds ?? [])].find(id => phoneBooks.has(id));
                  return phoneId ? <PhonePdfCoverPreview key={editingBook.id} bookId={phoneId} onApply={async cover => {
                    const ok = await updateBookCover(editingBook.id, cover, 'embedded', 100, isBrokenWaiting(editingBook) ? 'waiting' : 'temporary-or-missing');
                    if (ok) setEditingBook(null);
                    return ok;
                  }} /> : null;
                })()}
                {/* Google Images Direct Search Button */}
                <div className="p-4 rounded-2xl bg-[#F4ECE0] dark:bg-[#2A2023] border border-[#A78254]/25 dark:border-[#C2A06E]/25 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-[#261E20] dark:text-[#F4E9DD] flex items-center gap-2">
                        <Search className="w-4 h-4 text-[#742C3C] dark:text-[#E6CA9C]" />
                        <span>Google Görseller'de Kitap Kapağı Ara</span>
                      </span>
                      <p className="text-[11px] text-[#78635A] dark:text-[#BBA798] pt-0.5">
                        Tek tıkla Google Görseller araması açılır. Resmi kopyalayıp URL kutusuna yapıştırabilirsiniz.
                      </p>
                    </div>
                    <a
                      href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${editingBook.title} ${editingBook.author} kitap kapağı`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 rounded-xl bg-[#742C3C] hover:bg-[#5B2331] text-white font-bold text-xs shadow-sm transition-colors shrink-0 flex items-center gap-1.5"
                    >
                      <Search className="w-3.5 h-3.5 text-[#F6E2BA]" />
                      <span>Google'da Ara</span>
                    </a>
                  </div>
                </div>

                {/* File Upload (Cover & PDF) */}
                <div className="p-4 rounded-2xl bg-[#F8F5EF] dark:bg-[#141414] border border-black/5 space-y-4">
                  <label className="block font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Upload className="w-4 h-4 text-[#742C3C] dark:text-[#B79A63]" />
                    <span>Dosya Yükleme (Görsel veya PDF)</span>
                  </label>
                  
                  <div className="space-y-2">
                    <p className="text-[10px] text-slate-500">Kapak Görseli Yükle:</p>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={e => handleFileUpload(e, editingBook.id)}
                      className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#742C3C] file:text-white hover:file:bg-[#4B1E2B]"
                    />
                    <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-[#742C3C] text-xs font-semibold">
                      Kamerayla kapak çek
                      <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={e => handleFileUpload(e, editingBook.id)} />
                    </label>
                    {cropFile?.bookId === editingBook.id && (
                      <CoverCropper file={cropFile.file} onCancel={() => setCropFile(null)} onDone={url => void saveCroppedCover(cropFile.bookId, url)} />
                    )}
                  </div>

                  <div className="space-y-2 pt-2 border-t border-black/5 dark:border-white/5">
                    <p className="text-[10px] text-slate-500">PDF Eser Dosyası Bağla:</p>
                    <input
                      type="file"
                      accept=".pdf"
                      onChange={async e => {
                        const file = e.target.files?.[0];
                        if (file) {
                          try {
                            const objUrl = await attachBookFile(editingBook.id, file);
                            setEditingBook(prev => prev ? {
                              ...prev,
                              fileStorageUrl: objUrl,
                              fileName: file.name,
                              fileType: 'pdf'
                            } : null);
                            setPdfAttachSuccess(`"${file.name}" başarıyla bağlandı!`);
                            setTimeout(() => setPdfAttachSuccess(null), 3500);
                          } catch (err) {
                            console.error('PDF attach failed:', err);
                            notifyAppToast('Dosya bu cihazda kaydedilemedi. Geçerli bir PDF veya EPUB seçtiğinizden ve tarayıcıda boş depolama alanı olduğundan emin olun.', 'error');
                          }
                        }
                      }}
                      className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 cursor-pointer"
                    />
                    {pdfAttachSuccess && (
                      <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1 animate-in fade-in">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{pdfAttachSuccess}</span>
                      </p>
                    )}
                    {editingBook.fileName && !pdfAttachSuccess && (
                      <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold truncate flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Bağlı Dosya: {editingBook.fileName}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* API Search */}
                <div className="p-4 rounded-2xl bg-[#F8F5EF] dark:bg-[#141414] border border-black/5 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#B79A63]" />
                      <span>Google Books / Open Library Otomatik Arama</span>
                    </span>
                    <button
                      onClick={handleManualSearchApi}
                      disabled={isSearchingApi}
                      className="px-3 py-1.5 rounded-lg bg-[#742C3C] text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>{isSearchingApi ? 'Aranıyor...' : 'Ara'}</span>
                    </button>
                  </div>

                  {apiResults.length > 0 && (
                    <div className="pt-2 space-y-2">
                      {apiResults.map((item, idx) => (
                        <div key={idx} className="p-2 bg-white dark:bg-[#1E1E1E] rounded-xl flex items-center justify-between border">
                          <img src={resolveCoverImageSource(item.coverUrl) || item.coverUrl} alt="Cover" referrerPolicy="no-referrer" className="w-10 h-14 object-cover rounded" />
                          <div className="flex-1 px-3 text-[11px]">
                            <p className="font-bold">{item.matchedTitle || editingBook.title}</p>
                            <p className="text-slate-400">Eşleşme Oranı: %{item.confidence}</p>
                          </div>
                          <button
                            onClick={() => {
                              void updateBookCover(editingBook.id, resolveCoverImageSource(item.coverUrl) || item.coverUrl, item.source, item.confidence);
                              setEditingBook(null);
                            }}
                            className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg text-xs font-semibold"
                          >
                            Seç
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* URL Paste */}
                <div className="p-4 rounded-2xl bg-[#F8F5EF] dark:bg-[#141414] border border-black/5 space-y-2">
                  <label className="block font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <LinkIcon className="w-4 h-4 text-blue-600" />
                    <span>Google Görsellerden Resim Bağlantısı / URL Yapıştır</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      placeholder="https://..."
                      value={customCoverUrl}
                      onChange={e => setCustomCoverUrl(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-[#1E1E1E] border border-black/10"
                    />
                    <button
                      onClick={async () => {
                        const trimmed = customCoverUrl.trim();
                        if (!trimmed) return;
                        if (!/^https?:\/\//i.test(trimmed)) {
                          notifyAppToast('Lütfen geçerli bir https:// veya http:// kapak bağlantısı girin.', 'error');
                          return;
                        }
                        const safeUrl = resolveCoverImageSource(trimmed.startsWith('http://') ? `https://${trimmed.slice(7)}` : trimmed) || trimmed;
                        await updateBookCover(editingBook.id, safeUrl, 'user', 100);
                        setCustomCoverUrl('');
                        setEditingBook(null);
                      }}
                      className="px-4 py-2 bg-[#742C3C] text-white font-semibold rounded-xl"
                    >
                      Kaydet
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
