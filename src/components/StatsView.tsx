import React, { useMemo } from 'react';
import { 
  TrendingUp, BarChart3, PieChart, BookOpen, Award, Flame, Calendar, Sparkles, Clock, CheckCircle2, Layers 
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const StatsView: React.FC = () => {
  const { userBooks, readingSessions, quotations, reviews } = useApp();

  // Calculations
  const totalBooks = userBooks.length;
  const completedBooks = userBooks.filter(b => b.status === 'completed').length;
  const readingBooks = userBooks.filter(b => b.status === 'reading').length;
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
  const avgDailySpeed = Math.round(totalWeekPages / 7);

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
      <div className="dk-color-hero space-y-3 rounded-2xl border border-[#A78254]/30 bg-[#FCF6EC] p-3 sm:space-y-4 sm:p-5 dark:border-[#B79A63]/25 dark:bg-[#2A2023] relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-[radial-gradient(circle,_var(--tw-gradient-stops))] from-[#B79A63]/10 to-transparent pointer-events-none" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 relative z-10">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-widest text-[#775942] dark:text-[#D2B78E]">
              <TrendingUp className="w-4 h-4 text-[#B79A63]" />
              <span>İlim ve Okuma Analitiği</span>
            </div>
            <h1 className="font-serif-title text-[1.7rem] font-bold leading-tight tracking-[-0.035em] text-[#6B2735] dark:text-[#F2DDBB] sm:text-4xl">
              Okuma İstatistikleri ve Alışkanlıklar
            </h1>
            <p className="text-xs sm:text-sm max-w-xl text-[#725F55] dark:text-[#C9B8AA]">
              Okuma hızınız, haftalık ilerleme performansınız ve tür bazlı kütüphane dağılımınızın görsel analizi.
            </p>
          </div>

          <div className="flex min-w-0 items-center gap-3 rounded-xl px-3 py-2 border border-[#A78254]/25 bg-[#FFFCF7] dark:border-[#B79A63]/25 dark:bg-[#251D20]">
            <Award className="w-8 h-8 text-[#B79A63]" />
            <div>
              <span className="text-[10px] block uppercase font-bold text-[#725F55] dark:text-[#C9B8AA]">Genel Tamamlama</span>
              <span className="text-lg font-serif-title font-bold text-[#6B2735] dark:text-[#F2DDBB]">%{completionRate} Başarı</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Metrics Grid */}
      <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
        <div data-color="rose" className="dk-color-panel dk-color-metric border border-[#A78254]/25 bg-[#FFFCF7] dark:border-[#B79A63]/25 dark:bg-[#251D20] min-w-0 rounded-xl p-3 sm:p-4 space-y-1">
          <span className="text-xs text-[#725F55] dark:text-[#C9B8AA] font-medium">Toplam Eser</span>
          <p className="text-2xl font-serif-title font-bold text-[#742C3C] dark:text-[#B79A63]">{totalBooks} Kitap</p>
          <p className="text-[11px] text-[#725F55] dark:text-[#C9B8AA]">{completedBooks} Tamamlanan</p>
        </div>

        <div data-color="blue" className="dk-color-panel dk-color-metric border border-[#A78254]/25 bg-[#FFFCF7] dark:border-[#B79A63]/25 dark:bg-[#251D20] min-w-0 rounded-xl p-3 sm:p-4 space-y-1">
          <span className="text-xs text-[#725F55] dark:text-[#C9B8AA] font-medium">Okunan Sayfa</span>
          <p className="text-2xl font-serif-title font-bold text-[#742C3C] dark:text-[#B79A63]">{totalPagesRead.toLocaleString('tr-TR')} syf</p>
          <p className="text-[11px] text-[#725F55] dark:text-[#C9B8AA]">Aktif Kütüphane</p>
        </div>

        <div data-color="green" className="dk-color-panel dk-color-metric border border-[#A78254]/25 bg-[#FFFCF7] dark:border-[#B79A63]/25 dark:bg-[#251D20] min-w-0 rounded-xl p-3 sm:p-4 space-y-1">
          <span className="text-xs text-[#725F55] dark:text-[#C9B8AA] font-medium">Okuma İstikrarı</span>
          <p className="text-2xl font-serif-title font-bold text-emerald-600 dark:text-emerald-400">Yüksek</p>
          <p className="text-[11px] text-[#725F55] dark:text-[#C9B8AA]">Son 7 Günlük Performans</p>
        </div>

        <div data-color="gold" className="dk-color-panel dk-color-metric border border-[#A78254]/25 bg-[#FFFCF7] dark:border-[#B79A63]/25 dark:bg-[#251D20] min-w-0 rounded-xl p-3 sm:p-4 space-y-1">
          <span className="text-xs text-[#725F55] dark:text-[#C9B8AA] font-medium">En Çok Okunan Yazar</span>
          <p className="text-sm font-serif-title font-bold text-amber-600 dark:text-amber-400 mt-1 [overflow-wrap:anywhere]">Ahmet Hamdi Tanpınar</p>
          <p className="text-[11px] text-[#725F55] dark:text-[#C9B8AA]">Kütüphanede 3 Eser</p>
        </div>
      </div>

      {/* Journey Summary */}
      <div className="border border-[#A78254]/25 bg-[#FFFCF7] dark:border-[#B79A63]/25 dark:bg-[#251D20] rounded-xl p-3 sm:p-5">
        <h3 className="font-serif-title font-bold text-base text-[#742C3C] dark:text-[#B79A63] mb-3 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-500" />
          <span>Okuma Yolculuğu Özeti</span>
        </h3>
        <p className="text-xs md:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          Kütüphanenizdeki {totalBooks} eserin {completedBooks} tanesini tamamlayarak önemli bir entelektüel mesafe katettiniz. 
          En çok {categoryStats[0]?.category || 'Edebiyat'} alanına odaklandığınız görünüyor. 
          Okuma disiplininizi korumaya devam ederek 40 yıllık planınızın hedeflerine adım adım yaklaşıyorsunuz.
        </p>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Progress Chart (Last 7 Days) */}
        <div className="border border-[#A78254]/25 bg-[#FFFCF7] dark:border-[#B79A63]/25 dark:bg-[#251D20] min-w-0 rounded-xl p-3 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#B79A63] flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#B79A63]" />
              <span>Haftalık Okuma İlerlemesi (Son 7 Gün)</span>
            </h3>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#742C3C]/10 text-[#742C3C] dark:text-[#B79A63]">
              Toplam: {totalWeekPages} Sayfa
            </span>
          </div>

          <div className="h-52 flex items-end justify-between gap-1.5 pt-4 pb-2 sm:gap-3 sm:px-2 border-b border-black/5 dark:border-white/5">
            {last7DaysData.map((d, idx) => {
              const heightPercent = Math.max(12, Math.round((d.pages / maxWeeklyPages) * 100));
              return (
                <div key={idx} className="min-w-0 flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                  <span className="text-[10px] font-bold text-[#725F55] dark:text-[#C9B8AA] tabular-nums">
                    {d.pages} syf
                  </span>
                  <div 
                    className="w-full bg-gradient-to-t from-[#742C3C] to-[#B79A63] rounded-t-xl transition-all duration-500 group-hover:brightness-110 shadow-sm"
                    style={{ height: `${heightPercent}%` }}
                  />
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-[#725F55] dark:text-[#C9B8AA] uppercase">
                    {d.dayName}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-[#725F55] dark:text-[#C9B8AA] text-center">
            Haftalık istikrarınız okuma serinizi (streak) güçlendirir ve ilim yolculuğunuzu kalıcı kılar.
          </p>
        </div>

        {/* Genre-Based Reading Habits (Tür Bazlı Alışkanlıklar) */}
        <div className="border border-[#A78254]/25 bg-[#FFFCF7] dark:border-[#B79A63]/25 dark:bg-[#251D20] min-w-0 rounded-xl p-3 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#B79A63] flex items-center gap-2">
              <PieChart className="w-5 h-5 text-[#B79A63]" />
              <span>Tür Bazlı Okuma Alışkanlıkları</span>
            </h3>
            <span className="text-xs font-semibold text-[#725F55] dark:text-[#C9B8AA]">{categoryStats.length} Farklı Tür</span>
          </div>

          <div className="space-y-4 max-h-60 overflow-y-auto pr-2 scrollbar-thin">
            {categoryStats.map((cat, idx) => {
              const percent = Math.round((cat.pages / Math.max(1, totalPagesRead)) * 100);
              const barWidth = Math.max(8, Math.round((cat.pages / maxCategoryPages) * 100));
              return (
                <div key={idx} className="space-y-1.5">
                  <div className="flex justify-between gap-2 items-center text-xs font-semibold">
                    <span className="text-slate-800 dark:text-slate-200">{cat.category} ({cat.count} Eser)</span>
                    <span className="text-[#742C3C] dark:text-[#B79A63]">{cat.pages} sayfa (%{percent})</span>
                  </div>
                  <div className="w-full bg-[#EEE0CD] dark:bg-[#3B2B30] h-2.5 rounded-full overflow-hidden">
                    <div 
                      className="bg-gradient-to-r from-[#742C3C] to-[#B79A63] h-full rounded-full transition-all duration-500"
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-[#725F55] dark:text-[#C9B8AA] text-center">
            Kütüphanenizdeki eserlerin kategorilere ve okunan sayfalara göre dağılım yüzdeleri.
          </p>
        </div>
      </div>
    </div>
  );
};
