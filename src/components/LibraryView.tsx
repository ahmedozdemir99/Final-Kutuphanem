import { normalizeLibrarySearch } from '../lib/librarySearch';
import { lookupIsbn, normalizeIsbn, readIsbnBarcode } from '../lib/isbnLookup';
import { backupReminderText, daysSinceBackup } from '../lib/backupReminder';
import React, { useState } from 'react';
import { 
  BookOpen, Search, Filter, Grid, List, Plus, Star, BookCheck, Clock, 
  PauseCircle, BookmarkPlus, Play, Edit3, FileUp, Paperclip, ChevronRight, X, AlertTriangle, Eye, Image as ImageIcon, ChevronDown, Trash2, RotateCcw 
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BookStatus, UserBook } from '../types';
import { MAIN_CATEGORIES, DEFAULT_BOOK_COVERS } from '../data/catalogData';
import { CoverManagerModal } from './CoverManagerModal';
import { BookCoverImage } from './BookCoverImage';
import { PhonePdfFolderPanel } from './PhonePdfFolderPanel';
import { isBookMissingCover } from '../lib/coverFetcher';
import { isTemporaryBookCover } from '../lib/temporaryBookCovers';
import { BookFileButton } from './BookFileButton';

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#742C3C] dark:focus-visible:outline-[#E6CA9C]';
const secondary = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[#742C3C]/20 px-2.5 text-xs font-semibold text-[#742C3C] hover:bg-[#742C3C]/5 dark:border-[#B79A63]/30 dark:text-[#E6CA9C] dark:hover:bg-white/5 sm:px-3';
const field = 'min-h-11 min-w-0 w-full rounded-lg border border-[#742C3C]/20 bg-white px-2 text-sm dark:border-[#B79A63]/25 dark:bg-[#1E181B]';
const statuses: { value: BookStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'Tümü' }, { value: 'reading', label: 'Okunuyor' }, { value: 'completed', label: 'Okundu' },
  { value: 'paused', label: 'Yarıda' }, { value: 'want_to_read', label: 'Okunacak' },
];
const statusLabel = (status: BookStatus) => statuses.find(option => option.value === status)?.label || 'Okunacak';
const statusTone = (status: BookStatus) => {
  switch (status) {
    case 'reading': return 'text-[#7B2338] dark:text-[#F2B5C1]';
    case 'completed': return 'text-[#155E43] dark:text-[#8CD6B5]';
    case 'paused': return 'text-[#895513] dark:text-[#ECC682]';
    default: return 'text-[#1C4E78] dark:text-[#9AC8EE]';
  }
};
const BOOK_PAGE_SIZE = 24;

export const LibraryView: React.FC = () => {
  const { 
    userBooks,
    removedBooks,
    restoreBookToLibrary,
    permanentlyDeleteRemovedBook,
    addBookToLibrary, 
    updateBookStatus,
    updateBookCover,
    updateBookTags,
    setActiveBookForReader,
    reviews,
    quotations,
    addQuotation,
    selectedBookForDetail,
    setSelectedBookForDetail
  } = useApp();


  const [activeStatusTab, setActiveStatusTab] = useState<BookStatus | 'all'>('all');
  const [viewMode, setViewMode] = useState<'shelf' | 'list'>('shelf');
  const [onlyWaitingCovers, setOnlyWaitingCovers] = useState(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'title' | 'author' | 'progress'>('recent');

  const popularGenreTags = ['Roman', 'Felsefe', 'Tarih', 'Şiir', 'Tasavvuf', 'Deneme', 'İslam Tarihi', 'Hikaye', 'Siyaset', 'Bilim', 'Psikoloji'];

  const allAvailableTags = React.useMemo(() => {
    const set = new Set<string>(popularGenreTags);
    userBooks.forEach(b => {
      (b.tags || []).forEach(t => set.add(t));
    });
    return Array.from(set).sort();
  }, [userBooks]);

  // Modals
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [showPhonePdfs, setShowPhonePdfs] = useState(false);
  const [showRemovedBooks, setShowRemovedBooks] = useState(false);
  const [showManagement, setShowManagement] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const managementButton = React.useRef<HTMLButtonElement>(null);
  const [showCoverManager, setShowCoverManager] = useState<boolean>(false);
  const [duplicateWarning, setDuplicateWarning] = useState<string>('');

  // Add Book Form state
  const [newBook, setNewBook] = useState<{
    title: string;
    author: string;
    category: string;
    subCategory: string;
    publisher: string;
    publishYear: string;
    isbn: string;
    totalPages: number;
    currentPage: number;
    coverUrl: string;
    description: string;
    status: BookStatus;
    isMultiVolume: boolean;
    seriesTitle: string;
    volumeNumber: number;
    totalVolumes: number;
  }>({
    title: '',
    author: '',
    category: MAIN_CATEGORIES[0],
    subCategory: '',
    publisher: '',
    publishYear: '',
    isbn: '',
    totalPages: 300,
    currentPage: 0,
    coverUrl: '',
    description: '',
    status: 'reading',
    isMultiVolume: false,
    seriesTitle: '',
    volumeNumber: 1,
    totalVolumes: 1
  });

  const [failedCoverSources, setFailedCoverSources] = useState<Record<string, string>>({});
  const recordCoverLoad = (id: string, url: string | undefined, ok: boolean) => {
    if (!url) return;
    setFailedCoverSources(previous => {
      if (!ok) return previous[id] === url ? previous : { ...previous, [id]: url };
      if (previous[id] !== url) return previous;
      const next = { ...previous };
      delete next[id];
      return next;
    });
  };

  const booksWithoutRealCovers = React.useMemo(() => new Set(userBooks
    .filter(book => isBookMissingCover(book) || isTemporaryBookCover(book.coverUrl) ||
      (book.coverUrl && failedCoverSources[book.id] === book.coverUrl))
    .map(book => book.id)), [userBooks, failedCoverSources]);

  const shelfCoverSource = (book: UserBook) =>
    isBookMissingCover(book) || isTemporaryBookCover(book.coverUrl) ? undefined : book.coverUrl;

  const normalizedSearchQuery = normalizeLibrarySearch(searchQuery);

  // Filtering Logic
  const filteredBooks = React.useMemo(() => userBooks.filter(book => {
    if (onlyWaitingCovers && !booksWithoutRealCovers.has(book.id)) return false;
    if (activeStatusTab !== 'all' && book.status !== activeStatusTab) {
      return false;
    }
    if (selectedCategory !== 'all') {
      const catNorm = selectedCategory.toLowerCase().trim();
      const bookCatNorm = (book.category || '').toLowerCase().trim();
      const bookSubNorm = (book.subCategory || '').toLowerCase().trim();
      const bookTagsNorm = (book.tags || []).map(t => t.toLowerCase().trim());
      
      const matches = bookCatNorm === catNorm || 
                      bookCatNorm.includes(catNorm) || 
                      catNorm.includes(bookCatNorm) ||
                      bookSubNorm.includes(catNorm) ||
                      bookTagsNorm.includes(catNorm);
      if (!matches) {
        return false;
      }
    }
    if (selectedTag !== 'all') {
      const tagNorm = selectedTag.toLowerCase().trim();
      const bookTagsNorm = (book.tags || []).map(t => t.toLowerCase().trim());
      const bookCatNorm = (book.category || '').toLowerCase().trim();
      if (!bookTagsNorm.includes(tagNorm) && !bookCatNorm.includes(tagNorm)) {
        return false;
      }
    }

    const q = normalizedSearchQuery;
    if (q) {
      return [book.title, book.author, book.category, book.subCategory, book.isbn, ...(book.tags || [])]
        .some(value => normalizeLibrarySearch(value).includes(q));
    }
    return true;
  }).sort((a, b) => {
    const coverPriority = Number(booksWithoutRealCovers.has(b.id)) - Number(booksWithoutRealCovers.has(a.id));
    if (coverPriority !== 0) return coverPriority;
    if (sortBy === 'title') return a.title.localeCompare(b.title, 'tr');
    if (sortBy === 'author') return a.author.localeCompare(b.author, 'tr');
    if (sortBy === 'progress') {
      const progA = a.currentPage / Math.max(1, a.totalPages);
      const progB = b.currentPage / Math.max(1, b.totalPages);
      return progB - progA;
    }
    // sortBy === 'recent'
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (isNaN(timeA) || isNaN(timeB) || timeA === timeB) {
      return b.id.localeCompare(a.id);
    }
    return timeB - timeA;
  }), [userBooks, activeStatusTab, normalizedSearchQuery, selectedCategory, selectedTag, sortBy, booksWithoutRealCovers, onlyWaitingCovers]);

  const viewKey = JSON.stringify([viewMode, activeStatusTab, searchQuery, selectedCategory, selectedTag, sortBy, onlyWaitingCovers]);
  const [visibleWindow, setVisibleWindow] = useState({ key: '', size: BOOK_PAGE_SIZE });
  const limit = visibleWindow.key === viewKey ? visibleWindow.size : BOOK_PAGE_SIZE;
  const visibleBooks = filteredBooks.slice(0, limit);
  const moreBooksButton = React.useRef<HTMLButtonElement>(null);
  const showMoreBooks = React.useCallback(() => {
    setVisibleWindow(previous => ({
      key: viewKey,
      size: Math.min(filteredBooks.length, (previous.key === viewKey ? previous.size : BOOK_PAGE_SIZE) + BOOK_PAGE_SIZE)
    }));
  }, [viewKey, filteredBooks.length]);

  React.useEffect(() => {
    const target = moreBooksButton.current;
    if (!target || typeof IntersectionObserver === 'undefined' || limit >= filteredBooks.length) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting || document.activeElement === target) return;
      observer.disconnect();
      showMoreBooks();
    }, { rootMargin: '0px 0px 350px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [showMoreBooks, limit, filteredBooks.length]);


  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBook.title || !newBook.author) return;

    // Check duplicate
    const exists = userBooks.some(b => b.title.toLowerCase() === newBook.title.toLowerCase());
    if (exists) {
      setDuplicateWarning(`"${newBook.title}" kitabı zaten kütüphanenizde mevcut!`);
    } else {
      setDuplicateWarning('');
    }

    addBookToLibrary({
      title: newBook.title,
      author: newBook.author,
      category: newBook.category,
      subCategory: newBook.subCategory || 'Genel',
      publisher: newBook.publisher,
      publishYear: newBook.publishYear,
      isbn: newBook.isbn,
      totalPages: Number(newBook.totalPages) || 200,
      currentPage: Number(newBook.currentPage) || 0,
      coverUrl: newBook.coverUrl || DEFAULT_BOOK_COVERS[newBook.category] || DEFAULT_BOOK_COVERS["Edebiyat"],
      description: newBook.description,
      status: newBook.status,
      isMultiVolume: newBook.isMultiVolume,
      seriesTitle: newBook.seriesTitle,
      volumeNumber: Number(newBook.volumeNumber) || 1,
      totalVolumes: Number(newBook.totalVolumes) || 1
    });

    setSortBy('recent');
    setActiveStatusTab('all');
    setShowAddModal(false);

    // Reset form
    setNewBook({
      title: '',
      author: '',
      category: MAIN_CATEGORIES[0],
      subCategory: '',
      publisher: '',
      publishYear: '',
      isbn: '',
      totalPages: 300,
      currentPage: 0,
      coverUrl: '',
      description: '',
      status: 'reading',
      isMultiVolume: false,
      seriesTitle: '',
      volumeNumber: 1,
      totalVolumes: 1
    });
  };

  const [isbnStatus, setIsbnStatus] = useState('');
  const handleIsbnLookup = async (value: string = newBook.isbn) => {
    if (!normalizeIsbn(value)) { setIsbnStatus('10 veya 13 haneli bir ISBN yazın.'); return; }
    setIsbnStatus('Kataloglarda aranıyor…');
    try {
      const found = await lookupIsbn(value);
      if (!found) { setIsbnStatus('Bu ISBN kataloglarda bulunamadı; bilgileri elle yazın.'); return; }
      setNewBook(prev => ({
        ...prev,
        title: found.title,
        author: found.author || prev.author,
        publisher: found.publisher || prev.publisher,
        totalPages: found.totalPages || prev.totalPages,
        description: found.description || prev.description
      }));
      setIsbnStatus('Bilgiler dolduruldu; kaydetmeden önce kontrol edin.');
    } catch { setIsbnStatus('Kataloglara ulaşılamadı. İnternet bağlantısını kontrol edip yeniden deneyin.'); }
  };
  const handleBarcodePhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const photo = event.target.files?.[0];
    event.target.value = '';
    if (!photo) return;
    setIsbnStatus('Barkod okunuyor…');
    try {
      const isbn = await readIsbnBarcode(photo);
      if (!isbn) { setIsbnStatus('Barkod okunamadı. Daha yakından, net bir fotoğraf çekin.'); return; }
      setNewBook(prev => ({ ...prev, isbn }));
      await handleIsbnLookup(isbn);
    } catch (error) { setIsbnStatus(error instanceof Error ? error.message : 'Barkod okunamadı.'); }
  };

  const counts = React.useMemo(() => {
    const result: Record<BookStatus | 'all', number> = { all: userBooks.length, reading: 0, completed: 0, paused: 0, want_to_read: 0 };
    for (const book of userBooks) result[book.status] += 1;
    return result;
  }, [userBooks]);
  const activeFilters = Number(selectedCategory !== 'all') + Number(selectedTag !== 'all') + Number(sortBy !== 'recent') + Number(onlyWaitingCovers);

  return (
    <div className="min-w-0 space-y-4 pb-12 sm:space-y-6">
      <header className="dk-color-hero space-y-3 rounded-2xl border border-[#A78254]/30 bg-[#FCF6EC] p-3 sm:space-y-4 sm:p-5 dark:border-[#B79A63]/25 dark:bg-[#2A2023]">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-3">
          <div className="min-w-0">
            <h1 className="font-serif-title text-[1.7rem] font-bold leading-tight tracking-[-0.035em] text-[#6B2735] dark:text-[#F2DDBB] sm:text-4xl">Kütüphanem</h1>
            <p className="mt-0.5 text-xs tabular-nums text-[#725F55] dark:text-[#C9B8AA]">{userBooks.length.toLocaleString('tr-TR')} kitap</p>
          </div>
          <div className="dk-action-row flex shrink-0 items-center gap-1.5 sm:gap-2" aria-label="Kütüphane işlemleri">
            <button type="button" ref={managementButton} onClick={() => setShowManagement(value => !value)}
              aria-expanded={showManagement} aria-controls="library-management-panel" data-action-color="blue" className={`${secondary} ${focus}`}>
              Yönet <ChevronDown aria-hidden="true" className={`size-3 shrink-0 ${showManagement ? 'rotate-180' : ''}`} />
            </button>
            <button type="button" onClick={() => setShowAddModal(true)} aria-label="Yeni kitap ekle" data-action-color="red"
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#6B2735] px-2.5 text-xs font-semibold text-white hover:bg-[#54232C] sm:px-3 ${focus}`}>
              <Plus aria-hidden="true" className="size-4 text-[#F0D6A4]" /> Ekle
            </button>
            <button type="button" onClick={() => setShowRemovedBooks(value => !value)} aria-expanded={showRemovedBooks} className={`${secondary} ${focus}`}>
              <Trash2 aria-hidden="true" className="size-4" /> Kaldırılanlar ({removedBooks.length})
            </button>
          </div>
        </div>
        <div id="library-management-panel" hidden={!showManagement}
          onKeyDown={event => { if (event.key === 'Escape') { setShowManagement(false); managementButton.current?.focus(); } }}
          className="rounded-xl border border-[#742C3C]/15 bg-white/60 p-2 dark:border-[#B79A63]/25 dark:bg-black/20">
          <div className="dk-action-row grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { setShowManagement(false); setShowCoverManager(true); }} data-action-color="gold" className={`${secondary} ${focus}`}>
              <ImageIcon aria-hidden="true" className="size-4" /> Kapak Paneli
            </button>
            <button type="button" aria-expanded={showPhonePdfs} onClick={() => { setShowManagement(false); setShowPhonePdfs(value => !value); }} data-action-color="green" className={`${secondary} ${focus}`}>
              <Paperclip aria-hidden="true" className="size-4" /> Telefon PDF’leri
            </button>
          </div>
        </div>
        <div className="relative">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#86675B] dark:text-[#D2B78E]" />
          <input type="search" aria-label="Kütüphanede ara" placeholder="Kitap, yazar, kategori veya ISBN"
            value={searchQuery} onChange={event => setSearchQuery(event.target.value)}
            className={`min-h-11 w-full rounded-lg border border-[#742C3C]/15 bg-white/80 pl-9 pr-3 text-base text-[#2D2425] placeholder:text-[#76655E] sm:text-sm dark:border-[#B79A63]/25 dark:bg-black/20 dark:text-[#F4E7DC] dark:placeholder:text-[#C2ADA1] ${focus}`} />
        </div>
      </header>

      {userBooks.length > 0 && (daysSinceBackup() ?? 99) >= 7 && (
        <p role="note" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs">{backupReminderText(daysSinceBackup())} Profil bölümündeki “Tam Yedek İndir” ile yedek alın.</p>
      )}
      {showPhonePdfs && <PhonePdfFolderPanel books={userBooks} onClose={() => setShowPhonePdfs(false)} />}

      {showRemovedBooks && (
        <section aria-label="Kaldırılan kitaplar" className="space-y-3 rounded-2xl border border-[#A78254]/30 bg-[#FCF6EC] p-3 dark:border-[#B79A63]/25 dark:bg-[#251D20]">
          <div className="flex items-center justify-between gap-2">
            <div><h2 className="font-serif-title text-lg font-bold text-[#6B2735] dark:text-[#F2DDBB]">Kaldırılanlar</h2>
              <p className="text-xs text-[#725F55] dark:text-[#C9B8AA]">Kitaplar kapakları ve PDF/EPUB dosyalarıyla saklanır.</p></div>
            <button type="button" onClick={() => setShowRemovedBooks(false)} aria-label="Kaldırılanlar bölümünü kapat" className={secondary}><X className="size-4" /></button>
          </div>
          {removedBooks.length === 0 ? <p className="rounded-xl bg-white/70 p-4 text-center text-sm text-[#725F55] dark:bg-black/20 dark:text-[#C9B8AA]">Henüz kaldırılmış kitap yok.</p> : (
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {removedBooks.map(book => <li key={book.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-[#A78254]/20 bg-white/70 p-2 dark:border-[#B79A63]/20 dark:bg-black/20">
                <span className="h-20 w-14 shrink-0 overflow-hidden rounded-md bg-[#ECDDCF] dark:bg-[#382A2E]">
                  <BookCoverImage src={book.coverUrl} alt={book.title} title={book.title} author={book.author} category={book.category} compact />
                </span>
                <div className="min-w-0 flex-1"><p className="line-clamp-2 font-serif-title text-sm font-bold text-[#402A2D] dark:text-[#F4E2D0]">{book.title}</p>
                  <p className="truncate text-xs text-[#78635A] dark:text-[#BBA798]">{book.author}</p>
                  <p className="mt-1 text-[11px] text-[#78635A] dark:text-[#BBA798]">{book.fileType ? book.fileType.toUpperCase() + ' dosyası saklandı' : 'Dosya eki yok'}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => restoreBookToLibrary(book.id)} className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[#6B2735] px-2.5 text-xs font-semibold text-white"><RotateCcw className="size-3.5" /> Geri Yükle</button>
                    <button type="button" onClick={() => { if (window.confirm('Bu kitabı ve saklanan PDF/kapak dosyalarını kalıcı olarak silmek istiyor musunuz?')) void permanentlyDeleteRemovedBook(book.id); }} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-rose-700/25 px-2.5 text-xs font-semibold text-rose-800 dark:text-rose-200"><Trash2 className="size-3.5" /> Kalıcı Sil</button>
                  </div>
                </div>
              </li>)}
            </ul>
          )}
        </section>
      )}



      <section aria-label="Kütüphane filtreleri" className="min-w-0 space-y-2.5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" aria-label="Okuma durumu">
          {statuses.map(({ value, label }) => (
            <button type="button" key={value} data-color={value === 'reading' ? 'blue' : value === 'completed' ? 'green' : value === 'paused' ? 'gold' : 'rose'} aria-pressed={activeStatusTab === value} onClick={() => setActiveStatusTab(value)}
              className={`dk-color-choice flex min-h-12 w-full min-w-0 items-center justify-center gap-2 rounded-xl border px-2.5 text-center text-xs font-semibold leading-tight transition-colors last:col-span-2 last:w-1/2 last:justify-self-start sm:last:col-span-1 sm:last:w-full ${focus} ${activeStatusTab === value
                ? 'border-[#6B2735] bg-[#6B2735] text-white shadow-sm dark:border-[#E6CA9C]/30'
                : 'border-[#742C3C]/15 bg-[#FCF6EC] text-[#5C3D43] hover:border-[#742C3C]/35 dark:border-[#B79A63]/25 dark:bg-[#251D20] dark:text-[#EAD8C9]'}`}>
              <span>{label}</span><span className="tabular-nums opacity-90">{counts[value]}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-col items-stretch gap-2.5 sm:mt-4 sm:flex-row sm:items-center sm:justify-between">
          <p aria-live="polite" className="text-xs font-medium tabular-nums text-[#745E57] dark:text-[#D6C1B2]">{filteredBooks.length.toLocaleString('tr-TR')} sonuç</p>
          <div className="dk-action-row flex items-center justify-between gap-3">
            <div className="dk-library-view-toggle inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#B9D0E5] bg-[#EAF2FA] p-1.5 dark:border-[#496985] dark:bg-[#233B52]" aria-label="Görünüm">
              {([{ value: 'shelf', label: 'Raf görünümü', Icon: Grid }, { value: 'list', label: 'Liste görünümü', Icon: List }] as const).map(({ value, label, Icon }) => (
                <button type="button" key={value} aria-label={label} aria-pressed={viewMode === value} title={label} onClick={() => setViewMode(value)}
                  className={`grid size-11 shrink-0 place-items-center rounded-lg ${focus} ${viewMode === value ? 'bg-[#76243B] text-white' : 'text-[#1C5B83] hover:bg-[#D8E8F6] dark:text-[#D9EAF7] dark:hover:bg-[#304F6B]'}`}>
                  <Icon aria-hidden="true" className="size-4" />
                </button>
              ))}
            </div>
            <button type="button" aria-expanded={showFilters} aria-controls="library-extra-filters" data-action-color="blue" onClick={() => setShowFilters(value => !value)} className={`${secondary} ${focus}`}>
              <Filter aria-hidden="true" className="size-3.5" /> Filtreler{activeFilters > 0 ? ` (${activeFilters})` : ''}
            </button>
          </div>
        </div>
        <div id="library-extra-filters" hidden={!showFilters} className="rounded-xl border border-[#742C3C]/15 bg-[#FCF6EC] p-3 dark:border-[#B79A63]/25 dark:bg-[#251D20]">
          <label className="mb-2 flex min-h-10 items-center gap-2 text-xs font-semibold">
            <input type="checkbox" checked={onlyWaitingCovers} onChange={event => setOnlyWaitingCovers(event.target.checked)} className="size-4 accent-[#742C3C]" />
            Yalnızca kapağı eksik olanlar
          </label>

          <div className="grid min-w-0 gap-2 sm:grid-cols-3">
            <label className="grid min-w-0 gap-1 text-xs font-medium">Kategori
              <select aria-label="Kategori" value={selectedCategory} onChange={event => setSelectedCategory(event.target.value)} className={`${field} ${focus}`}>
                <option value="all">Tüm kategoriler</option>
                {MAIN_CATEGORIES.map(category => <option key={category} value={category}>{category}</option>)}
              </select>
            </label>
            <label className="grid min-w-0 gap-1 text-xs font-medium">Etiket
              <select aria-label="Etiket" value={selectedTag} onChange={event => setSelectedTag(event.target.value)} className={`${field} ${focus}`}>
                <option value="all">Tüm etiketler</option>
                {allAvailableTags.map(tag => <option key={tag} value={tag}>{tag}</option>)}
              </select>
            </label>
            <label className="grid min-w-0 gap-1 text-xs font-medium">Sıralama
              <select aria-label="Sıralama" value={sortBy} onChange={event => setSortBy(event.target.value as typeof sortBy)} className={`${field} ${focus}`}>
                <option value="recent">Son eklenen</option><option value="title">A–Z (Başlık)</option>
                <option value="author">Yazar adı</option><option value="progress">İlerleme yüzdesi</option>
              </select>
            </label>
          </div>
          {activeFilters > 0 && <button type="button" onClick={() => { setSelectedCategory('all'); setSelectedTag('all'); setSortBy('recent'); setOnlyWaitingCovers(false); }}
            className={`mt-2 min-h-11 rounded-lg px-2 text-xs font-semibold text-[#742C3C] underline dark:text-[#E6CA9C] ${focus}`}>Filtreleri temizle</button>}
        </div>
      </section>

      {/* Main Books Content Display */}
      {filteredBooks.length === 0 ? (
        <div className="bg-white dark:bg-[#1E1E1E] rounded-3xl p-12 text-center text-slate-500 border border-black/5">
          <BookOpen className="w-12 h-12 stroke-1 mx-auto text-slate-300 dark:text-slate-700 mb-3" />
          <h3 className="font-serif-title font-bold text-lg text-slate-800 dark:text-slate-200">
            Kütüphanenizde Kitap Bulunamadı
          </h3>
          <p className="text-xs mt-1 max-w-sm mx-auto">
            Arama kriterlerinizi değiştirebilir veya yeni kitaplar ekleyebilirsiniz.
          </p>
        </div>
      ) : viewMode === 'shelf' ? (
        <ul aria-label="Kitap rafı" className="grid min-w-0 list-none grid-cols-2 items-stretch gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-5 md:grid-cols-4 lg:grid-cols-5">
          {visibleBooks.map(book => {
            const progress = Math.min(100, Math.max(0, Math.round(100 * book.currentPage / (book.totalPages || 1))));
            return (
              <li key={book.id} className="group relative flex min-w-0 flex-col rounded-xl border border-[#A78254]/20 bg-[#FCF6EC] p-1.5 shadow-[0_2px_7px_#492c2410] hover:border-[#A78254]/45 sm:p-2 dark:border-[#B79A63]/25 dark:bg-[#251D20] dark:hover:border-[#B79A63]/45">
                <button type="button" onClick={() => setSelectedBookForDetail(book)} aria-label={`${book.title}, ${book.author} – ayrıntılar`}
                  className={`flex w-full min-w-0 flex-col rounded-lg text-left ${focus}`}>
                  <span className="relative block aspect-[2/3] w-full overflow-hidden rounded-md bg-[#ECDDCF] dark:bg-[#382A2E]">
                    <BookCoverImage deferLoad src={shelfCoverSource(book)} alt="" title={book.title} author={book.author} category={book.category}
                      onCoverLoadResult={ok => recordCoverLoad(book.id, book.coverUrl, ok)}
                      isMultiVolume={book.isMultiVolume} volumeNumber={book.volumeNumber}
                      progressPercent={progress} isCompleted={book.status === 'completed' || progress >= 100} />
                  </span>
                  <span className="mt-2 flex w-full flex-1 flex-col min-w-0 px-1 pb-0.5">
                    <span className="line-clamp-2 block h-[2.5em] break-words font-serif-title text-sm font-bold leading-tight text-[#402A2D] dark:text-[#F4E2D0] sm:text-base" title={book.title}>{book.title}</span>
                    <span className="mt-0.5 block truncate text-xs text-[#6E5A53] dark:text-[#CCB5A5]" title={book.author}>{book.author}</span>
                    <span className="mt-auto pt-2 flex w-full min-w-0 items-center justify-between gap-1.5 text-[11px]">
                      <span className={`truncate font-semibold ${statusTone(book.status)}`}>{statusLabel(book.status)}</span>
                      {progress > 0 && <span className="shrink-0 font-semibold tabular-nums text-[#6E5751] dark:text-[#D8C1A9]">%{progress}</span>}
                    </span>
                    <span className="mt-1.5 block w-full h-1 overflow-hidden rounded-full bg-[#742C3C]/12 dark:bg-[#E6CA9C]/16" aria-hidden="true">
                      <span className="block h-full bg-gradient-to-r from-[#742C3C] to-[#C88E32] dark:from-[#C2A06E] dark:to-[#E8C693]" style={{ width: `${progress}%` }} />
                    </span>
                  </span>
                </button>
                <BookFileButton book={book} compact />
              </li>
            );
          })}
        </ul>
      ) : (
        /* DETAILED LIST VIEW (Mobile Card Stack + Desktop Table) */
        <div className="bg-[#FFFCF6] dark:bg-[#221B1D] rounded-2xl overflow-hidden shadow-sm border border-[#A78254]/25 dark:border-[#C2A06E]/25">
          {/* Mobile List Cards */}
          <div className="md:hidden divide-y divide-[#A78254]/20 dark:divide-[#C2A06E]/20">
            {visibleBooks.map(book => {
              const bookProg = Math.min(100, Math.max(0, Math.round((book.currentPage / Math.max(1, book.totalPages)) * 100)));
              return (
                <div key={book.id} className="p-3 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedBookForDetail(book)}
                    className={`flex min-w-0 flex-1 items-center gap-3 text-left ${focus}`}
                  >
                    <span className="block w-11 h-16 overflow-hidden rounded-md bg-[#ECDDCF] shrink-0 dark:bg-[#382A2E]">
                      <BookCoverImage deferLoad src={shelfCoverSource(book)} alt="" title={book.title} category={book.category}
                        onCoverLoadResult={ok => recordCoverLoad(book.id, book.coverUrl, ok)} compact />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-serif-title font-bold text-sm text-[#261E20] dark:text-[#F4E9DD] truncate">
                        {book.title}
                      </p>
                      <p className="text-xs text-[#78635A] dark:text-[#BBA798] truncate">
                        {book.author}{book.isMultiVolume ? ` · Cilt ${book.volumeNumber}` : ''}
                      </p>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                        <span className={statusTone(book.status)}>{statusLabel(book.status)}</span>
                        <span className="tabular-nums text-[#78635A] dark:text-[#BBA798]">{book.currentPage}/{book.totalPages} (%{bookProg})</span>
                      </div>
                      <div className="w-full bg-[#EAE0D0] dark:bg-[#382A2E] h-1 rounded-full overflow-hidden">
                        <div className="bg-gradient-to-r from-[#742C3C] to-[#C88E32] h-full" style={{ width: `${bookProg}%` }} />
                      </div>
                    </div>
                  </button>
                  <div className="flex shrink-0 flex-col gap-1.5">
                    <BookFileButton book={book} compact iconOnly />
                    <button
                      type="button"
                      onClick={() => setActiveBookForReader(book)}
                      className="grid size-9 place-items-center rounded-lg bg-[#742C3C] text-white hover:bg-[#5B2331]"
                      aria-label={`${book.title} okuyucuda aç`}
                      title="Okuyucuda Aç"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedBookForDetail(book)}
                      className="grid size-9 place-items-center rounded-lg border border-[#A78254]/30 dark:border-[#C2A06E]/30 text-[#742C3C] dark:text-[#E6CA9C]"
                      aria-label={`${book.title} ayrıntılar`}
                      title="Detaylar"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop List Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4ECE0] dark:bg-[#2A2023] border-b border-[#A78254]/20 dark:border-[#C2A06E]/20 font-serif-title text-[#512632] dark:text-[#F2DDBB] font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Kitap &amp; Yazar</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3">Sayfa / İlerleme</th>
                  <th className="px-4 py-3">Dosya</th>
                  <th className="px-4 py-3 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#A78254]/15 dark:divide-[#C2A06E]/15">
                {visibleBooks.map(book => {
                  const bookProg = Math.min(100, Math.max(0, Math.round((book.currentPage / Math.max(1, book.totalPages)) * 100)));
                  return (
                    <tr key={book.id} className="hover:bg-[#F4ECE0]/50 dark:hover:bg-white/5 transition-colors">
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => setSelectedBookForDetail(book)}
                          className={`group flex min-h-11 items-center gap-3 rounded-lg text-left ${focus}`}
                        >
                          <span className="block w-9 h-12 overflow-hidden rounded bg-[#ECDDCF] shrink-0 dark:bg-[#382A2E]">
                            <BookCoverImage deferLoad src={shelfCoverSource(book)} alt="" title={book.title} category={book.category}
                              onCoverLoadResult={ok => recordCoverLoad(book.id, book.coverUrl, ok)} compact />
                          </span>
                          <div>
                            <p className="font-serif-title font-bold text-sm text-[#261E20] dark:text-[#F4E9DD] group-hover:text-[#742C3C] dark:group-hover:text-[#E6CA9C]">
                              {book.title}
                            </p>
                            <p className="text-[11px] text-[#78635A] dark:text-[#BBA798]">{book.author} {book.isMultiVolume && `(Cilt ${book.volumeNumber})`}</p>
                            {booksWithoutRealCovers.has(book.id) && <span className="text-[11px] font-semibold text-[#742C3C] dark:text-[#E6CA9C]">Kapak bekleniyor</span>}
                          </div>
                        </button>
                      </td>

                      <td className="px-4 py-3 text-[#5E4A45] dark:text-[#D4C3B4] font-medium">
                        {book.category}
                      </td>

                      <td className="px-4 py-3">
                        <span className={`text-xs font-semibold ${statusTone(book.status)}`}>
                          {statusLabel(book.status)}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <div className="w-28 space-y-1">
                          <div className="flex justify-between text-[10px] font-semibold tabular-nums">
                            <span>{book.currentPage}/{book.totalPages}</span>
                            <span>%{bookProg}</span>
                          </div>
                          <div className="w-full bg-[#EAE0D0] dark:bg-[#382A2E] h-1.5 rounded-full overflow-hidden">
                            <div className="bg-gradient-to-r from-[#742C3C] to-[#C88E32] h-full" style={{ width: `${bookProg}%` }} />
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <BookFileButton book={book} />
                      </td>

                      <td className="px-4 py-3 text-right space-x-1">
                        <button
                          onClick={() => setActiveBookForReader(book)}
                          className="p-2 rounded-lg bg-[#742C3C] text-white hover:bg-[#5B2331]"
                          title="Okuyucuda Aç"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </button>
                        <button
                          onClick={() => setSelectedBookForDetail(book)}
                          className="p-2 rounded-lg border border-[#A78254]/30 dark:border-[#C2A06E]/30 hover:bg-[#F4ECE0] dark:hover:bg-white/10"
                          title="Detaylar"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {visibleBooks.length < filteredBooks.length && (
        <div className="flex justify-center py-3">
          <button ref={moreBooksButton} type="button" onClick={showMoreBooks} className={`${secondary} ${focus}`} data-action-color="blue">
            Daha fazla kitap göster
          </button>
        </div>
      )}

      {/* ADD BOOK MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#FFFCF6] dark:bg-[#221B1D] rounded-3xl p-6 md:p-8 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#A78254]/30 dark:border-[#C2A06E]/30 animate-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-serif-title font-bold text-xl text-[#742C3C] dark:text-[#E6CA9C]">
                Kütüphaneye Manuel Kitap Ekle
              </h3>
              <button onClick={() => setShowAddModal(false)} className="p-1 rounded hover:bg-black/5">
                <X className="w-5 h-5" />
              </button>
            </div>

            {duplicateWarning && (
              <div className="p-3 mb-4 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 text-xs flex items-center gap-2 border border-amber-500/20">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{duplicateWarning}</span>
              </div>
            )}

            <form onSubmit={handleAddSubmit} className="space-y-4 text-xs">
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <label className="block font-medium mb-1">ISBN ile Otomatik Ara (İsteğe bağlı)</label>
                  <input 
                    type="text"
                    placeholder="Örn: 9789759955748"
                    value={newBook.isbn}
                    onChange={e => setNewBook({ ...newBook, isbn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleIsbnLookup()}
                  className="px-3 py-2 rounded-xl bg-[#B79A63] text-slate-900 font-semibold"
                >
                  Ara
                </button>
                <label className="px-3 py-2 rounded-xl border border-[#B79A63] font-semibold cursor-pointer">
                  Barkod
                  <input type="file" accept="image/*" capture="environment" className="sr-only" aria-label="Barkod fotoğrafı çek" onChange={handleBarcodePhoto} />
                </label>
              </div>
              {isbnStatus && <p role="status">{isbnStatus}</p>}

              <div>
                <label className="block font-medium mb-1">Kitap Adı *</label>
                <input 
                  type="text"
                  required
                  placeholder="Eser adı..."
                  value={newBook.title}
                  onChange={e => setNewBook({ ...newBook, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10 font-semibold"
                />
              </div>

              <div>
                <label className="block font-medium mb-1">Yazar *</label>
                <input 
                  type="text"
                  required
                  placeholder="Yazar adı..."
                  value={newBook.author}
                  onChange={e => setNewBook({ ...newBook, author: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Ana Kategori</label>
                  <select
                    value={newBook.category}
                    onChange={e => setNewBook({ ...newBook, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
                  >
                    {MAIN_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div>
                  <label className="block font-medium mb-1">Toplam Sayfa</label>
                  <input 
                    type="number"
                    min={1}
                    value={newBook.totalPages}
                    onChange={e => setNewBook({ ...newBook, totalPages: parseInt(e.target.value, 10) || 100 })}
                    className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Yayınevi</label>
                  <input 
                    type="text"
                    placeholder="Yayınevi..."
                    value={newBook.publisher}
                    onChange={e => setNewBook({ ...newBook, publisher: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
                  />
                </div>

                <div>
                  <label className="block font-medium mb-1">Okuma Durumu</label>
                  <select
                    value={newBook.status}
                    onChange={e => setNewBook({ ...newBook, status: e.target.value as BookStatus })}
                    className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-black/10 dark:border-white/10"
                  >
                    <option value="reading">Okunmakta</option>
                    <option value="completed">Okunmuş / Tamamlandı</option>
                    <option value="paused">Yarıda</option>
                    <option value="want_to_read">Okunacaklar Listesi</option>
                  </select>
                </div>
              </div>

              {/* Multi-volume checkbox */}
              <div className="flex items-center gap-2 pt-1">
                <input 
                  type="checkbox"
                  id="isMultiVolume"
                  checked={newBook.isMultiVolume}
                  onChange={e => setNewBook({ ...newBook, isMultiVolume: e.target.checked })}
                  className="rounded border-gray-300 text-[#742C3C] focus:ring-[#742C3C]"
                />
                <label htmlFor="isMultiVolume" className="font-medium">Bu kitap çok ciltli</label>
              </div>

              {newBook.isMultiVolume && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#141414]">
                  <div>
                    <label className="block font-medium mb-1">Cilt Numarası</label>
                    <input 
                      type="number"
                      min={1}
                      value={newBook.volumeNumber}
                      onChange={e => setNewBook({ ...newBook, volumeNumber: parseInt(e.target.value, 10) || 1 })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E1E1E] border border-black/10"
                    />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Toplam Cilt Sayısı</label>
                    <input 
                      type="number"
                      min={1}
                      value={newBook.totalVolumes}
                      onChange={e => setNewBook({ ...newBook, totalVolumes: parseInt(e.target.value, 10) || 1 })}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E1E1E] border border-black/10"
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 rounded-xl font-semibold bg-[#F4ECE0] dark:bg-[#2E2427] text-[#5B4540] dark:text-[#EAD8C9] hover:bg-[#EAE0D0]"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl font-semibold bg-[#742C3C] text-white hover:bg-[#5B2331]"
                >
                  Kütüphaneye Ekle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COVER MANAGER MODAL */}
      <CoverManagerModal 
        isOpen={showCoverManager}
        waitingCoverIds={booksWithoutRealCovers} 
        onClose={() => setShowCoverManager(false)} 
      />


    </div>
  );
};
