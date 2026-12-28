import React from 'react';
import { Quote, Flame, BookOpen, GraduationCap, ExternalLink, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getWisdomDateLabel } from '../data/dailyWisdomData';
import { useDailyWisdom } from '../data/useDailyWisdom';

export const StandaloneWidgetView: React.FC = () => {
  const { userProfile, userBooks, readingSessions, quranProgress } = useApp();

  const { date: wisdomDate, wisdom: activeWisdom } = useDailyWisdom();

  // Metric 1: Book Reading Today
  const todayStr = new Date().toISOString().split('T')[0];
  const todaySessions = readingSessions.filter(s => s.date === todayStr);
  const totalPagesToday = todaySessions.reduce((acc, curr) => acc + curr.pagesRead, 0);
  const targetPages = userProfile.dailyTargetPages || 40;
  const bookPercentage = Math.min(100, Math.round((totalPagesToday / targetPages) * 100));

  // Metric 2: Quran Hatim Progress
  const completedJuzCount = quranProgress.completedJuzs?.length || 0;
  const hatimPercentage = Math.round((completedJuzCount / 30) * 100);
  const quranPage = quranProgress.lastReadPage || 1;
  const currentHizb = Math.ceil(quranPage / 10);

  // Metric 3: 40-Year Curriculum Progress
  const completedBooks = userBooks.filter(b => b.status === 'completed').length;
  const totalCurriculumGoal = 1024;
  const curriculumPercentage = (completedBooks / totalCurriculumGoal) * 100;
  const formattedCurriculumPercent = curriculumPercentage < 1 ? curriculumPercentage.toFixed(1) : Math.round(curriculumPercentage);

  return (
    <div 
      onClick={() => {
        // Open main app top-level
        window.location.href = window.location.origin;
      }}
      className="min-h-screen w-full bg-[#18050B] text-white p-3 md:p-4 flex flex-col justify-between select-none cursor-pointer overflow-hidden font-sans border-4 border-[#84A0C4]/40"
    >
      {/* WIDGET TOP BRAND BAR */}
      <div className="flex justify-between items-center border-b border-[#84A0C4]/30 pb-2">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-[#84A0C4] text-slate-950 font-serif font-bold text-xs flex items-center justify-center shadow-sm">
            📖
          </div>
          <span className="font-serif-title font-bold text-xs md:text-sm tracking-wider text-[#84A0C4]">
            DİJİTAL KÜTÜPHANEM
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-full bg-[#84A0C4]/20 text-[#84A0C4] text-[10px] font-bold border border-[#84A0C4]/30 flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5" />
            <span>Canlı Günlük Takip</span>
          </span>
        </div>
      </div>

      {/* TOP FEATURED: GÜNÜN VECİZESİ & HİKMETLİ SÖZÜ */}
      <div className="my-2 p-3 rounded-2xl bg-gradient-to-r from-black/40 via-[#2C0C16]/60 to-black/40 border border-[#84A0C4]/30 shadow-lg space-y-1">
        <div className="flex items-center justify-between text-[10px] font-bold text-[#84A0C4] uppercase tracking-wider">
          <span className="flex items-center gap-1">
            <Quote className="w-3 h-3 fill-current" />
            <span>Günün Veciz Sözü</span>
          </span>
          <span className="opacity-70">{getWisdomDateLabel(wisdomDate)}</span>
        </div>

        <p className="text-xs md:text-sm font-serif italic text-white/95 leading-snug line-clamp-2">
          "{activeWisdom.text}"
        </p>

        <div className="text-right">
          <span className="text-[11px] font-semibold text-[#84A0C4] font-serif">
            — {activeWisdom.source}
          </span>
        </div>
      </div>

      {/* THREE METRICS GRID (MATCHING THE USER'S ATTACHED SCREENSHOT EXACTLY) */}
      <div className="grid grid-cols-3 gap-2 my-1">
        {/* METRIC 1: KİTAP */}
        <div className="p-2.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col items-center justify-between text-center space-y-1">
          <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1">
            <Flame className="w-3 h-3 text-rose-400 fill-current" />
            <span>1. KİTAP</span>
          </span>

          {/* Radial Progress Badge */}
          <div className="relative w-12 h-12 rounded-full border-4 border-[#84A0C4] flex items-center justify-center bg-black/50 shadow-inner">
            <div className="text-center leading-none">
              <span className="text-[11px] font-bold text-[#84A0C4] block">%{bookPercentage}</span>
              <span className="text-[10px] text-slate-400 uppercase">TAMAM</span>
            </div>
          </div>

          <div className="text-[10px] text-slate-300">
            <strong className="text-white text-xs">{totalPagesToday}</strong> / {targetPages} syf
            <span className="block text-[10px] text-slate-400">Günlük Okuma</span>
          </div>
        </div>

        {/* METRIC 2: KUR'AN */}
        <div className="p-2.5 rounded-2xl bg-black/40 border border-emerald-500/20 flex flex-col items-center justify-between text-center space-y-1">
          <span className="text-[11px] font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-1">
            <BookOpen className="w-3 h-3 text-emerald-400" />
            <span>2. KUR'AN</span>
          </span>

          {/* Radial Progress Badge */}
          <div className="relative w-12 h-12 rounded-full border-4 border-emerald-500 flex items-center justify-center bg-black/50 shadow-inner">
            <div className="text-center leading-none">
              <span className="text-[11px] font-bold text-emerald-400 block">%{hatimPercentage}</span>
              <span className="text-[10px] text-slate-400 uppercase">HATİM</span>
            </div>
          </div>

          <div className="text-[10px] text-slate-300">
            <strong className="text-white text-xs">{quranProgress.pagesReadToday || 0}</strong> / 1 Hizb
            <span className="block text-[10px] text-emerald-400/90">{currentHizb}. Hizb (Syf {quranPage}/604)</span>
          </div>
        </div>

        {/* METRIC 3: İLİM */}
        <div className="p-2.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col items-center justify-between text-center space-y-1">
          <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1">
            <GraduationCap className="w-3 h-3 text-sky-400" />
            <span>3. İLİM</span>
          </span>

          {/* Radial Progress Badge */}
          <div className="relative w-12 h-12 rounded-full border-4 border-sky-500 flex items-center justify-center bg-black/50 shadow-inner">
            <div className="text-center leading-none">
              <span className="text-[11px] font-bold text-sky-400 block">%{formattedCurriculumPercent}</span>
              <span className="text-[10px] text-slate-400 uppercase">40 YIL</span>
            </div>
          </div>

          <div className="text-[10px] text-slate-300">
            <strong className="text-white text-xs">{completedBooks}</strong> Eser
            <span className="block text-[10px] text-slate-400">1024 Katalog</span>
          </div>
        </div>
      </div>

      {/* FOOTER ACTION BAR */}
      <div className="pt-2 border-t border-white/10 flex justify-between items-center text-[11px] text-[#84A0C4]">
        <span className="flex items-center gap-1 opacity-80">
          <span>Uygulamaya Git</span>
          <ExternalLink className="w-3 h-3" />
        </span>
        <span className="text-[10px] text-slate-400 font-mono">
          Her 30 dk canlı güncellenir
        </span>
      </div>
    </div>
  );
};
