import React, { useMemo } from 'react';
import { 
  TrendingUp, BarChart3, PieChart, BookOpen, Award 
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const StatsView: React.FC = () => {
  const { userBooks, readingSessions } = useApp();

  // Core Calculations
  const totalBooks = userBooks.length;
  const completedBooks = userBooks.filter(b => b.status === 'completed').length;
  const totalPagesRead = userBooks.reduce((sum, b) => sum + b.currentPage, 0);
  const totalLibraryPages = userBooks.reduce((sum, b) => sum + b.totalPages, 0);
  const completionRate = totalLibraryPages > 0 ? Math.round((totalPagesRead / totalLibraryPages) * 100) : 0;

  // Last 7 days reading speed
  const last7DaysData = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dStr = d.toISOString().split('T')[0];
      const daySessions = readingSessions.filter(s => s.date === dStr);
      const pages = daySessions.reduce((acc, curr) => acc + curr.pagesRead, 0);
      days.push({
        date: dStr,
        dayName: d.toLocaleDateString('tr-TR', { weekday: 'short' }),
        pages
      });
    }
    return days;
  }, [readingSessions]);

  const maxWeeklyPages = Math.max(10, ...last7DaysData.map(d => d.pages));
  const totalWeekPages = last7DaysData.reduce((sum, d) => sum + d.pages, 0);
  const activeDaysLast7 = last7DaysData.filter(d => d.pages > 0).length;
  const consistencyLabel =
    activeDaysLast7 >= 5 ? 'Yüksek' : activeDaysLast7 >= 2 ? 'Orta' : activeDaysLast7 === 1 ? 'Başlangıç' : 'Henüz Yok';

  // Top author computed dynamically from userBooks
  const topAuthorStat = useMemo(() => {
    const map = new Map<string, { author: string; count: number; pages: number }>();
    for (const book of userBooks) {
      const rawAuthor = (book.author || '').trim() || 'Bilinmeyen Yazar';
      const key = rawAuthor.toLocaleLowerCase('tr');
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        existing.pages += book.currentPage || 0;
      } else {
        map.set(key, { author: rawAuthor, count: 1, pages: book.currentPage || 0 });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return b.pages - a.pages;
    })[0] || null;
  }, [userBooks]);

  // Genre / Category Breakdown
  const categoryStats = useMemo(() => {
    const map: { [cat: string]: { count: number; pages: number } } = {};
    userBooks.forEach(b => {
      const cat = b.category || 'Diğer';
      if (!map[cat]) {
        map[cat] = { count: 0, pages: 0 };
      }
      map[cat].count += 1;
      map[cat].pages += b.currentPage;
    });
    return Object.entries(map).map(([category, data]) => ({
      category,
      count: data.count,
      pages: data.pages
    })).sort((a, b) => b.pages - a.pages);
  }, [userBooks]);

  const maxCategoryPages = Math.max(1, ...categoryStats.map(c => c.pages));

  return (
    <div className="min-w-0 space-y-4 pb-12 sm:space-y-6">
      {/* Header Banner */}
      <div className="dk-color-hero space-y-3 rounded-2xl border border-[#A78254]/30 bg-[#F4ECE0] p-4 sm:space-y-4 sm:p-5 dark:border-[#C2A06E]/25 dark:bg-[#2A2023] relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 relative z-10">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-widest text-[#8B683A] dark:text-[#D2B78E]">
              <TrendingUp className="w-4 h-4 text-[#9A713C] dark:text-[#E6CA9C]" />
              <span>İlim ve Okuma Analitiği</span>
            </div>
            <h1 className="font-serif-title text-[1.7rem] font-bold leading-tight tracking-[-0.035em] text-[#6B2735] dark:text-[#F2DDBB] sm:text-4xl">
              Okuma İstatistikleri ve Alışkanlıklar
            </h1>
            <p className="text-xs sm:text-sm max-w-xl text-[#78635A] dark:text-[#BBA798]">
              Okuma hızınız, haftalık ilerleme performansınız ve tür bazlı kütüphane dağılımınız.
            </p>
          </div>

          <div className="flex min-w-0 items-center gap-3 rounded-xl px-3.5 py-2.5 border border-[#A78254]/25 bg-[#FFFCF6] dark:border-[#C2A06E]/25 dark:bg-[#221B1D]">
            <Award className="w-7 h-7 text-[#9A713C] dark:text-[#E6CA9C] shrink-0" />
            <div>
              <span className="text-[10px] block uppercase font-bold text-[#78635A] dark:text-[#BBA798]">Genel Tamamlama</span>
              <span className="text-lg font-serif-title font-bold tabular-nums text-[#6B2735] dark:text-[#F2DDBB]">%{completionRate} Başarı</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Metrics Grid */}
      <div className="grid min-w-0 grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        <div data-color="rose" className="dk-color-panel dk-color-metric border min-w-0 rounded-xl p-3.5 sm:p-4 space-y-1">
          <span className="text-xs text-[#78635A] dark:text-[#BBA798] font-medium">Toplam Eser</span>
          <p className="text-2xl font-serif-title font-bold tabular-nums">{totalBooks} Kitap</p>
          <p className="text-[11px] tabular-nums text-[#78635A] dark:text-[#BBA798]">{completedBooks} Tamamlanan</p>
        </div>

        <div data-color="blue" className="dk-color-panel dk-color-metric border min-w-0 rounded-xl p-3.5 sm:p-4 space-y-1">
          <span className="text-xs text-[#78635A] dark:text-[#BBA798] font-medium">Okunan Sayfa</span>
          <p className="text-2xl font-serif-title font-bold tabular-nums">{totalPagesRead.toLocaleString('tr-TR')} syf</p>
          <p className="text-[11px] text-[#78635A] dark:text-[#BBA798]">Aktif Kütüphane</p>
        </div>

        <div data-color="green" className="dk-color-panel dk-color-metric border min-w-0 rounded-xl p-3.5 sm:p-4 space-y-1">
          <span className="text-xs text-[#78635A] dark:text-[#BBA798] font-medium">Okuma İstikrarı</span>
          <p className="text-2xl font-serif-title font-bold">{consistencyLabel}</p>
          <p className="text-[11px] tabular-nums text-[#78635A] dark:text-[#BBA798]">Son 7 Günde {activeDaysLast7} Aktif Gün</p>
        </div>

        <div data-color="gold" className="dk-color-panel dk-color-metric border min-w-0 rounded-xl p-3.5 sm:p-4 space-y-1">
          <span className="text-xs text-[#78635A] dark:text-[#BBA798] font-medium">Öne Çıkan Yazar</span>
          <p className="text-sm font-serif-title font-bold mt-1 line-clamp-2">
            {topAuthorStat ? topAuthorStat.author : 'Henüz veri yok'}
          </p>
          <p className="text-[11px] tabular-nums text-[#78635A] dark:text-[#BBA798]">
            {topAuthorStat ? `Kütüphanede ${topAuthorStat.count} Eser` : 'Kitap ekledikçe hesaplanır'}
          </p>
        </div>
      </div>

      {/* Journey Summary */}
      <div data-color="plum" className="dk-color-panel border rounded-xl p-4 sm:p-5">
        <h3 className="font-serif-title font-bold text-base mb-2 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#642856] dark:text-[#E5B8DE]" />
          <span>Okuma Yolculuğu Özeti</span>
        </h3>
        <p className="text-xs md:text-sm text-[#403234] dark:text-[#D4C3B4] leading-relaxed">
          {totalBooks > 0
            ? `Kütüphanenizdeki ${totalBooks} eserin ${completedBooks} tanesini tamamlayarak toplam ${totalPagesRead.toLocaleString('tr-TR')} sayfa ilerleme kaydettiniz. En çok ${categoryStats[0]?.category || 'Edebiyat'} alanına yoğunlaştığınız görünüyor.`
            : 'Kütüphanenize kitap ekleyip okuma oturumu kaydettikçe kişisel okuma özetiniz burada şekillenir.'}
        </p>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Weekly Progress Chart (Last 7 Days) */}
        <div data-color="blue" className="dk-color-panel border min-w-0 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif-title font-bold text-lg flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#1B4D76] dark:text-[#9AC8EE]" />
              <span>Haftalık Okuma (Son 7 Gün)</span>
            </h3>
            <span className="text-xs font-semibold tabular-nums text-[#1B4D76] dark:text-[#9AC8EE]">
              Toplam: {totalWeekPages} Sayfa
            </span>
          </div>

          <div className="h-52 flex items-end justify-between gap-1.5 pt-4 pb-2 sm:gap-3 sm:px-2 border-b border-[#A78254]/20 dark:border-[#C2A06E]/20">
            {last7DaysData.map((d, idx) => {
              const heightPercent = Math.max(12, Math.round((d.pages / maxWeeklyPages) * 100));
              return (
                <div key={idx} className="min-w-0 flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                  <span className="text-[10px] font-bold text-[#78635A] dark:text-[#BBA798] tabular-nums">
                    {d.pages} syf
                  </span>
                  <div 
                    className="w-full bg-gradient-to-t from-[#742C3C] via-[#9B3B48] to-[#D4AF37] rounded-t-lg transition-all duration-500 group-hover:brightness-110"
                    style={{ height: `${heightPercent}%` }}
                  />
                  <span className="text-[11px] font-semibold text-[#6B5A53] dark:text-[#BBA798] uppercase">
                    {d.dayName}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-[#78635A] dark:text-[#BBA798] text-center">
            Günlük düzenli okumalar haftalık istikrarınızı ve okuma serinizi güçlendirir.
          </p>
        </div>

        {/* Genre-Based Reading Habits */}
        <div data-color="gold" className="dk-color-panel border min-w-0 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif-title font-bold text-lg flex items-center gap-2">
              <PieChart className="w-5 h-5 text-[#895513] dark:text-[#ECC682]" />
              <span>Tür Bazlı Okuma Alışkanlıkları</span>
            </h3>
            <span className="text-xs font-semibold tabular-nums text-[#895513] dark:text-[#ECC682]">
              {categoryStats.length} Farklı Tür
            </span>
          </div>

          {categoryStats.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#78635A] dark:text-[#BBA798] italic">
              Tür dağılımını görmek için kütüphanenize eser ekleyin.
            </p>
          ) : (
            <div className="space-y-4 max-h-60 overflow-y-auto pr-2 scrollbar-thin">
              {categoryStats.map((cat, idx) => {
                const percent = Math.round((cat.pages / Math.max(1, totalPagesRead)) * 100);
                const barWidth = Math.max(8, Math.round((cat.pages / maxCategoryPages) * 100));
                return (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex justify-between gap-2 items-center text-xs font-semibold">
                      <span className="text-[#261E20] dark:text-[#F4E9DD] tabular-nums">{cat.category} ({cat.count} Eser)</span>
                      <span className="text-[#895513] dark:text-[#ECC682] tabular-nums">{cat.pages} sayfa (%{percent})</span>
                    </div>
                    <div className="w-full bg-[#EAD9B8] dark:bg-[#3C3022] h-2 rounded-full overflow-hidden">
                      <div 
                        className="bg-gradient-to-r from-[#742C3C] via-[#9B3B48] to-[#D4AF37] h-full rounded-full transition-all duration-500"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-xs text-[#78635A] dark:text-[#BBA798] text-center">
            Kütüphanenizdeki eserlerin kategorilere ve okunan sayfalara göre dağılımı.
          </p>
        </div>
      </div>
    </div>
  );
};

