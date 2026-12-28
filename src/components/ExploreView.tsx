import React, { useState, useMemo } from 'react';
import { 
  Compass, Search, Filter, BookPlus, UserCheck, Feather, GraduationCap, 
  ChevronRight, ChevronDown, Check, Sparkles, BookOpen, User, Copy, Quote, Heart, ArrowRight, Library, Volume2, Calendar, Award, CheckCircle2, Play, Download, X, RefreshCw, Plus, Trash2 
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CatalogBook, Poet, Poem, UserBook } from '../types';
import { 
  MAIN_CATEGORIES, 
  generateFull1024Catalog, 
  FULL_FOUR_YEAR_CURRICULUM, 
  CurriculumMonthData, 
  CurriculumWeeklyBook 
} from '../data/catalogData';

import { getFull256PoetryCollection } from '../data/poetryData';
import { QuranSection } from './QuranSection';
import { BookCoverImage } from './BookCoverImage';
import { notifyAppToast } from '../lib/appToast';

// Avatar component with graceful fallback to initials badge
const PoetAvatar: React.FC<{ name: string; portraitUrl?: string }> = ({ name, portraitUrl }) => {
  const [imgError, setImgError] = useState(false);

  if (!portraitUrl || imgError) {
    const initials = name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
    return (
      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#742C3C] to-[#4B1E2B] text-[#84A0C4] border-2 border-[#84A0C4] flex items-center justify-center font-bold text-sm shrink-0 shadow-sm">
        {initials}
      </div>
    );
  }

  return (
    <img 
      src={portraitUrl} 
      alt={name} 
      onError={() => setImgError(true)}
      className="w-12 h-12 rounded-full object-cover border-2 border-[#84A0C4] shrink-0 shadow-sm"
      referrerPolicy="no-referrer"
    />
  );
};

// Sekmeye her girişte yeniden üretilmemesi için bir kez hazırlanır.
let catalogCache: ReturnType<typeof generateFull1024Catalog> | undefined;
let poetryCache: ReturnType<typeof getFull256PoetryCollection> | undefined;
const curriculumTitles = new Set(FULL_FOUR_YEAR_CURRICULUM.flatMap(year =>
  year.months.flatMap(month => month.weeklyBooks.map(wb => wb.title.toLowerCase()))));

export const ExploreView: React.FC = () => {
  const { 
    userBooks, 
    addBookToLibrary, 
    deleteBookFromLibrary, 
    addQuotation, 
    setActiveBookForReader, 
    setSelectedBookForDetail,
    exploreSubTab, 
    setExploreSubTab 
  } = useApp();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [currentPageNum, setCurrentPageNum] = useState<number>(1);
  const itemsPerPage = 24;

  // Selected Detail States
  const [selectedPoet, setSelectedPoet] = useState<Poet | null>(null);
  const [selectedPoem, setSelectedPoem] = useState<{ poem: Poem; poetName: string } | null>(null);
  const [addedSuccessBookId, setAddedSuccessBookId] = useState<string | null>(null);
  const [confirmRemoveYear, setConfirmRemoveYear] = useState<number | null>(null);

  // Accordion Expand/Collapse States for 4-Year Curriculum (Year -> Month -> Week)
  const [expandedYears, setExpandedYears] = useState<number[]>([]); // Keep the annual curriculum collapsed until the user opens it.
  const [expandedMonths, setExpandedMonths] = useState<string[]>([]);
  const [expandedWeeks, setExpandedWeeks] = useState<string[]>([]);

  // Load 1024 works catalog lazily
  const fullCatalog = useMemo(() => (catalogCache ??= generateFull1024Catalog()), []);

  // Load 256 poems collection
  const fullPoetryCollection = useMemo(() => (poetryCache ??= getFull256PoetryCollection()), []);

  // Count total poems
  const totalPoemsCount = useMemo(() => {
    return fullPoetryCollection.reduce((acc, poet) => acc + poet.poems.length, 0);
  }, [fullPoetryCollection]);

  // Filter Catalog
  const filteredCatalog = useMemo(() => {
    return fullCatalog.filter(book => {
      if (selectedCategory !== 'all' && book.category !== selectedCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          book.title.toLowerCase().includes(q) ||
          book.author.toLowerCase().includes(q) ||
          book.description.toLowerCase().includes(q) ||
          book.subCategory.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [fullCatalog, selectedCategory, searchQuery]);

  // Paginated catalog slice
  const totalPagesCount = Math.ceil(filteredCatalog.length / itemsPerPage);
  const paginatedCatalog = useMemo(() => {
    const start = (currentPageNum - 1) * itemsPerPage;
    return filteredCatalog.slice(start, start + itemsPerPage);
  }, [filteredCatalog, currentPageNum]);

  // Accordion Toggles
  const toggleYearAccordion = (yearNum: number) => {
    if (expandedYears.includes(yearNum)) {
      setExpandedYears(expandedYears.filter(y => y !== yearNum));
    } else {
      setExpandedYears([...expandedYears, yearNum]);
    }
  };

  const toggleMonthAccordion = (monthKey: string) => {
    if (expandedMonths.includes(monthKey)) {
      setExpandedMonths(expandedMonths.filter(m => m !== monthKey));
    } else {
      setExpandedMonths([...expandedMonths, monthKey]);
    }
  };

  const toggleWeekAccordion = (weekKey: string) => {
    if (expandedWeeks.includes(weekKey)) {
      setExpandedWeeks(expandedWeeks.filter(w => w !== weekKey));
    } else {
      setExpandedWeeks([...expandedWeeks, weekKey]);
    }
  };

  const handleOpenBookDetail = (catBook: CatalogBook | CurriculumWeeklyBook) => {
    const existing = userBooks.find(b => b.title.toLowerCase().trim() === catBook.title.toLowerCase().trim());
    if (existing) {
      setSelectedBookForDetail(existing);
    } else {
      const catSubCat = 'subCategory' in catBook ? catBook.subCategory : '';
      const bookToAdd: UserBook = {
        id: `ub-${Date.now()}`,
        title: catBook.title,
        author: catBook.author,
        category: catBook.category,
        subCategory: catSubCat || '',
        publisher: 'Klasik Yayınları',
        totalPages: catBook.totalPages || 280,
        currentPage: 0,
        coverUrl: catBook.coverUrl,
        description: catBook.description,
        status: 'reading',
        isMultiVolume: catBook.isMultiVolume,
        volumeNumber: (catBook as CurriculumWeeklyBook).volumeNumber || 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      addBookToLibrary(bookToAdd);
      setSelectedBookForDetail(bookToAdd);
    }
  };

  const handleToggleCurriculumBook = (catBook: CatalogBook | CurriculumWeeklyBook) => {
    const existing = userBooks.find(b => b.title.toLowerCase() === catBook.title.toLowerCase());
    
    addBookToLibrary({
      title: catBook.title,
      author: catBook.author,
      category: catBook.category,
      publisher: 'Klasik Yayınları',
      totalPages: catBook.totalPages || 280,
      currentPage: existing ? existing.currentPage : 0,
      coverUrl: catBook.coverUrl,
      description: catBook.description,
      status: existing ? existing.status : 'reading',
      isMultiVolume: catBook.isMultiVolume,
      volumeNumber: (catBook as CurriculumWeeklyBook).volumeNumber || 1
    });
    
    setAddedSuccessBookId(catBook.title);
    setTimeout(() => setAddedSuccessBookId(null), 2500);
  };

  const handleToggleCatalogBookInLibrary = (catBook: CatalogBook | CurriculumWeeklyBook, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const existing = userBooks.find(b => b.title.toLowerCase().trim() === catBook.title.toLowerCase().trim());

    if (existing) {
      // Toggle remove from library
      if (!window.confirm(`“${existing.title}” Kaldırılanlar bölümüne taşınsın mı? PDF, kapak ve okuma ilerlemesi saklanır.`)) return;
      deleteBookFromLibrary(existing.id);
    } else {
      // Toggle add to library
      const catSubCat = 'subCategory' in catBook ? catBook.subCategory : undefined;
      addBookToLibrary({
        title: catBook.title,
        author: catBook.author,
        category: catBook.category,
        subCategory: catSubCat,
        publisher: 'Klasik Yayınları',
        totalPages: catBook.totalPages || 280,
        currentPage: 0,
        coverUrl: catBook.coverUrl,
        description: catBook.description,
        status: 'reading',
        isMultiVolume: catBook.isMultiVolume,
        volumeNumber: (catBook as CurriculumWeeklyBook).volumeNumber || 1
      });
    }
  };

  const handleRemoveWholeYear = (yearNumber: number) => {
    const targetYear = FULL_FOUR_YEAR_CURRICULUM.find(y => y.yearNumber === yearNumber);
    if (!targetYear) return;
    const yearTitles = new Set(
      targetYear.months.flatMap(m => m.weeklyBooks.map(wb => wb.title.toLowerCase()))
    );
    const toRemove = userBooks.filter(b => yearTitles.has(b.title.toLowerCase()));
    toRemove.forEach(b => deleteBookFromLibrary(b.id));
  };

  // Calculate overall 4-year curriculum completion stats
  const totalCurriculumBooksCount = FULL_FOUR_YEAR_CURRICULUM.reduce((accYear, year) => {
    return accYear + year.months.reduce((accMonth, month) => accMonth + month.weeklyBooks.length, 0);
  }, 0);

  // Ada göre tek seferlik dizin: her kartta yüzlerce kitabı yeniden taramamak için.
  const libraryByTitle = useMemo(() => {
    const map = new Map<string, (typeof userBooks)[number]>();
    for (const book of userBooks) {
      const key = book.title.toLowerCase().trim();
      if (!map.has(key)) map.set(key, book);
    }
    return map;
  }, [userBooks]);

  const completedCurriculumBooks = useMemo(() => userBooks.filter(
    book => book.status === 'completed' && curriculumTitles.has(book.title.toLowerCase())
  ).length, [userBooks]);

  const curriculumCompletionPercent = Math.round((completedCurriculumBooks / Math.max(1, totalCurriculumBooksCount)) * 100);

  return (
    <div className="min-w-0 space-y-4 pb-12 sm:space-y-6">
      {/* Top Banner Navigation Toggles */}
      <div className="dk-color-hero rounded-[1.4rem] border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 bg-[#FAFCFD] dark:bg-[#181B23] px-4 py-5 sm:p-6 lg:p-8 shadow-[0_3px_14px_#492c240d]">
        <div className="flex flex-col justify-between gap-4 sm:gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#805A37] dark:text-[#E6CA9C] mb-1">
              <Compass className="w-4 h-4" />
              <span>Entelektüel Keşif & İlim Portalı</span>
            </div>
            <h1 className="font-serif-title text-4xl font-bold tracking-tight text-[#512632] sm:text-5xl dark:text-[#F3E1D3]">
              Eser, Kur'an ve Şiir Keşfi
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#735C5F] dark:text-[#C7B1AE]">
              Kur'an-ı Kerim okuma ve tefsir portalı, 1024 eserlik öneri kataloğu ve 40 Yıllık İlim ve İrfan Yolculuğu Müfredatı.
            </p>
          </div>

          {/* Sub Navigation Segmented Control - Responsive Grid Layout */}
          <div className="dk-action-row grid grid-cols-2 sm:grid-cols-4 items-stretch gap-1 p-1 bg-[#FCF6EC] dark:bg-[#2B2125] border border-[#A78254]/25 dark:border-[#B79A63]/25 rounded-xl w-full">
            <button
              onClick={() => setExploreSubTab('curriculum')}
              aria-pressed={exploreSubTab === 'curriculum'} data-color="blue"
              className={`min-h-11 min-w-0 px-1 py-2 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] ${
                exploreSubTab === 'curriculum'
                  ? 'bg-[#6B2735] text-white'
                  : 'text-[#512632] hover:bg-[#E1E9F5] dark:text-[#D8E3F2] dark:hover:bg-[#282D39]'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">İlim Yolculuğum</span>
            </button>

            <button
              onClick={() => setExploreSubTab('quran')}
              aria-pressed={exploreSubTab === 'quran'} data-color="green"
              className={`dk-quran-explore min-h-11 min-w-0 px-1 py-2 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A78254] ${
                exploreSubTab === 'quran'
                  ? 'bg-[#6B2735] text-white'
                  : 'text-[#512632] hover:bg-[#F3E7D5] dark:text-[#F0DFD0] dark:hover:bg-[#38292F]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">Kur'an-ı Kerim</span>
            </button>

            <button
              onClick={() => setExploreSubTab('catalog')}
              aria-pressed={exploreSubTab === 'catalog'} data-color="rose"
              className={`min-h-11 min-w-0 px-1 py-2 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A78254] ${
                exploreSubTab === 'catalog'
                  ? 'bg-[#6B2735] text-white'
                  : 'text-[#512632] hover:bg-[#E1E9F5] dark:text-[#D8E3F2] dark:hover:bg-[#282D39]'
              }`}
            >
              <Library className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">1024 Kataloğu</span>
            </button>

            <button
              onClick={() => setExploreSubTab('poets')}
              aria-pressed={exploreSubTab === 'poets'} data-color="gold"
              className={`min-h-11 min-w-0 px-1 py-2 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] ${
                exploreSubTab === 'poets'
                  ? 'bg-[#6B2735] text-white'
                  : 'text-[#512632] hover:bg-[#E1E9F5] dark:text-[#D8E3F2] dark:hover:bg-[#282D39]'
              }`}
            >
              <Feather className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">{totalPoemsCount} Şiir</span>
            </button>
          </div>
        </div>
      </div>

      {/* 1. CURRICULUM VIEW (İlim Yolculuğum - Accordion) */}
      {exploreSubTab === 'curriculum' && (
        <div className="space-y-6">
          <div className="bg-[#FAFCFD] dark:bg-[#181B23] rounded-[1.4rem] p-4 sm:p-6 lg:p-8 shadow-sm border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 pb-6">
              <div>
                <h2 className="font-serif-title font-bold text-xl md:text-2xl text-[#742C3C] dark:text-[#BAD0EC] flex items-center gap-2">
                  <GraduationCap className="w-6 h-6 text-[#416491] dark:text-[#BAD0EC]" />
                  <span>İlim Yolculuğum (40 Yıllık Okuma Müfredatı)</span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Klasik ve modern ilim hayatının temel taşlarını kapsayan 40 Yıllık (1024 Eser) sistematik okuma müfredatı ve ilim rehberi.
                </p>
              </div>

              {/* Progress Summary Card */}
              <div className="bg-[#F4F7FB] dark:bg-[#20242D] p-4 rounded-2xl border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 flex items-center gap-4 shrink-0">
                <div className="w-12 h-12 rounded-xl bg-[#742C3C] text-white flex items-center justify-center font-bold text-sm shadow-md">
                  %{curriculumCompletionPercent}
                </div>
                <div>
                  <span className="text-[11px] uppercase font-bold text-[#416491] dark:text-[#BAD0EC] tracking-wider block">Müfredat İlerlemesi</span>
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {completedCurriculumBooks} / {totalCurriculumBooksCount} Eser Tamamlandı
                  </span>
                </div>
              </div>
            </div>

            {/* Hierarchical Accordion View */}
            <div className="space-y-4">
              {FULL_FOUR_YEAR_CURRICULUM.map(year => {
                const isYearOpen = expandedYears.includes(year.yearNumber);
                return (
                  <div 
                    key={year.yearNumber}
                    className="dk-curriculum-year border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 rounded-2xl overflow-hidden bg-[#F3F6FA]/50 dark:bg-[#141414]/50 transition-all"
                  >
                    {/* Year Accordion Header */}
                    <div className="dk-curriculum-year-trigger w-full p-4 md:p-5 flex items-center justify-between bg-[#FAFCFD] dark:bg-[#181B23] hover:bg-[#F3F6FA] dark:hover:bg-[#181818] transition-colors">
                      <div 
                        onClick={() => toggleYearAccordion(year.yearNumber)}
                        className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
                      >
                        <div className="w-9 h-9 rounded-xl bg-[#742C3C] text-white flex items-center justify-center font-bold text-xs shrink-0">
                          {year.yearNumber}. Yıl
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-serif-title font-bold text-base md:text-lg text-slate-900 dark:text-slate-100 truncate">
                            {year.title}
                          </h3>
                          <p className="text-xs text-[#735C5F] dark:text-[#C7B1AE] line-clamp-1">{year.description}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 shrink-0">
                        {/* 1-Click Clear / Add Entire Year */}
                        {(() => {
                          const yearBooks = year.months.flatMap(m => m.weeklyBooks);
                          const addedCount = yearBooks.filter(wb => libraryByTitle.has(wb.title.toLowerCase().trim())).length;
                          const hasAny = addedCount > 0;
                          const isConfirming = confirmRemoveYear === year.yearNumber;

                          return (
                            <div className="dk-action-row flex items-center gap-1.5">
                              {hasAny && !isConfirming && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmRemoveYear(year.yearNumber);
                                  }}
                                  className="min-h-10 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-[11px] font-bold border border-rose-500/25 transition-colors flex items-center gap-1 cursor-pointer"
                                  title="Tüm Yılı Kütüphaneden Çıkar"
                                >
                                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>Kaldır</span>
                                </button>
                              )}

                              {hasAny && isConfirming && (
                                <>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoveWholeYear(year.yearNumber);
                                      setConfirmRemoveYear(null);
                                      notifyAppToast(`${year.yearNumber}. yıl eserleri kütüphaneden kaldırıldı.`, 'info');
                                    }}
                                    className="min-h-10 px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold transition-colors cursor-pointer"
                                  >
                                    Onayla ({addedCount})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setConfirmRemoveYear(null);
                                    }}
                                    className="min-h-10 px-2.5 py-1.5 rounded-lg border border-[#6C8BB2]/30 text-[11px] font-semibold text-[#5E4A45] dark:text-[#D0DCED] cursor-pointer"
                                  >
                                    İptal
                                  </button>
                                </>
                              )}
                              
                              {!isConfirming && (
                                <button
                                  type="button"
                                  data-action-color="red"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    yearBooks.forEach(wb => {
                                      addBookToLibrary({
                                        title: wb.title,
                                        author: wb.author,
                                        category: wb.category,
                                        publisher: 'Klasik Yayınları',
                                        totalPages: wb.totalPages || 280,
                                        currentPage: 0,
                                        coverUrl: wb.coverUrl,
                                        description: wb.description,
                                        status: 'reading',
                                        isMultiVolume: wb.isMultiVolume,
                                        volumeNumber: wb.volumeNumber || 1
                                      });
                                    });
                                    notifyAppToast(`${year.yearNumber}. yılın tüm eserleri kütüphanenize eklendi.`);
                                  }}
                                  className="min-h-10 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors flex items-center gap-1 shadow-xs cursor-pointer"
                                  title="Tüm Yılın Eserlerini Kütüphaneme Toplu Ekle / Güncelle"
                                >
                                  {hasAny ? <RefreshCw className="w-3.5 h-3.5 shrink-0" /> : <Plus className="w-3.5 h-3.5 shrink-0" />}
                                  <span>{hasAny ? 'Güncelle' : 'Yılı Ekle'}</span>
                                </button>
                              )}
                            </div>
                          );
                        })()}

                        <span className="text-xs font-semibold text-[#416491] dark:text-[#BAD0EC] hidden md:inline">
                          {year.months.length} Ay / {year.months.reduce((a, m) => a + m.weeklyBooks.length, 0)} Eser
                        </span>
                        <div 
                          onClick={() => toggleYearAccordion(year.yearNumber)}
                          className="cursor-pointer p-1"
                        >
                          {isYearOpen ? <ChevronDown className="w-5 h-5 text-[#866D65] dark:text-[#C7B1AE]" /> : <ChevronRight className="w-5 h-5 text-[#866D65] dark:text-[#C7B1AE]" />}
                        </div>
                      </div>
                    </div>

                    {/* Year Content (Months Accordion) */}
                    {isYearOpen && (
                      <div className="p-4 space-y-3 border-t border-[#6C8BB2]/25 dark:border-[#84A0C4]/25">
                        {year.months.map(month => {
                          const monthKey = `${year.yearNumber}-${month.monthNumber}`;
                          const isMonthOpen = expandedMonths.includes(monthKey);
                          return (
                            <div 
                              key={monthKey}
                              className="dk-curriculum-month border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 rounded-xl bg-white dark:bg-[#1A1A1A] overflow-hidden"
                            >
                              {/* Month Accordion Header */}
                              <button
                                onClick={() => toggleMonthAccordion(monthKey)}
                                className="dk-curriculum-month-trigger w-full p-3 md:p-4 flex items-center justify-between hover:bg-[#F3F6FA] dark:hover:bg-[#222222] transition-colors text-left"
                              >
                                <div className="flex items-center gap-2.5">
                                  <Calendar className="w-4 h-4 text-[#416491] dark:text-[#BAD0EC]" />
                                  <div>
                                    <h4 className="font-serif-title font-bold text-sm text-slate-800 dark:text-slate-200">
                                      {month.monthTitle}
                                    </h4>
                                    <p className="text-[11px] text-[#735C5F] dark:text-[#C7B1AE]">Müellif: <strong>{month.authorName}</strong> · {month.authorBio}</p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] text-[#866D65] dark:text-[#C7B1AE] font-medium">
                                    {month.weeklyBooks.length} Hafta
                                  </span>
                                  {isMonthOpen ? <ChevronDown className="w-4 h-4 text-[#866D65] dark:text-[#C7B1AE]" /> : <ChevronRight className="w-4 h-4 text-[#866D65] dark:text-[#C7B1AE]" />}
                                </div>
                              </button>

                              {/* Month Content (Weekly Books List) */}
                              {isMonthOpen && (
                                <div className="dk-curriculum-week-grid p-3 md:p-4 bg-[#F3F6FA]/60 dark:bg-[#141414]/60 border-t border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 grid grid-cols-1 md:grid-cols-2 gap-3">
                                  {month.weeklyBooks.map(wb => {
                                    const inUserLib = userBooks.some(b => b.title.toLowerCase() === wb.title.toLowerCase());
                                    const userBookObj = libraryByTitle.get(wb.title.toLowerCase().trim());
                                    const isCompleted = userBookObj?.status === 'completed';

                                    return (
                                      <div 
                                        key={wb.weekNumber}
                                        onClick={() => handleOpenBookDetail(wb)}
                                        className="dk-curriculum-book bg-[#FAFCFD] dark:bg-[#181B23] h-full p-3.5 rounded-xl border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 flex gap-3 items-center justify-between shadow-xs hover:border-[#84A0C4]/50 cursor-pointer transition-all group"
                                      >
                                        <div className="flex gap-3 items-start min-w-0 flex-1">
                                          <div className="relative w-12 h-16 rounded-md overflow-hidden bg-slate-200 shrink-0 book-shadow">
                                            <BookCoverImage
                                              src={wb.coverUrl}
                                              alt={wb.title}
                                              title={wb.title}
                                              author={wb.author}
                                              category={wb.category}
                                              compact
                                            />
                                          </div>
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#416491] dark:text-[#BAD0EC]">
                                              <span>{wb.plannedDate}</span>
                                              <span className="truncate">· {wb.category}</span>
                                            </div>
                                            <h5 className="font-serif-title font-bold text-sm text-slate-900 dark:text-slate-100 line-clamp-2 group-hover:text-[#742C3C] dark:group-hover:text-[#BAD0EC] transition-colors">
                                              {wb.title}
                                            </h5>
                                            <p className="text-[11px] text-[#735C5F] dark:text-[#C7B1AE] truncate">{wb.author}</p>
                                            <p className="text-[11px] text-[#866D65] dark:text-[#C7B1AE] line-clamp-1 mt-1">{wb.description}</p>
                                          </div>
                                        </div>

                                        <div className="flex items-center shrink-0" onClick={e => e.stopPropagation()}>
                                          <button
                                            type="button"
                                            onClick={(e) => handleToggleCatalogBookInLibrary(wb, e)}
                                            className={`size-10 flex items-center justify-center rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                                              isCompleted
                                                ? 'bg-sky-500/15 text-blue-700 dark:text-sky-300 border border-sky-500/30'
                                                : inUserLib
                                                ? 'bg-sky-500/15 text-blue-700 dark:text-sky-300 hover:bg-rose-500/20 hover:text-rose-700 border border-sky-500/30'
                                                : 'bg-[#742C3C] text-white hover:bg-[#4B1E2B]'
                                            }`}
                                            aria-label={inUserLib ? 'Kütüphaneden Çıkar' : 'Kütüphaneye Ekle'}
                                            title={inUserLib ? 'Tıklayarak Kütüphaneden Çıkar' : 'Kütüphaneye Ekle'}
                                          >
                                            {isCompleted ? (
                                              <CheckCircle2 className="w-4 h-4" />
                                            ) : inUserLib ? (
                                              <Check className="w-4 h-4" />
                                            ) : (
                                              <BookPlus className="w-4 h-4" />
                                            )}
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. QURAN SECTION (Kur'an-ı Kerim Portal & Meal) */}
      {exploreSubTab === 'quran' && (
        <QuranSection />
      )}

      {/* 3. CATALOG VIEW (1024 Eser) */}
      {exploreSubTab === 'catalog' && (
        <div className="space-y-6">
          <div className="bg-[#FFFBF4] dark:bg-[#21191C] rounded-3xl p-4 md:p-6 shadow-sm border border-[#A78254]/25 dark:border-[#B79A63]/25 space-y-4">
            {/* Search and Category Filters */}
            <div className="flex flex-col md:flex-row gap-3">
              <div className="flex-1 relative">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#866D65] dark:text-[#C7B1AE]" />
                <input 
                  type="text"
                  placeholder="1024 eser içinde kitap adı, yazar veya konu ara..."
                  value={searchQuery}
                  onChange={e => {
                    setSearchQuery(e.target.value);
                    setCurrentPageNum(1);
                  }}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F4F7FB] dark:bg-[#20242D] border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 text-xs focus:outline-none focus:ring-1 focus:ring-[#742C3C]"
                />
              </div>

              <select
                value={selectedCategory}
                onChange={e => {
                  setSelectedCategory(e.target.value);
                  setCurrentPageNum(1);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#F4F7FB] dark:bg-[#20242D] border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 text-xs font-semibold focus:outline-none"
              >
                <option value="all">Tüm Kategoriler ({fullCatalog.length} Eser)</option>
                {MAIN_CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {/* Results Header */}
            <div className="flex justify-between items-center text-xs text-[#735C5F] dark:text-[#C7B1AE] pt-1">
              <span>Toplam <strong>{filteredCatalog.length}</strong> eser listeleniyor (Sayfa {currentPageNum} / {totalPagesCount || 1})</span>
              {selectedCategory !== 'all' && <span className="font-bold text-[#742C3C] dark:text-[#BAD0EC]">{selectedCategory}</span>}
            </div>

            {/* Catalog Grid - Library Shelf Sized Cards with Aligned Footers */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-4 pt-2 items-stretch">
              {paginatedCatalog.map(catBook => {
                const existing = libraryByTitle.get(catBook.title.toLowerCase().trim());
                const inLib = Boolean(existing);
                return (
                  <div 
                    key={catBook.id}
                    onClick={() => handleOpenBookDetail(catBook)}
                    className="group [content-visibility:auto] [contain-intrinsic-size:auto_420px] flex h-full min-w-0 flex-col rounded-xl border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 bg-[#F4F7FB] dark:bg-[#20242D] p-1.5 sm:p-2 cursor-pointer hover:border-[#6C8BB2]/50 dark:hover:border-[#84A0C4]/50 transition-colors"
                  >
                    {/* Visual 3D Book Cover matching LibraryView */}
                    <div className="w-full aspect-[2/3] rounded-md overflow-hidden relative shrink-0">
                      <BookCoverImage 
                        src={catBook.coverUrl} 
                        alt={catBook.title}
                        title={catBook.title}
                        author={catBook.author}
                        category={catBook.category}
                        isMultiVolume={catBook.isMultiVolume}
                      />
                      
                      {/* In Library Checkmark Indicator */}
                      {inLib && (
                        <div className="absolute top-2 right-2 p-1 rounded-full bg-[#245390] text-white shadow-sm z-20" title="Kütüphanenizde Mevcut">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}

                    </div>

                    {/* Book Metadata & Title + Bottom-Pinned Proportional Button */}
                    <div className="flex-1 w-full mt-2.5 flex flex-col justify-between gap-2 text-left">
                      <div className="space-y-1 min-w-0">
                        <h4 className="font-serif-title font-bold text-sm text-slate-900 dark:text-slate-100 leading-snug min-h-[2.6em] line-clamp-2 group-hover:text-[#742C3C] dark:group-hover:text-[#BAD0EC] transition-colors">
                          {catBook.title}
                        </h4>
                        <p className="text-[11px] text-[#735C5F] dark:text-[#C7B1AE] truncate min-h-[1.25em]">
                          {catBook.author}
                        </p>
                        <p className="truncate text-[11px] font-semibold text-[#742C3C] dark:text-[#E8BED5]">{catBook.category}</p>
                      </div>

                      {/* Add/Remove Toggle Button */}
                      <div className="pt-0.5" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => handleToggleCatalogBookInLibrary(catBook, e)}
                          className={`w-full min-h-11 py-1.5 px-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs cursor-pointer ${
                            inLib
                              ? 'bg-[#EFF2F8] text-[#245390] hover:bg-rose-500/15 hover:text-rose-800 border border-[#C2CEDF] dark:bg-[#212B38] dark:text-[#B6CAE5] dark:border-[#475B75] dark:hover:bg-rose-950/50 dark:hover:text-rose-200'
                              : 'bg-[#742C3C] text-white hover:bg-[#5B2331] border border-[#964154]'
                          }`}
                          title={inLib ? 'Tıklayarak Kütüphaneden Çıkar' : 'Kütüphaneme Ekle'}
                        >
                          {inLib ? (
                            <>
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">Kütüphanemde</span>
                            </>
                          ) : (
                            <>
                              <BookPlus className="w-3.5 h-3.5 text-[#D9E5F6] shrink-0" />
                              <span className="sm:hidden">Ekle</span><span className="hidden sm:inline whitespace-nowrap">Kütüphaneme Ekle</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Controls */}
            {totalPagesCount > 1 && (
              <div className="flex justify-center items-center gap-2.5 pt-6">
                <button
                  type="button"
                  data-action-color="blue"
                  onClick={() => setCurrentPageNum(prev => Math.max(1, prev - 1))}
                  disabled={currentPageNum <= 1}
                  className="min-w-[88px] min-h-10 px-3.5 py-1.5 rounded-xl text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Önceki
                </button>

                <span className="text-xs font-semibold tabular-nums px-3 py-1.5 min-w-[100px] text-center">
                  Sayfa {currentPageNum} / {totalPagesCount}
                </span>

                <button
                  type="button"
                  data-action-color="blue"
                  onClick={() => setCurrentPageNum(prev => Math.min(totalPagesCount, prev + 1))}
                  disabled={currentPageNum >= totalPagesCount}
                  className="min-w-[88px] min-h-10 px-3.5 py-1.5 rounded-xl text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Sonraki
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. POETRY ARCHIVE (256 Şiir) */}
      {exploreSubTab === 'poets' && (
        <div className="space-y-6">
          <div className="bg-[#FAFCFD] dark:bg-[#181B23] rounded-[1.4rem] p-4 sm:p-6 shadow-sm border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 pb-4">
              <div>
                <h2 className="font-serif-title font-bold text-xl md:text-2xl text-[#742C3C] dark:text-[#BAD0EC] flex items-center gap-2">
                  <Feather className="w-6 h-6 text-[#416491] dark:text-[#BAD0EC]" />
                  <span>Edebiyat ve Şiir Arşivi ({totalPoemsCount} Şiir & {fullPoetryCollection.length} Şair)</span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Klasik divan, tasavvuf, millî edebiyat, İkinci Yeni ve dünya edebiyatından {totalPoemsCount} şiir. Şiirleri okuyabilir, kopyalayabilir ve alıntılarına ekleyebilirsin.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {fullPoetryCollection.map(poet => (
                <div key={poet.id} className="p-4 rounded-2xl bg-[#F4F7FB] dark:bg-[#20242D] border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 space-y-3 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <PoetAvatar name={poet.name} portraitUrl={poet.portraitUrl} />
                      <div>
                        <h4 className="font-serif-title font-bold text-sm text-slate-900 dark:text-slate-100">{poet.name}</h4>
                        <p className="text-[11px] font-semibold text-[#416491] dark:text-[#BAD0EC]">{poet.period}</p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {poet.bio}
                    </p>

                    <div className="space-y-1 pt-2 border-t border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 max-h-48 overflow-y-auto">
                      {poet.poems.map(p => (
                        <button
                          key={p.id}
                          onClick={() => setSelectedPoem({ poem: p, poetName: poet.name })}
                          className="w-full text-left p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 text-xs font-serif-title font-semibold flex items-center justify-between group"
                        >
                          <span className="truncate group-hover:text-[#742C3C] dark:group-hover:text-[#BAD0EC]">{p.title}</span>
                          <ChevronRight className="w-3.5 h-3.5 text-[#866D65] dark:text-[#C7B1AE] shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* POEM MODAL VIEW */}
      {selectedPoem && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-[#FAFCFD] dark:bg-[#181B23] rounded-[1.4rem] p-4 sm:p-6 lg:p-8 max-w-lg w-full max-h-[90dvh] overflow-y-auto shadow-lg border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 animate-in zoom-in-95 duration-150 my-auto">
            <div className="flex justify-between items-center mb-4 border-b border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 pb-3">
              <div>
                <h3 className="font-serif-title font-bold text-xl text-[#742C3C] dark:text-[#BAD0EC]">
                  {selectedPoem.poem.title}
                </h3>
                <p className="text-xs font-semibold text-[#735C5F] dark:text-[#C7B1AE]">— {selectedPoem.poetName}</p>
              </div>
              <button 
                onClick={() => setSelectedPoem(null)} 
                className="p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#735C5F] dark:text-[#C7B1AE]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="dk-poem-reading p-6 rounded-2xl font-serif-title text-base whitespace-pre-line leading-relaxed max-h-80 overflow-y-auto border">
              {selectedPoem.poem.content}
            </div>

            <div className="dk-action-row grid grid-cols-2 gap-2.5 pt-4">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(`${selectedPoem.poem.title}\n\n${selectedPoem.poem.content}\n\n- ${selectedPoem.poetName}`);
                  notifyAppToast('Şiir panoya kopyalandı.');
                }} data-action-color="blue"
                className="min-h-11 px-3 rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Kopyala</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  addQuotation(selectedPoem.poem.content, 1, `Şiir: ${selectedPoem.poem.title}`, 'poet-archive', selectedPoem.poem.title, selectedPoem.poetName);
                  setSelectedPoem(null);
                  notifyAppToast('Şiir alıntılarınıza eklendi.');
                }} data-action-color="red"
                className="min-h-11 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Quote className="w-3.5 h-3.5" />
                <span>Alıntıya Kaydet</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
