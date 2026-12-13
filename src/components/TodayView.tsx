import React, { useState } from 'react';
import { 
  BookOpen, Target, Calendar as CalendarIcon, Award, TrendingUp, Flame, 
  ChevronRight, Plus, Play, Edit3, CheckCircle2, Layers, Compass, RefreshCw, Star, Sparkles,
  Quote, Copy, Check
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UserBook } from '../types';
import { BookCoverImage } from './BookCoverImage';
import { SmartBookRecommendations } from './SmartBookRecommendations';
import { getWisdomDateLabel } from '../data/dailyWisdomData';
import { useDailyWisdom } from '../data/useDailyWisdom';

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

  const todayStr = new Date().toISOString().split('T')[0];
  const activeFeaturedAuthor = FEATURED_AUTHORS[authorIndex % FEATURED_AUTHORS.length];

  const handleNextAuthor = () => {
    setAuthorIndex(prev => (prev + 1) % FEATURED_AUTHORS.length);
  };

  const handleOpenRecommendedBook = (book: { title: string; category: string; coverUrl: string; description: string; totalPages: number; isMultiVolume?: boolean; volumeNumber?: number }, authorName: string) => {
    const existing = userBooks.find(b => b.title.toLowerCase().trim() === book.title.toLowerCase().trim());
    const savedBook = addBookToLibrary({
      title: book.title,
      author: authorName,
      category: book.category,
      publisher: 'Klasik Yayınları',
      totalPages: book.totalPages,
      currentPage: existing ? existing.currentPage : 0,
      coverUrl: existing?.coverUrl || book.coverUrl,
      description: book.description,
      status: existing ? existing.status : 'reading',
      isMultiVolume: book.isMultiVolume,
      volumeNumber: book.volumeNumber || 1
    });
    setSelectedBookForDetail(savedBook);
  };

  const handleToggleRecommendedBook = (book: { title: string; category: string; coverUrl: string; description: string; totalPages: number; isMultiVolume?: boolean; volumeNumber?: number }, authorName: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const existing = userBooks.find(b => b.title.toLowerCase().trim() === book.title.toLowerCase().trim());

    if (existing) {
      // Remove from library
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
        status: 'reading',
        isMultiVolume: book.isMultiVolume,
        volumeNumber: book.volumeNumber || 1
      });
    }
  };

  // Currently reading books
  const activeBooks = userBooks.filter(b => b.status === 'reading');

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

  // Calendar Sessions for selected date
  const selectedDateSessions = readingSessions.filter(s => s.date === selectedCalendarDate);
  const selectedDateTotalPages = selectedDateSessions.reduce((sum, s) => sum + s.pagesRead, 0);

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
    setInputPage(book.currentPage);
  };

  const handleSavePageUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedBookForUpdate) {
      updateBookProgress(selectedBookForUpdate.id, inputPage);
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
      <div className="rounded-[1.4rem] border border-[#A78254]/25 dark:border-[#B79A63]/25 bg-[#FFFBF4] dark:bg-[#21191C] px-4 py-5 sm:p-6 lg:p-8 shadow-[0_3px_14px_#492c240d]">
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#805A37] dark:text-[#E6CA9C] mb-1">
              <Flame className="w-4 h-4 fill-current" />
              <span>Günlük Okuma Merkezim</span>
            </div>
            <h1 className="font-serif-title text-4xl font-bold tracking-tight text-[#512632] sm:text-5xl dark:text-[#F3E1D3]">
              Hoş Geldiniz, {userProfile.displayName}
            </h1>

            {/* Daily Wisdom Card (Hadis, Özlü Söz, Şiir, Veciz Söz, Kelâm-ı Kibâr) */}
            <div className="mt-4 max-w-xl rounded-xl border border-[#A78254]/25 dark:border-[#B79A63]/25 bg-[#FCF6EC] dark:bg-[#2B2125] p-3 sm:p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E6CA9C] text-[#42262D] uppercase tracking-wider flex items-center gap-1 shadow-xs">
                  <Quote className="w-3 h-3 fill-current" />
                  <span>Günün Veciz Sözü</span>
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={handleCopyWisdom}
                    className="px-2 py-1 rounded-lg min-h-11 px-3 rounded-lg border border-[#A78254]/25 dark:border-[#B79A63]/25 bg-[#FCF6EC] hover:bg-[#F3E7D5] dark:bg-[#2B2125] dark:hover:bg-[#38292F] text-[#512632] dark:text-[#F0DFD0] font-semibold text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A78254] text-[10px] font-medium flex items-center gap-1 cursor-pointer"
                    title="Alıntıyı Kopyala"
                  >
                    {isWisdomCopied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-700 dark:text-emerald-300" />
                        <span className="text-[#735C5F] dark:text-[#C7B1AE]">Kopyalandı</span>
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

              <p className="text-sm md:text-base text-[#512632] dark:text-[#F3E1D3] font-serif italic leading-relaxed pt-0.5">
                "{activeWisdom.text}"
              </p>

              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#A78254]/25 dark:border-[#B79A63]/25">
                <span className="text-[#735C5F] dark:text-[#C7B1AE] text-[10px] font-mono">
                  {getWisdomDateLabel(wisdomDate)}
                </span>
                <span className="font-semibold text-[#805A37] dark:text-[#E6CA9C] font-serif">
                  — {activeWisdom.source}
                </span>
              </div>
            </div>
          </div>

          <div className="dk-action-row grid grid-cols-2 gap-2 w-full md:w-auto shrink-0">
            {/* Elegant Green Quran Direct Access Button */}
            <button
              onClick={() => {
                setExploreSubTab('quran');
                setActiveTab('explore');
              }}
              className="min-h-11 px-3 rounded-lg bg-[#6B2735] hover:bg-[#54232C] text-white font-semibold text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A78254] flex items-center justify-center gap-2"
              title="Kur'an-ı Kerim Bölümüne Doğrudan Git"
            >
              <BookOpen className="w-4 h-4 text-[#F3DDAD]" />
              <span>📖 Kur'an-ı Kerim</span>
            </button>

            <button 
              onClick={() => setActiveTab('explore')}
              className="min-h-11 px-3 rounded-lg border border-[#A78254]/25 dark:border-[#B79A63]/25 bg-[#FCF6EC] hover:bg-[#F3E7D5] dark:bg-[#2B2125] dark:hover:bg-[#38292F] text-[#512632] dark:text-[#F0DFD0] font-semibold text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A78254] flex items-center justify-center gap-2"
            >
              <Compass className="w-4 h-4" />
              <span>Katalog Keşfi</span>
            </button>
          </div>
        </div>
      </div>

      {/* Quran Reading & Progress Banner on Today View */}
      <div className="rounded-[1.4rem] border border-[#A78254]/25 dark:border-[#B79A63]/25 bg-[#FFFBF4] dark:bg-[#21191C] px-4 py-5 sm:p-6 lg:p-8 shadow-[0_3px_14px_#492c240d] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2 text-center md:text-left">
          <div className="flex items-center justify-center md:justify-start gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-[#E6CA9C] text-[#42262D] font-bold text-[10px]">
              Kur'an-ı Kerim İlerlemesi
            </span>
            <span className="text-xs text-[#805A37] dark:text-[#E6CA9C] font-semibold">1 Hizb / Gün Hedefi</span>
          </div>
          <h2 className="font-serif-title font-bold text-2xl text-[#512632] dark:text-[#F3E1D3]">
            Bugün Okunan Kur'an: {quranProgress.pagesReadToday || 0} Sayfa
          </h2>
          <p className="text-sm text-[#735C5F] dark:text-[#C7B1AE] max-w-md">
            Kitap okuma hedefinizden bağımsız hesaplanır. Tamamlanan Cüz: <strong>{quranProgress.completedJuzs?.length || 0} / 30</strong> (%{Math.round(((quranProgress.completedJuzs?.length || 0) / 30) * 100)})
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => updateQuranProgress({ pagesReadToday: (quranProgress.pagesReadToday || 0) + 1 })}
            className="min-h-11 px-3 rounded-lg bg-[#6B2735] hover:bg-[#54232C] text-white font-semibold text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A78254]"
          >
            +1 Sayfa Ekle
          </button>

          <button
            onClick={() => {
              setExploreSubTab('quran');
              setActiveTab('explore');
            }}
            className="min-h-11 px-3 rounded-lg border border-[#A78254]/25 dark:border-[#B79A63]/25 bg-[#FCF6EC] hover:bg-[#F3E7D5] dark:bg-[#2B2125] dark:hover:bg-[#38292F] text-[#512632] dark:text-[#F0DFD0] font-semibold text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A78254] inline-flex items-center justify-center gap-1.5"
          >
            <BookOpen className="w-4 h-4" />
            <span>Kur'an Oku & Dinle →</span>
          </button>
        </div>
      </div>

      {/* 40-Page Target Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Main Compact & Elegant Target Progress */}
        <div className="lg:col-span-1 bg-[#FFFBF4] dark:bg-[#21191C] rounded-[1.4rem] p-4 sm:p-5 shadow-sm border border-[#A78254]/25 dark:border-[#B79A63]/25 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif-title font-bold text-base text-[#742C3C] dark:text-[#E6CA9C] flex items-center gap-2">
              <Target className="w-4 h-4 text-[#805A37] dark:text-[#E6CA9C]" />
              <span>Günlük Hedef (40 Sayfa)</span>
            </h3>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#742C3C]/10 text-[#742C3C] dark:text-[#E6CA9C]">
              %{totalPercentage}
            </span>
          </div>

          {/* Compact Linear Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-baseline text-xs font-semibold">
              <span className="text-slate-600 dark:text-slate-400">Bugünkü İlerleme</span>
              <span className="text-[#742C3C] dark:text-[#E6CA9C] font-bold text-sm">{totalPagesToday} <span className="text-xs font-normal text-[#735C5F] dark:text-[#C7B1AE]">/ {targetTotal} syf</span></span>
            </div>
            <div className="w-full bg-gray-100 dark:bg-gray-800 h-3 rounded-full overflow-hidden p-0.5 border border-black/5">
              <div 
                className="bg-[#742C3C] dark:bg-[#B79A63] h-full rounded-full transition-all duration-500 ease-out"
                style={{ width: `${totalPercentage}%` }}
              />
            </div>
          </div>

          {/* Compact Sub Breakdown */}
          <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[#A78254]/25 dark:border-[#B79A63]/25 text-[11px]">
            <div className="p-2.5 rounded-2xl bg-[#FCF6EC] dark:bg-[#2B2125] space-y-1">
              <span className="text-[#735C5F] dark:text-[#C7B1AE] block truncate">Tek Ciltli (4 Kitap)</span>
              <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200">
                <span>{singleVolumePagesToday} syf</span>
                <span className="text-[#742C3C] dark:text-[#E6CA9C]">%{singlePercentage}</span>
              </div>
            </div>

            <div className="p-2.5 rounded-2xl bg-[#FCF6EC] dark:bg-[#2B2125] space-y-1">
              <span className="text-[#735C5F] dark:text-[#C7B1AE] block truncate">Çok Ciltli (1 Cilt)</span>
              <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200">
                <span>{multiVolumePagesToday} syf</span>
                <span className="text-[#805A37] dark:text-[#E6CA9C]">%{multiPercentage}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Currently Reading Books Carousel / Grid */}
        <div className="lg:col-span-2 bg-[#FFFBF4] dark:bg-[#21191C] rounded-[1.4rem] p-4 sm:p-6 shadow-sm border border-[#A78254]/25 dark:border-[#B79A63]/25 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#E6CA9C] flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#805A37] dark:text-[#E6CA9C]" />
              <span>Şu An Okuduklarım ({activeBooks.length})</span>
            </h3>
            <button 
              onClick={() => setActiveTab('library')}
              className="text-xs font-semibold text-[#742C3C] dark:text-[#E6CA9C] hover:underline flex items-center gap-1"
            >
              <span>Kütüphaneme Git</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {activeBooks.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-[#735C5F] dark:text-[#C7B1AE]">
              <BookOpen className="w-12 h-12 stroke-1 text-slate-300 dark:text-slate-700 mb-2" />
              <p className="text-sm">Şu an aktif okuduğunuz kitap bulunmuyor.</p>
              <button
                onClick={() => setActiveTab('library')}
                className="mt-3 px-4 py-2 rounded-xl bg-[#742C3C] text-white text-xs font-semibold"
              >
                Kütüphaneden Kitap Seç
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeBooks.map(book => {
                const bookProgress = Math.round((book.currentPage / book.totalPages) * 100);
                return (
                  <div 
                    key={book.id}
                    onClick={() => setSelectedBookForDetail(book)}
                    className="p-4 rounded-2xl bg-[#FCF6EC] dark:bg-[#2B2125] border border-[#A78254]/25 dark:border-[#B79A63]/25 flex gap-4 items-center group hover:border-[#A78254]/50 dark:hover:border-[#B79A63]/50 transition-all cursor-pointer"
                    title="Kitap detayları, okuma durumu ve seçenekler için tıklayın"
                  >
                    {/* Book Cover with Fallback */}
                    <div className="w-16 h-24 rounded-lg overflow-hidden shrink-0 book-shadow relative">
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
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <h4 className="font-serif-title font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
                        {book.title}
                      </h4>
                      <p className="text-xs text-[#735C5F] dark:text-[#C7B1AE] dark:text-slate-400 truncate">{book.author}</p>
                      
                      <div className="flex justify-between items-center text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        <span>{book.currentPage} / {book.totalPages} syf</span>
                        <span>%{bookProgress}</span>
                      </div>

                      <div className="w-full bg-gray-200 dark:bg-gray-800 h-1.5 rounded-full overflow-hidden">
                        <div 
                          className="bg-[#742C3C] dark:bg-[#B79A63] h-full rounded-full" 
                          style={{ width: `${bookProgress}%` }}
                        />
                      </div>

                      <div className="dk-action-row grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] items-stretch gap-1.5 pt-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveBookForReader(book);
                          }}
                          className="min-h-11 min-w-0 px-1.5 py-1.5 rounded-lg bg-[#742C3C] text-white text-[11px] font-semibold hover:bg-[#4B1E2B] transition-colors flex items-center justify-center gap-1 text-center leading-tight"
                        >
                          <Play className="w-3 h-3 shrink-0 fill-current" />
                          <span>Okumaya Devam</span>
                        </button>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenPageUpdateModal(book);
                          }}
                          className="min-h-11 min-w-0 px-1.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold hover:bg-black/5 dark:hover:bg-white/5 transition-colors flex items-center justify-center gap-1 text-center leading-tight text-slate-700 dark:text-slate-300"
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
        </div>
      </div>

      {/* SMART AI BOOK RECOMMENDATIONS */}
      <SmartBookRecommendations />

      {/* FEATURED MONTHLY AUTHOR & POPULAR 4 WORKS (Bulunduğumuz Ay Okuma Önerileri) */}
      <div className="bg-[#FFFBF4] dark:bg-[#21191C] rounded-[1.4rem] p-4 sm:p-6 lg:p-8 shadow-sm border border-[#A78254]/25 dark:border-[#B79A63]/25 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#A78254]/25 dark:border-[#B79A63]/25 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#805A37] dark:text-[#E6CA9C] mb-1">
              <Sparkles className="w-4 h-4 text-[#805A37] dark:text-[#E6CA9C]" />
              <span>Bulunduğumuz Ay İçin Okuma Önerileri & Öne Çıkan Yazar</span>
            </div>
            <h2 className="font-serif-title font-bold text-xl md:text-2xl text-[#742C3C] dark:text-[#E6CA9C]">
              Ayın Popüler Yazarı: {activeFeaturedAuthor.name}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {activeFeaturedAuthor.title} — 1 Çok Ciltli Eser ve 4 Popüler Tek Ciltli Kitap Önerisi
            </p>
          </div>

          {/* Yazarı Değiştir 🔄 Button */}
          <button
            onClick={handleNextAuthor}
            className="min-h-11 px-3 rounded-lg border border-[#A78254]/25 dark:border-[#B79A63]/25 bg-[#FCF6EC] hover:bg-[#F3E7D5] dark:bg-[#2B2125] dark:hover:bg-[#38292F] text-[#512632] dark:text-[#F0DFD0] font-semibold text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A78254] flex items-center justify-center gap-2 shrink-0"
            title="Farklı bir öneri yazarı göster"
          >
            <RefreshCw className="w-4 h-4 text-slate-950 animate-spin-once" />
            <span>Yazarı Değiştir 🔄</span>
          </button>
        </div>

        {/* Author Quote & Bio Banner */}
        <div className="p-4 rounded-2xl bg-[#FCF6EC] dark:bg-[#2B2125] border border-[#A78254]/25 dark:border-[#B79A63]/25 flex flex-col md:flex-row items-center gap-4">
          <div className="w-16 h-16 rounded-full overflow-hidden shrink-0 border-2 border-[#B79A63] shadow-md bg-[#742C3C] text-white flex items-center justify-center font-bold font-serif-title text-xl">
            {activeFeaturedAuthor.name[0]}
          </div>
          <div className="flex-1 text-center md:text-left space-y-1">
            <p className="font-serif italic text-sm text-[#742C3C] dark:text-[#E6CA9C] font-bold">
              "{activeFeaturedAuthor.quote}"
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {activeFeaturedAuthor.bio}
            </p>
          </div>
        </div>

        {/* 4 Popular Books Grid with Covers & 1-Click Kütüphaneme Ekle */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {activeFeaturedAuthor.topBooks.map((book, idx) => {
            const isAdded = userBooks.some(b => b.title.toLowerCase() === book.title.toLowerCase());
            return (
              <div 
                key={idx}
                onClick={() => handleOpenRecommendedBook(book, activeFeaturedAuthor.name)}
                className="bg-[#FCF6EC] dark:bg-[#2B2125] rounded-xl p-2 sm:p-4 border border-[#A78254]/25 dark:border-[#B79A63]/25 flex flex-col justify-between group hover:border-[#A78254]/50 dark:hover:border-[#B79A63]/50 transition-all cursor-pointer"
              >
                <div className="space-y-3">
                  {/* Book Cover */}
                  <div className="w-full aspect-[2/3] rounded-xl overflow-hidden  relative">
                    <BookCoverImage
                      src={book.coverUrl}
                      alt={book.title}
                      title={book.title}
                      author={activeFeaturedAuthor.name}
                      category={book.category}
                      isMultiVolume={book.isMultiVolume}
                      volumeNumber={book.volumeNumber}
                    />
                  </div>

                  {/* Book Title & Category */}
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#805A37] dark:text-[#E6CA9C]">
                      {book.category} {book.isMultiVolume ? '· Çok Ciltli' : '· Tek Ciltli'}
                    </span>
                    <h4 className="font-serif-title font-bold text-sm text-slate-900 dark:text-slate-100 line-clamp-1 group-hover:text-[#742C3C] dark:group-hover:text-[#E6CA9C] transition-colors">
                      {book.title}
                    </h4>
                    <p className="text-[11px] text-[#735C5F] dark:text-[#C7B1AE] line-clamp-2 mt-1">
                      {book.description}
                    </p>
                  </div>
                </div>

                {/* Add/Remove to library button */}
                <div className="pt-2" onClick={e => e.stopPropagation()}>
                  <button
                    onClick={(e) => handleToggleRecommendedBook(book, activeFeaturedAuthor.name, e)}
                    className={`w-full mt-2 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm active:scale-95 cursor-pointer ${
                      isAdded
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-[#735C5F] dark:text-[#C7B1AE] hover:bg-rose-500/20 hover:text-rose-700 dark:hover:text-rose-300 border border-emerald-500/30'
                        : 'bg-[#742C3C] hover:bg-[#4B1E2B] text-white shadow-rose-900/20'
                    }`}
                    title={isAdded ? 'Tıklayarak Kütüphaneden Çıkar' : 'Kütüphaneme Ekle'}
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Kütüphanemde</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5 text-[#805A37] dark:text-[#E6CA9C]" />
                        <span>Kütüphaneme Ekle</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reading Calendar & Quick Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Calendar Strip */}
        <div className="lg:col-span-2 bg-[#FFFBF4] dark:bg-[#21191C] rounded-[1.4rem] p-4 sm:p-6 shadow-sm border border-[#A78254]/25 dark:border-[#B79A63]/25">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#E6CA9C] flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-[#805A37] dark:text-[#E6CA9C]" />
              <span>Okuma Takvimi ve Günlük Kayıtlar</span>
            </h3>
            <span className="text-xs text-[#735C5F] dark:text-[#C7B1AE]">Son 14 Gün</span>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-3 pt-1 scrollbar-thin">
            {calendarDays.map((cd, idx) => (
              <button
                key={idx}
                onClick={() => setSelectedCalendarDate(cd.date)}
                className={`flex-1 min-w-[54px] p-2.5 rounded-2xl flex flex-col items-center justify-between border transition-all ${
                  selectedCalendarDate === cd.date
                    ? 'bg-[#742C3C] text-white border-[#742C3C] shadow-md scale-105'
                    : cd.pages > 0
                    ? 'bg-[#742C3C]/10 text-[#742C3C] dark:text-[#E6CA9C] border-[#742C3C]/20'
                    : 'bg-[#FCF6EC] dark:bg-[#2B2125] text-slate-600 dark:text-slate-400 border-transparent'
                }`}
              >
                <span className="text-[10px] font-medium uppercase">{cd.dayName}</span>
                <span className="text-base font-bold my-1">{cd.dayNum}</span>
                <span className="text-[10px] font-semibold">{cd.pages > 0 ? `${cd.pages} syf` : '-'}</span>
              </button>
            ))}
          </div>

          {/* Details for Selected Date */}
          <div className="mt-4 p-4 rounded-2xl bg-[#FCF6EC] dark:bg-[#2B2125] border border-[#A78254]/25 dark:border-[#B79A63]/25">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-semibold text-[#742C3C] dark:text-[#E6CA9C]">
                {selectedCalendarDate === todayStr ? 'Bugünkü Okumalarınız' : `${selectedCalendarDate} Okuma Detayı`}
              </span>
              <span className="text-xs font-bold bg-[#742C3C]/10 text-[#742C3C] dark:text-[#E6CA9C] px-2 py-0.5 rounded">
                Toplam: {selectedDateTotalPages} Sayfa
              </span>
            </div>

            {selectedDateSessions.length === 0 ? (
              <p className="text-xs text-[#735C5F] dark:text-[#C7B1AE] italic py-2">Bu tarihte henüz okuma kaydı bulunmuyor.</p>
            ) : (
              <div className="space-y-2">
                {selectedDateSessions.map(sess => (
                  <div key={sess.id} className="flex justify-between items-center text-xs py-1 border-b border-[#A78254]/25 dark:border-[#B79A63]/25 last:border-0">
                    <span className="font-serif-title font-medium truncate max-w-[240px]">{sess.bookTitle}</span>
                    <span className="font-semibold text-[#742C3C] dark:text-[#E6CA9C]">+{sess.pagesRead} sayfa</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Key Statistics Summary */}
        <div className="bg-[#FFFBF4] dark:bg-[#21191C] rounded-[1.4rem] p-4 sm:p-6 shadow-sm border border-[#A78254]/25 dark:border-[#B79A63]/25 flex flex-col justify-between">
          <h3 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#E6CA9C] flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-indigo-500" />
            <span>Okuma İstatistikleri</span>
          </h3>

          <div className="space-y-3.5">
            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#FCF6EC] dark:bg-[#2B2125] border border-[#A78254]/25 dark:border-[#B79A63]/25">
              <div className="p-3 rounded-xl bg-[#6B2735] text-[#F3DDAD]">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#735C5F] dark:text-[#C7B1AE]">Tamamlanan Kitaplar</p>
                <p className="text-xl font-bold font-serif-title text-[#512632] dark:text-[#F3E1D3]">{totalCompletedBooks} Eser</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#FCF6EC] dark:bg-[#2B2125] border border-[#A78254]/25 dark:border-[#B79A63]/25">
              <div className="p-3 rounded-xl bg-[#6B2735] text-[#F3DDAD]">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#735C5F] dark:text-[#C7B1AE]">Bu Hafta Okunan</p>
                <p className="text-xl font-bold font-serif-title text-[#512632] dark:text-[#F3E1D3]">{pagesThisWeek} Sayfa</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#FCF6EC] dark:bg-[#2B2125] border border-[#A78254]/25 dark:border-[#B79A63]/25">
              <div className="p-3 rounded-xl bg-[#6B2735] text-[#F3DDAD]">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#735C5F] dark:text-[#C7B1AE]">Hedef İlerleme Başarısı</p>
                <p className="text-xl font-bold font-serif-title text-[#512632] dark:text-[#F3E1D3]">%{totalPercentage}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Page Update Modal */}
      {selectedBookForUpdate && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#FFFBF4] dark:bg-[#21191C] rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-[#A78254]/25 dark:border-[#B79A63]/25">
            <h3 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#E6CA9C] mb-1">
              Sayfa İlerlemesini Güncelle
            </h3>
            <p className="text-xs text-[#735C5F] dark:text-[#C7B1AE] mb-4">{selectedBookForUpdate.title}</p>

            <form onSubmit={handleSavePageUpdate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Kalınan Sayfa (Toplam: {selectedBookForUpdate.totalPages})</label>
                <input 
                  type="number"
                  min={1}
                  max={selectedBookForUpdate.totalPages}
                  value={inputPage}
                  onChange={e => setInputPage(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-3 py-2 rounded-xl bg-black/5 dark:bg-white/5 border border-[#A78254]/25 dark:border-[#B79A63]/25 text-center font-bold text-lg focus:outline-none focus:ring-1 focus:ring-[#742C3C]"
                />
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedBookForUpdate(null)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-gray-200 dark:bg-gray-800 hover:bg-gray-300"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-[#742C3C] text-white hover:bg-[#4B1E2B]"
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
