import React, { useState } from 'react';
import { 
  BookOpen, Target, Calendar as CalendarIcon, Award, TrendingUp, Flame, 
  ChevronRight, Plus, Play, Edit3, CheckCircle2, Layers, Compass, RefreshCw, Star, Sparkles,
  Quote, Copy, Check, X
} from 'lucide-react';
import { findSameBook } from '../lib/bookIdentity';
import { previewBook } from '../lib/previewBook';
import { useApp } from '../context/AppContext';
import { ReadingSession, UserBook } from '../types';
import { BookCoverImage } from './BookCoverImage';
import { SmartBookRecommendations } from './SmartBookRecommendations';
import { getWisdomDateLabel } from '../data/dailyWisdomData';
import { useDailyWisdom } from '../data/useDailyWisdom';
import { isBookMissingCover } from '../lib/coverFetcher';
import { isTemporaryBookCover } from '../lib/temporaryBookCovers';

interface FeaturedAuthor {
  id: string;
  name: string;
  title: string;
  avatarUrl: string;
  bio: string;
  quote: string;
  topBooks: {
    title: string;
    category: string;
    coverUrl: string;
    description: string;
    totalPages: number;
    isMultiVolume?: boolean;
    volumeNumber?: number;
  }[];
}

const FEATURED_AUTHORS: FeaturedAuthor[] = [
  {
    id: 'tanpinar',
    name: 'Ahmet Hamdi Tanpınar',
    title: 'Türk Edebiyatı ve Doğu-Batı Sentezinin Şairi',
    avatarUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?q=80&w=300&auto=format&fit=crop',
    bio: 'Şiir, roman, deneme ve edebiyat tarihi alanlarında Türkçe edebiyatın en derin zihinlerinden biridir.',
    quote: 'Ne içindeyim zamanın, ne de büsbütün dışında...',
    topBooks: [
      {
        title: 'Saatleri Ayarlama Enstitüsü',
        category: 'Edebiyat',
        coverUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?q=80&w=600&auto=format&fit=crop',
        description: 'Doğu ve Batı medeniyetleri arasındaki bocalayan insan tipimizi mizahi ve derin bir üslupla tahlil eden roman.',
        totalPages: 382
      },
      {
        title: 'Huzur',
        category: 'Edebiyat',
        coverUrl: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?q=80&w=600&auto=format&fit=crop',
        description: 'İstanbul medeniyeti, musiki, estetik ve Mümtaz ile Nuran aşkının etrafında şekillenen klasik roman.',
        totalPages: 420
      },
      {
        title: 'Beş Şehir',
        category: 'Kültür, Sanat ve Medeniyet',
        coverUrl: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?q=80&w=600&auto=format&fit=crop',
        description: 'Ankara, Erzurum, Konya, Bursa ve İstanbul üzerinden bir medeniyet ve şehir muhasebesi.',
        totalPages: 240
      },
      {
        title: 'Sahnenin Dışındakiler',
        category: 'Edebiyat',
        coverUrl: 'https://images.unsplash.com/photo-1461360370896-922624d12aa1?q=80&w=600&auto=format&fit=crop',
        description: 'Milli Mücadele yıllarında İstanbul zihniyet yapısını ve aydın krizini ele alan eser.',
        totalPages: 310
      }
    ]
  },
  {
    id: 'necip-fazil',
    name: 'Necip Fazıl Kısakürek',
    title: 'Üstat ve Mistik Şiirin Zirvesi',
    avatarUrl: 'https://images.unsplash.com/photo-1474939557548-f842486be195?q=80&w=300&auto=format&fit=crop',
    bio: 'Şiiri, fikir dünyası, tiyatro eserleri ve aksiyon dolu hayatıyla 20. yüzyılın çilekeş mütefekkiri.',
    quote: 'Sonsuzluk kervanı, peşinizde ben varım!',
    topBooks: [
      {
        title: 'Çile',
        category: 'Şiir',
        coverUrl: 'https://images.unsplash.com/photo-1474939557548-f842486be195?q=80&w=600&auto=format&fit=crop',
        description: 'Üstadın bütün şiirlerini ve Şiirlerim ile Sanatım tahlilini içeren dev abide eser.',
        totalPages: 512
      },
      {
        title: 'İdeolocya Örgüsü',
        category: 'Felsefe',
        coverUrl: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?q=80&w=600&auto=format&fit=crop',
        description: 'Büyük Doğu mimarisinin esaslarını teferruatıyla ortaya koyan fikir eseri.',
        totalPages: 390
      },
      {
        title: 'Bir Adam Yaratmak',
        category: 'Edebiyat',
        coverUrl: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?q=80&w=600&auto=format&fit=crop',
        description: 'Varoluş, zihin cinneti ve yaratma tutkusu üzerine Türk tiyatrosunun başyapıt piyesi.',
        totalPages: 160
      },
      {
        title: 'Aynadaki Yalan',
        category: 'Edebiyat',
        coverUrl: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?q=80&w=600&auto=format&fit=crop',
        description: 'Felsefe profesörü Naci Çora\'nın hakikat arayışını ve içsel bunalımlarını anlatan roman.',
        totalPages: 280
      }
    ]
  },
  {
    id: 'sezai-karakoc',
    name: 'Sezai Karakoç',
    title: 'Diriliş Düşüncesinin ve Şiirinin Kurucusu',
    avatarUrl: 'https://images.unsplash.com/photo-1457369804613-52c61a468e7d?q=80&w=300&auto=format&fit=crop',
    bio: 'Şiiri medeniyet tasavvuru ile yoğuran, Diriliş dergisi ve akımıyla nesillere yön vermiş mütefekkir şair.',
    quote: 'Kaderin üstünde bir kader vardır...',
    topBooks: [
      {
        title: 'Monna Rosa & Bütün Şiirleri',
        category: 'Şiir',
        coverUrl: 'https://images.unsplash.com/photo-1474939557548-f842486be195?q=80&w=600&auto=format&fit=crop',
        description: 'Türk şiirinin efsaneleşmiş aşk ve idealizm destanı.',
        totalPages: 320
      },
      {
        title: 'Yitik Cennet',
        category: 'Felsefe',
        coverUrl: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?q=80&w=600&auto=format&fit=crop',
        description: 'Peygamberler tarihi üzerinden insanlığın yükseliş ve düşüş krizlerinin felsefi tahlili.',
        totalPages: 210
      },
      {
        title: 'İnsan ve Sanat',
        category: 'Kültür, Sanat ve Medeniyet',
        coverUrl: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?q=80&w=600&auto=format&fit=crop',
        description: 'Doğunun ve Batının sanat telakkilerini ruh ve madde boyutuyla irdeleyen estetik eseri.',
        totalPages: 180
      },
      {
        title: 'İslamın Dirilişi',
        category: 'Din ve İlahiyat',
        coverUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?q=80&w=600&auto=format&fit=crop',
        description: 'İslam dünyasının zihni ve ameli diriliş yollarını gösteren manifesto niteliğindeki kitap.',
        totalPages: 140
      }
    ]
  },
  {
    id: 'cemil-meric',
    name: 'Cemil Meriç',
    title: 'Fikir Çilesinin ve Kültür Hafızasının Abidesi',
    avatarUrl: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?q=80&w=300&auto=format&fit=crop',
    bio: 'Kütüphanelerin içinde bir ömür tüketen, Türk aydınının Doğu-Batı krizini cesaretle kaleme alan mütefekkir.',
    quote: 'Kamus bir milletin namusudur.',
    topBooks: [
      {
        title: 'Bu Ülke',
        category: 'Kültür, Sanat ve Medeniyet',
        coverUrl: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?q=80&w=600&auto=format&fit=crop',
        description: 'Yerli düşüncenin nirengi noktası; aydın krizleri, kültür ve dil muhasebesi.',
        totalPages: 340
      },
      {
        title: 'Jurnal (1. ve 2. Cilt)',
        category: 'Biyografi ve Hatırat',
        coverUrl: 'https://images.unsplash.com/photo-1516979187457-637abb4f9353?q=80&w=600&auto=format&fit=crop',
        description: 'Üstadın hususi dünyasına, entelektüel fırtınalarına tanıklık eden itiraflar.',
        totalPages: 480
      },
      {
        title: 'Mağara Dışındakiler',
        category: 'Felsefe',
        coverUrl: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?q=80&w=600&auto=format&fit=crop',
        description: 'Aydın sosyolojisi ve Batılılaşma illüzyonlarının eleştirel incelemesi.',
        totalPages: 360
      },
      {
        title: 'Kırk Ambar',
        category: 'Kültür, Sanat ve Medeniyet',
        coverUrl: 'https://images.unsplash.com/photo-1457369804613-52c61a468e7d?q=80&w=600&auto=format&fit=crop',
        description: 'Doğu ve Batı klasiklerinin derinlemesine kültür ve edebiyat hazinesi.',
        totalPages: 450
      }
    ]
  },
  {
    id: 'gazali',
    name: 'İmâm-ı Gazâlî',
    title: 'Hüccetü\'l-İslâm ve Hakikat Arayıcısı',
    avatarUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?q=80&w=300&auto=format&fit=crop',
    bio: 'İslam ilimlerinde fıkıh, kelam, felsefe ve tasavvufu harmanlayarak akıl ile kalbi buluşturan büyük imam.',
    quote: 'İlmin meyvesi tefekkür ve güzel ahlaktır.',
    topBooks: [
      {
        title: 'İhyâu \'Ulûmi\'d-Dîn (1. Cilt)',
        category: 'Din ve İlahiyat',
        coverUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?q=80&w=600&auto=format&fit=crop',
        description: 'İbadetlerin içsel sırları ve ahlaki dönüşümün 4 ciltlik şaheserinin 1. cildi.',
        totalPages: 520,
        isMultiVolume: true,
        volumeNumber: 1
      },
      {
        title: 'El-Munkızu mine\'d-Dalâl',
        category: 'Felsefe',
        coverUrl: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?q=80&w=600&auto=format&fit=crop',
        description: 'Gazâli\'nin kendi entelektüel krizini ve hakikate ulaşma yolculuğunu anlattığı otobiyografi.',
        totalPages: 160
      },
      {
        title: 'Kimyâ-yı Saâdet',
        category: 'Din ve İlahiyat',
        coverUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?q=80&w=600&auto=format&fit=crop',
        description: 'İnsanın kendini bilmesi, Rabbini tanıması ve ebedi saadet ilkeleri.',
        totalPages: 410
      },
      {
        title: 'Tehâfütü\'l-Felâsife',
        category: 'Felsefe',
        coverUrl: 'https://images.unsplash.com/photo-1509228468518-180dd4864904?q=80&w=600&auto=format&fit=crop',
        description: 'Felsefecilerin meşşai tutarsızlıklarına karşı kaleme alınan eleştirel felsefe klasiği.',
        totalPages: 290
      }
    ]
  }
];

export const TodayView: React.FC = () => {
  const { 
    userBooks, 
    userProfile, 
    readingSessions, 
    updateBookProgress, 
    updateBookStatus,
    setActiveBookForReader,
    setActiveTab,
    addBookToLibrary,
    deleteBookFromLibrary,
    quranProgress,
    updateQuranProgress,
    setExploreSubTab,
    setSelectedBookForDetail
  } = useApp();

  const [selectedBookForUpdate, setSelectedBookForUpdate] = useState<UserBook | null>(null);
  const [inputPage, setInputPage] = useState<number>(0);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  
  // Active Featured Author Index state for "Yazarı Değiştir 🔄" feature
  const [authorIndex, setAuthorIndex] = useState<number>(0);
  const [hideFeaturedAuthor, setHideFeaturedAuthor] = useState<boolean>(() => {
    try { return localStorage.getItem('dk_hide_featured_author') === '1'; } catch { return false; }
  });
  const toggleFeaturedAuthorVisibility = (hidden: boolean) => {
    setHideFeaturedAuthor(hidden);
    try { localStorage.setItem('dk_hide_featured_author', hidden ? '1' : '0'); } catch {}
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const activeFeaturedAuthor = FEATURED_AUTHORS[authorIndex % FEATURED_AUTHORS.length];

  const handleNextAuthor = () => {
    setAuthorIndex(prev => (prev + 1) % FEATURED_AUTHORS.length);
  };

  const findLibraryMatch = (book: { title: string; isMultiVolume?: boolean; volumeNumber?: number }, author: string) =>
    findSameBook(userBooks, { ...book, author });

  const resolveRecommendedCover = (recommendedCover: string, existing?: UserBook) => {
    if (existing && !isBookMissingCover(existing) && !isTemporaryBookCover(existing.coverUrl)) {
      return existing.coverUrl;
    }
    return recommendedCover;
  };

  const handleOpenRecommendedBook = (book: { title: string; category: string; coverUrl: string; description: string; totalPages: number; isMultiVolume?: boolean; volumeNumber?: number }, authorName: string) => {
    // Opening a recommendation is a preview action; only the explicit add button
    // may create a library record.
    setSelectedBookForDetail(findLibraryMatch(book, authorName) ?? previewBook({ ...book, author: authorName }));
  };

  const handleToggleRecommendedBook = (book: { title: string; category: string; coverUrl: string; description: string; totalPages: number; isMultiVolume?: boolean; volumeNumber?: number }, authorName: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const existing = findLibraryMatch(book, authorName);

    if (existing) {
      // Remove from library
      if (!window.confirm(`“${existing.title}” Kaldırılanlar bölümüne taşınsın mı? PDF, kapak ve okuma ilerlemesi saklanır.`)) return;
      deleteBookFromLibrary(existing.id);
    } else {
      // Add to library
      addBookToLibrary({
        title: book.title,
        author: authorName,
        category: book.category,
        publisher: 'Klasik Yayınları',
        totalPages: book.totalPages,
        currentPage: 0,
        coverUrl: book.coverUrl,
        description: book.description,
        status: 'want_to_read',
        isMultiVolume: book.isMultiVolume,
        volumeNumber: book.volumeNumber || 1
      });
    }
  };

  // Currently reading books (sorted by most recently updated, then progress)
  const activeBooks = [...userBooks]
    .filter(b => b.status === 'reading')
    .sort((a, b) => {
      const timeDiff = new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
      if (timeDiff !== 0) return timeDiff;
      const progA = (a.currentPage || 0) / Math.max(1, a.totalPages || 1);
      const progB = (b.currentPage || 0) / Math.max(1, b.totalPages || 1);
      return progB - progA;
    });

  const activeSummary = activeBooks.reduce(
    (acc, book) => {
      const safeTotal = Math.max(1, book.totalPages || 1);
      const safeCurrent = Math.min(safeTotal, Math.max(0, book.currentPage || 0));
      acc.current += safeCurrent;
      acc.total += safeTotal;
      return acc;
    },
    { current: 0, total: 0 }
  );
  const overallActiveProgress = activeSummary.total > 0
    ? Math.min(100, Math.max(0, Math.round((activeSummary.current / activeSummary.total) * 100)))
    : 0;

  // Calculate Today's Reading Stats from sessions
  const todaySessions = readingSessions.filter(s => s.date === todayStr);

  const singleVolumePagesToday = todaySessions
    .filter(s => !s.isMultiVolume)
    .reduce((acc, curr) => acc + curr.pagesRead, 0);

  const multiVolumePagesToday = todaySessions
    .filter(s => s.isMultiVolume)
    .reduce((acc, curr) => acc + curr.pagesRead, 0);

  const totalPagesToday = singleVolumePagesToday + multiVolumePagesToday;
  const targetTotal = userProfile.dailyTargetPages || 40;
  const targetSingle = userProfile.singleVolumeTargetPages || 20;
  const targetMulti = userProfile.multiVolumeTargetPages || 20;

  const totalPercentage = Math.min(100, Math.round((totalPagesToday / targetTotal) * 100));
  const singlePercentage = Math.min(100, Math.round((singleVolumePagesToday / targetSingle) * 100));
  const multiPercentage = Math.min(100, Math.round((multiVolumePagesToday / targetMulti) * 100));

  // Group all sessions for the same book and date into one clear daily total.
  const selectedDateSessions = readingSessions.filter(s => s.date === selectedCalendarDate);
  const selectedDateTotalPages = selectedDateSessions.reduce((sum, s) => sum + s.pagesRead, 0);
  const groupedSelectedDateSessions = Array.from(
    selectedDateSessions.reduce((groups, session) => {
      const key = session.bookId || session.bookTitle.trim().toLocaleLowerCase('tr-TR');
      const existing = groups.get(key);
      if (existing) {
        existing.pagesRead += session.pagesRead;
        existing.entryCount += 1;
      } else {
        groups.set(key, { ...session, entryCount: 1 });
      }
      return groups;
    }, new Map<string, ReadingSession & { entryCount: number }>()).values()
  ).sort((a, b) => a.bookTitle.localeCompare(b.bookTitle, 'tr-TR'));

  // Statistics calculation
  const totalCompletedBooks = userBooks.filter(b => b.status === 'completed').length;
  
  // Weekly page calculation (last 7 days)
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const pagesThisWeek = readingSessions
    .filter(s => new Date(s.date) >= weekAgo)
    .reduce((acc, curr) => acc + curr.pagesRead, 0);

  const handleOpenPageUpdateModal = (book: UserBook) => {
    setSelectedBookForUpdate(book);
    setInputPage(Math.max(1, book.currentPage || 1));
  };

  const handleSavePageUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedBookForUpdate) {
      const safePage = Math.max(1, Math.floor(inputPage || 1));
      updateBookProgress(selectedBookForUpdate.id, safePage);
      setSelectedBookForUpdate(null);
    }
  };

  // Past 14 days calendar generator
  const calendarDays = Array.from({ length: 14 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const dStr = d.toISOString().split('T')[0];
    const daySessions = readingSessions.filter(s => s.date === dStr);
    const dayPages = daySessions.reduce((acc, curr) => acc + curr.pagesRead, 0);
    return {
      date: dStr,
      dayNum: d.getDate(),
      dayName: d.toLocaleDateString('tr-TR', { weekday: 'short' }),
      pages: dayPages,
      isToday: dStr === todayStr
    };
  });

  const [isWisdomCopied, setIsWisdomCopied] = useState<boolean>(false);

  const { date: wisdomDate, wisdom: activeWisdom } = useDailyWisdom();

  const handleCopyWisdom = () => {
    const textToCopy = `"${activeWisdom.text}" — ${activeWisdom.source}`;
    navigator.clipboard.writeText(textToCopy);
    setIsWisdomCopied(true);
    setTimeout(() => setIsWisdomCopied(false), 2000);
  };

  return (
    <div className="min-w-0 space-y-4 pb-12 sm:space-y-6">
      {/* Header Banner */}
      <div className="dk-color-hero rounded-[1.4rem] border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 bg-[#FAFCFD] dark:bg-[#181B23] px-4 py-5 sm:p-6 lg:p-8 shadow-[0_3px_14px_#492c240d]">
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#416491] dark:text-[#BAD0EC] mb-1">
              <Flame className="w-4 h-4 fill-current" />
              <span>Günlük Okuma Merkezim</span>
            </div>
            <h1 className="font-serif-title text-4xl font-bold tracking-tight text-[#512632] sm:text-5xl dark:text-[#DBE5F3]">
              Hoş Geldiniz, {userProfile.displayName}
            </h1>
            <p className="mt-2 text-xs sm:text-sm font-medium text-[#36536D] dark:text-[#C8D8E8] tabular-nums">
              {activeBooks.length > 0
                ? `Şu an ${activeBooks.length} kitap okuyorsunuz · Toplam ilerleme %${overallActiveProgress} · Günlük hedef %${totalPercentage}`
                : `Günlük hedef ilerlemesi %${totalPercentage} · Başlamak için kütüphanenizden bir eser seçin`}
            </p>
          </div>

          <div className="dk-action-row grid grid-cols-2 gap-2 w-full md:w-auto shrink-0">
            {/* Elegant Green Quran Direct Access Button */}
            <button
              onClick={() => {
                setExploreSubTab('quran');
                setActiveTab('explore');
              }}
              className="min-h-11 px-3 rounded-lg dk-quran-entry font-semibold text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A78254] flex items-center justify-center gap-2"
              title="Kur'an-ı Kerim Bölümüne Doğrudan Git"
            >
              <BookOpen className="w-4 h-4 text-[#F3DDAD]" />
              <span>Kur'an-ı Kerim</span>
            </button>

            <button 
              onClick={() => setActiveTab('explore')} data-action-color="blue"
              className="min-h-11 px-3 rounded-lg border border-[#A78254]/25 dark:border-[#B79A63]/25 bg-[#FCF6EC] hover:bg-[#F3E7D5] dark:bg-[#2B2125] dark:hover:bg-[#38292F] text-[#512632] dark:text-[#F0DFD0] font-semibold text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A78254] flex items-center justify-center gap-2"
            >
              <Compass className="w-4 h-4" />
              <span>Katalog Keşfi</span>
            </button>
          </div>
        </div>
      </div>

      {/* Active Reading & Daily Target Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Main Compact & Elegant Target Progress */}
        <div data-color="blue" className="dk-color-panel dk-daily-target order-2 lg:order-1 lg:col-span-1 rounded-[1.4rem] p-4 sm:p-5 border flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif-title font-bold text-base flex items-center gap-2">
              <Target className="w-4 h-4 text-[#1C5B83] dark:text-[#B9D9F2]" />
              <span>Günlük Hedef ({targetTotal} Sayfa)</span>
            </h3>
            <span className="text-sm font-bold tabular-nums text-[#1C5B83] dark:text-[#B9D9F2]">
              %{totalPercentage}
            </span>
          </div>

          {/* Compact Linear Progress Bar */}
          <div className="space-y-2">
            <div className="flex justify-between items-baseline text-xs font-semibold">
              <span className="text-[#36536D] dark:text-[#C8D8E8]">Bugünkü İlerleme</span>
              <span className="text-[#742C3C] dark:text-[#BAD0EC] font-bold text-sm tabular-nums">
                {totalPagesToday} <span className="text-xs font-normal text-[#78635A] dark:text-[#9EACBE]">/ {targetTotal} syf</span>
              </span>
            </div>
            <div className="w-full bg-[#D1E2F3] dark:bg-[#2F3540] h-2.5 rounded-full overflow-hidden">
              <div 
                className="bg-gradient-to-r from-[#76243B] via-[#9E3855] to-[#2878A8] h-full rounded-full transition-all duration-500 ease-out"
                style={{ width: `${totalPercentage}%`, minWidth: totalPagesToday > 0 ? '6px' : undefined }}
              />
            </div>
          </div>

          {/* Clean Hairline Sub Breakdown */}
          <div className="grid grid-cols-2 divide-x divide-[#B9CADB] dark:divide-[#38536C] pt-3 border-t border-[#B9CADB] dark:border-[#38536C] text-[11px]">
            <div className="pr-3 space-y-1">
              <span className="text-[#78635A] dark:text-[#9EACBE] block truncate">Tek Ciltli Eser</span>
              <div className="flex justify-between items-baseline font-bold text-[#173A59] dark:text-[#F0F6FC] tabular-nums">
                <span>{singleVolumePagesToday} syf</span>
                <span className="text-[#742C3C] dark:text-[#BAD0EC]">%{singlePercentage}</span>
              </div>
            </div>

            <div className="pl-3 space-y-1">
              <span className="text-[#78635A] dark:text-[#9EACBE] block truncate">Çok Ciltli Eser</span>
              <div className="flex justify-between items-baseline font-bold text-[#1C2029] dark:text-[#E4EBF6] tabular-nums">
                <span>{multiVolumePagesToday} syf</span>
                <span className="text-[#4D7BB6] dark:text-[#BAD0EC]">%{multiPercentage}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Currently Reading Books Carousel / Grid */}
        <section
          aria-labelledby="currently-reading-title"
          data-color="blue"
          className="dk-color-panel order-1 lg:order-2 lg:col-span-2 rounded-[1.4rem] p-4 sm:p-6 border flex flex-col justify-between gap-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 id="currently-reading-title" className="font-serif-title font-bold text-lg flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#1B4D76] dark:text-[#9AC8EE] shrink-0" />
                <span className="tabular-nums">Şu An Okuduklarım ({activeBooks.length})</span>
              </h3>
              {activeBooks.length > 0 && (
                <p className="mt-0.5 text-xs font-medium text-[#36536D] dark:text-[#C8D8E8] tabular-nums">
                  Toplam: {activeSummary.current} / {activeSummary.total} sayfa · Ortalama ilerleme %{overallActiveProgress}
                </p>
              )}
            </div>
            <button 
              type="button"
              onClick={() => setActiveTab('library')}
              className="text-xs font-semibold text-[#1B4D76] dark:text-[#9AC8EE] hover:underline flex items-center gap-1 shrink-0"
            >
              <span>Kütüphaneme Git</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeBooks.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#78635A] dark:text-[#9EACBE]">
              <BookOpen className="w-12 h-12 stroke-1 opacity-40 mb-2" />
              <p className="text-sm">Şu an aktif okuduğunuz kitap bulunmuyor.</p>
              <button
                type="button"
                onClick={() => setActiveTab('library')}
                className="mt-3 px-4 py-2 rounded-xl bg-[#742C3C] text-white text-xs font-semibold hover:bg-[#5E2330] transition-colors"
              >
                Kütüphaneden Kitap Seç
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {activeBooks.map(book => {
                const safeTotal = Math.max(1, book.totalPages || 1);
                const safeCurrent = Math.max(0, book.currentPage || 0);
                const bookProgress = Math.min(100, Math.max(0, Math.round((safeCurrent / safeTotal) * 100)));
                const remainingPages = Math.max(0, safeTotal - safeCurrent);
                return (
                  <div 
                    key={book.id}
                    onClick={() => setSelectedBookForDetail(book)}
                    className="p-3.5 rounded-2xl bg-[#E7EEF6]/70 dark:bg-[#1F232C] border border-[#6C8BB2]/20 dark:border-[#8CA8CC]/20 flex gap-3.5 items-start sm:items-center group hover:border-[#6C8BB2]/50 dark:hover:border-[#8CA8CC]/50 transition-colors cursor-pointer"
                    title="Kitap detayları, okuma durumu ve seçenekler için tıklayın"
                  >
                    {/* Book Cover with Fallback */}
                    <div className="w-16 h-24 sm:w-[70px] sm:h-[104px] rounded-lg overflow-hidden shrink-0 book-shadow relative">
                      <BookCoverImage 
                        src={book.coverUrl} 
                        alt={book.title} 
                        title={book.title}
                        author={book.author}
                        category={book.category}
                        isMultiVolume={book.isMultiVolume}
                        volumeNumber={book.volumeNumber}
                      />
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                      <div className="space-y-1.5 min-w-0">
                        <div className="min-w-0">
                          <h4 className="font-serif-title font-bold text-sm text-[#1C2029] dark:text-[#E4EBF6] truncate">
                            {book.title}
                          </h4>
                          <p className="text-xs text-[#78635A] dark:text-[#9EACBE] truncate">{book.author}</p>
                        </div>
                        
                        <div className="flex justify-between items-baseline gap-2 text-xs font-semibold tabular-nums">
                          <span className="text-[#173A59] dark:text-[#E5E8ED]">
                            {safeCurrent} / {safeTotal} syf
                          </span>
                          <span className="text-[#742C3C] dark:text-[#F2B5C1] font-bold">
                            %{bookProgress}
                          </span>
                        </div>

                        <div
                          role="progressbar"
                          aria-label={`${book.title} okuma ilerlemesi`}
                          aria-valuenow={bookProgress}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="w-full bg-[#D1E2F3] dark:bg-[#2F3540] h-2.5 rounded-full overflow-hidden"
                        >
                          <div 
                            className="bg-gradient-to-r from-[#76243B] via-[#9E3855] to-[#2878A8] h-full rounded-full transition-all duration-500 ease-out" 
                            style={{ width: `${bookProgress}%`, minWidth: safeCurrent > 0 ? '6px' : undefined }}
                          />
                        </div>

                        <p className="text-[11px] text-[#586474] dark:text-[#B0BCCC] tabular-nums">
                          {safeCurrent === 0
                            ? `Henüz başlanmadı · Kalan: ${remainingPages} syf`
                            : remainingPages === 0
                            ? 'Son sayfaya ulaştınız'
                            : `Kalan: ${remainingPages} syf`}
                        </p>
                      </div>

                      <div className="dk-action-row grid grid-cols-2 items-stretch gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveBookForReader(book);
                          }} data-action-color="red"
                          className="min-h-10 min-w-0 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors flex items-center justify-center gap-1 text-center leading-tight"
                        >
                          <Play className="w-3 h-3 shrink-0 fill-current" />
                          <span>Oku</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenPageUpdateModal(book);
                          }} data-action-color="blue"
                          className="min-h-10 min-w-0 px-2 py-1.5 rounded-lg text-[11px] font-semibold transition-colors flex items-center justify-center gap-1 text-center leading-tight"
                        >
                          <Edit3 className="w-3 h-3 shrink-0" />
                          <span>Sayfa</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Daily Wisdom Card */}
      <section className="dk-today-card dk-today-wisdom space-y-2.5" aria-labelledby="today-wisdom-title">
        <div className="dk-today-card-header">
          <h2 id="today-wisdom-title" className="dk-today-card-label"><Quote aria-hidden="true" />Günün Veciz Sözü</h2>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleCopyWisdom} data-action-color="gold"
              className="dk-today-card-button"
              title="Alıntıyı Kopyala"
            >
              {isWisdomCopied ? (
                <>
                  <Check className="w-3 h-3" />
                  <span>Kopyalandı</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Kopyala</span>
                </>
              )}
            </button>
          </div>
        </div>

        <p className="text-sm md:text-base font-serif leading-relaxed pt-0.5">
          "{activeWisdom.text}"
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-current/25 pt-2 text-[11px]">
          <span className="dk-wisdom-meta text-[11px] font-mono">
            {getWisdomDateLabel(wisdomDate)}
          </span>
          <span className="dk-wisdom-meta font-semibold font-serif">
            — {activeWisdom.source}
          </span>
        </div>
      </section>

      {/* Quran Reading & Progress Banner on Today View */}
      <section className="dk-today-card dk-today-quran space-y-3" aria-labelledby="today-quran-title">
        <div className="space-y-2.5">
          <div className="dk-today-card-header">
            <h2 id="today-quran-title" className="dk-today-card-label"><BookOpen aria-hidden="true" />Kur'an-ı Kerim İlerlemesi</h2>
            <span className="dk-today-card-meta">1 Hizb / Gün Hedefi</span>
          </div>
          <h3 style={{ color: "#F7FAFC" }} className="font-serif-title text-xl font-bold leading-snug sm:text-2xl">
            Bugün Okunan Kur'an: {quranProgress.pagesReadToday || 0} Sayfa
          </h3>
          <p className="max-w-2xl text-sm leading-relaxed dk-today-card-meta">
            Kitap okuma hedefinizden bağımsız hesaplanır. Tamamlanan Cüz: <strong>{quranProgress.completedJuzs?.length || 0} / 30</strong> (%{Math.round(((quranProgress.completedJuzs?.length || 0) / 30) * 100)})
          </p>
        </div>

        <div className="dk-action-row grid grid-cols-2 gap-2 sm:max-w-md">
          <button
            onClick={() => updateQuranProgress({ pagesReadToday: (quranProgress.pagesReadToday || 0) + 1 })}
            className="dk-today-card-button dk-today-card-primary"
          >
            +1 Sayfa Ekle
          </button>

          <button
            onClick={() => {
              setExploreSubTab('quran');
              setActiveTab('explore');
            }}
            className="dk-today-card-button"
          >
            <BookOpen className="w-4 h-4" />
            <span>Kur'an Oku & Dinle →</span>
          </button>
        </div>
      </section>

      {/* SMART AI BOOK RECOMMENDATIONS */}
      <SmartBookRecommendations />

      {/* FEATURED MONTHLY AUTHOR & POPULAR 4 WORKS */}
      {!hideFeaturedAuthor ? (
      <div data-color="blue" className="dk-color-panel rounded-[1.4rem] p-4 sm:p-6 lg:p-8 border space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#B9D0E5]/70 dark:border-[#496985]/60 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1C5B83] dark:text-[#BAD0EC] mb-1">
              <Sparkles className="w-4 h-4" />
              <span>Ayın Okuma Seçkisi</span>
            </div>
            <h2 className="font-serif-title font-bold text-xl md:text-2xl">
              Ayın Popüler Yazarı: {activeFeaturedAuthor.name}
            </h2>
            <p className="text-xs text-[#586474] dark:text-[#B0BCCC] mt-1">
              {activeFeaturedAuthor.title}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleNextAuthor} data-action-color="blue"
            className="min-h-11 px-3.5 rounded-xl border border-[#6C8BB2]/30 dark:border-[#8CA8CC]/25 bg-[#E7EEF6] hover:bg-[#D9E2EE] dark:bg-[#1F232C] dark:hover:bg-[#282D39] text-[#512632] dark:text-[#D8E3F2] font-semibold text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4D7BB6] flex items-center justify-center gap-2 shrink-0"
            title="Farklı bir öneri yazarı göster"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Yazarı Değiştir</span>
          </button>
          <button type="button" onClick={() => toggleFeaturedAuthorVisibility(true)}
            aria-label="Ayın okuma seçkisini gizle" title="Ayın okuma seçkisini gizle"
            className="grid size-11 place-items-center rounded-xl border border-[#B9D0E5] bg-[#EAF2FA] text-[#17344D] hover:bg-[#D8E8F6] dark:border-[#496985] dark:bg-[#202A36] dark:text-[#E6EEF8]">
            <X className="size-4" />
          </button>
          </div>
        </div>

        {/* Author Quote & Bio */}
        <div className="px-4 py-3 rounded-xl bg-[#E7EEF6]/70 dark:bg-[#1F232C] border border-[#6C8BB2]/20 dark:border-[#8CA8CC]/20 space-y-1">
          <p className="font-serif italic text-sm text-[#742C3C] dark:text-[#BAD0EC] font-semibold">
            "{activeFeaturedAuthor.quote}"
          </p>
          <p className="text-xs text-[#586474] dark:text-[#B0BCCC]">
            {activeFeaturedAuthor.bio}
          </p>
        </div>

        {/* 4 Popular Books Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
          {activeFeaturedAuthor.topBooks.map((book, idx) => {
            const matchedBook = findLibraryMatch(book, activeFeaturedAuthor.name);
            const isAdded = Boolean(matchedBook);
            const displayCoverUrl = resolveRecommendedCover(book.coverUrl, matchedBook);
            return (
              <div 
                key={idx}
                onClick={() => handleOpenRecommendedBook(book, activeFeaturedAuthor.name)}
                className="h-full bg-[#E7EEF6]/60 dark:bg-[#1F232C] rounded-xl p-2.5 sm:p-3.5 border border-[#6C8BB2]/20 dark:border-[#8CA8CC]/20 flex flex-col justify-between gap-2 group hover:border-[#6C8BB2]/50 dark:hover:border-[#8CA8CC]/50 transition-colors cursor-pointer"
              >
                <div className="space-y-2.5">
                  <div className="w-full aspect-[2/3] rounded-lg overflow-hidden relative">
                    <BookCoverImage
                      src={displayCoverUrl}
                      alt={book.title}
                      title={book.title}
                      author={activeFeaturedAuthor.name}
                      category={book.category}
                      isMultiVolume={book.isMultiVolume}
                      volumeNumber={book.volumeNumber}
                    />
                  </div>

                  <div>
                    <span className="text-[11px] font-bold uppercase text-[#4D7BB6] dark:text-[#BAD0EC] block truncate">
                      {book.category} {book.isMultiVolume ? '· Çok Ciltli' : '· Tek Ciltli'}
                    </span>
                    <h4 className="font-serif-title font-bold text-sm text-[#1C2029] dark:text-[#E4EBF6] min-h-[1.35em] line-clamp-1 group-hover:text-[#742C3C] dark:group-hover:text-[#BAD0EC] transition-colors">
                      {book.title}
                    </h4>
                    <p className="text-[11px] text-[#586474] dark:text-[#B0BCCC] min-h-[2.6em] line-clamp-2 mt-1">
                      {book.description}
                    </p>
                  </div>
                </div>

                <div className="pt-1" onClick={e => e.stopPropagation()}>
                  <button
                    onClick={(e) => handleToggleRecommendedBook(book, activeFeaturedAuthor.name, e)}
                    className={`w-full min-h-10 py-2 px-2.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                      isAdded
                        ? 'bg-[#EFF2F8] text-[#245390] hover:bg-rose-100 hover:text-rose-800 dark:bg-[#212B38] dark:text-[#B6CAE5] dark:hover:bg-rose-950/50 dark:hover:text-rose-200 border border-[#C2CEDF] dark:border-[#475B75]'
                        : 'bg-[#742C3C] hover:bg-[#5B2331] text-white'
                    }`}
                    title={isAdded ? 'Tıklayarak Kütüphaneden Çıkar' : 'Kütüphaneme Ekle'}
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Kütüphanemde</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5 text-[#D9E5F6] shrink-0" />
                        <span className="truncate">Kütüphaneme Ekle</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      ) : (
        <button type="button" onClick={() => toggleFeaturedAuthorVisibility(false)}
          className="w-full min-h-11 rounded-xl border border-[#B9D0E5] bg-[#EAF2FA] px-4 py-3 text-sm font-semibold text-[#17344D] hover:bg-[#D8E8F6] dark:border-[#496985] dark:bg-[#202A36] dark:text-[#E6EEF8]">
          <Sparkles className="mr-2 inline size-4" /> Ayın Okuma Seçkisini Göster
        </button>
      )}

      {/* Reading Calendar & Quick Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Calendar Strip */}
        <div data-color="rose" className="dk-color-panel lg:col-span-2 rounded-[1.4rem] p-4 sm:p-6 border">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-serif-title font-bold text-lg flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-[#792237] dark:text-[#F2B5C1]" />
              <span>Okuma Takvimi ve Günlük Kayıtlar</span>
            </h3>
            <span className="text-xs text-[#78635A] dark:text-[#9EACBE]">Son 14 Gün</span>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-2.5 pt-1 scrollbar-thin">
            {calendarDays.map((cd, idx) => (
              <button
                key={idx}
                onClick={() => setSelectedCalendarDate(cd.date)}
                className={`flex-1 min-w-[52px] p-2.5 rounded-xl flex flex-col items-center justify-between border transition-colors ${
                  selectedCalendarDate === cd.date
                    ? 'bg-[#742C3C] text-white border-[#742C3C] shadow-sm'
                    : cd.pages > 0
                    ? 'bg-[#742C3C]/10 text-[#742C3C] dark:bg-[#BAD0EC]/10 dark:text-[#BAD0EC] border-[#742C3C]/20 dark:border-[#BAD0EC]/20'
                    : 'bg-[#E7EEF6]/70 dark:bg-[#1F232C] text-[#6B5A53] dark:text-[#9EACBE] border-transparent hover:border-[#6C8BB2]/25'
                }`}
              >
                <span className="text-[11px] font-medium uppercase">{cd.dayName}</span>
                <span className="text-base font-bold my-1 tabular-nums">{cd.dayNum}</span>
                <span className="text-[11px] font-semibold tabular-nums">{cd.pages > 0 ? `${cd.pages} syf` : '—'}</span>
              </button>
            ))}
          </div>

          {/* Details for Selected Date */}
          <div className="mt-4 p-4 rounded-xl bg-[#E7EEF6]/70 dark:bg-[#1F232C] border border-[#6C8BB2]/20 dark:border-[#8CA8CC]/20">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-semibold text-[#742C3C] dark:text-[#BAD0EC]">
                {selectedCalendarDate === todayStr ? 'Bugünkü Okumalarınız' : `${selectedCalendarDate} Okuma Detayı`}
              </span>
              <span className="text-xs font-bold text-[#742C3C] dark:text-[#BAD0EC] tabular-nums">
                Toplam: {selectedDateTotalPages} Sayfa
              </span>
            </div>

            {selectedDateSessions.length === 0 ? (
              <p className="text-xs text-[#78635A] dark:text-[#9EACBE] italic py-1.5">Bu tarihte henüz okuma kaydı bulunmuyor.</p>
            ) : (
              <div className="space-y-0.5">
                {groupedSelectedDateSessions.map(sess => (
                  <div key={sess.bookId || sess.bookTitle} className="flex min-w-0 items-center justify-between gap-3 rounded-lg px-2.5 py-2.5 odd:bg-white/55 dark:odd:bg-black/10">
                    <div className="min-w-0">
                      <span className="block truncate font-serif-title text-sm font-medium">{sess.bookTitle}</span>
                      {sess.entryCount > 1 && <span className="text-[11px] text-[#78635A] dark:text-[#9EACBE]">{sess.entryCount} okuma kaydı birleştirildi</span>}
                    </div>
                    <span className="shrink-0 text-sm font-bold tabular-nums text-[#742C3C] dark:text-[#BAD0EC]">+{sess.pagesRead} sayfa</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Key Statistics Summary */}
        <div data-color="gold" className="dk-color-panel rounded-[1.4rem] p-4 sm:p-6 border flex flex-col justify-between">
          <h3 className="font-serif-title font-bold text-lg flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-[#2861AB] dark:text-[#B5CDEE]" />
            <span>Okuma İstatistikleri</span>
          </h3>

          <div className="space-y-3">
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white/75 dark:bg-[#171E26]/80 border border-[#AEC7E8]/50 dark:border-[#3B5578]/60">
              <div className="p-2.5 rounded-lg bg-[#2A64B1] text-[#F6F9FC] shadow-xs">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#78635A] dark:text-[#9EACBE]">Tamamlanan Kitaplar</p>
                <p className="text-xl font-bold font-serif-title tabular-nums text-[#512632] dark:text-[#DBE5F3]">{totalCompletedBooks} Eser</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white/75 dark:bg-[#1B232D]/80 border border-[#B8CEE3]/60 dark:border-[#3C566E]/60">
              <div className="p-2.5 rounded-lg bg-[#1C4E78] text-[#EEF6FC] shadow-xs">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#78635A] dark:text-[#9EACBE]">Bu Hafta Okunan</p>
                <p className="text-xl font-bold font-serif-title tabular-nums text-[#1B4D76] dark:text-[#9AC8EE]">{pagesThisWeek} Sayfa</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white/75 dark:bg-[#1D242C]/80 border border-[#C6D2E2]/60 dark:border-[#465971]/60">
              <div className="p-2.5 rounded-lg bg-[#245390] text-[#F2F5FA] shadow-xs">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#78635A] dark:text-[#9EACBE]">Hedef İlerleme Başarısı</p>
                <p className="text-xl font-bold font-serif-title tabular-nums text-[#245390] dark:text-[#B4C9E4]">%{totalPercentage}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Page Update Modal */}
      {selectedBookForUpdate && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#FBFCFE] dark:bg-[#191D25] rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-[#6C8BB2]/30 dark:border-[#8CA8CC]/30">
            <h3 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#BAD0EC] mb-1">
              Sayfa İlerlemesini Güncelle
            </h3>
            <p className="text-xs text-[#78635A] dark:text-[#9EACBE] mb-4">{selectedBookForUpdate.title}</p>

            <form onSubmit={handleSavePageUpdate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Kalınan Sayfa (Toplam: {Math.max(1, selectedBookForUpdate.totalPages || 1)})</label>
                <input 
                  type="number"
                  min={1}
                  max={Math.max(1, selectedBookForUpdate.totalPages || 1)}
                  value={inputPage}
                  onChange={e => setInputPage(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-3 py-2 rounded-xl bg-[#E7EEF6] dark:bg-[#1F232C] border border-[#6C8BB2]/30 dark:border-[#8CA8CC]/30 text-center font-bold text-lg tabular-nums focus:outline-none focus:ring-1 focus:ring-[#742C3C]"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedBookForUpdate(null)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-[#E7EEF6] dark:bg-[#222731] text-[#5B4540] dark:text-[#D0DCED] hover:bg-[#D9E2EE] dark:hover:bg-[#2B303E]"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-[#742C3C] text-white hover:bg-[#5B2331]"
                >
                  Kaydet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
