import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Flame, BookOpen, Compass, Archive, User, Moon, Sun, Download, ShieldCheck, Sparkles, Plus, Quote as QuoteIcon, FileText, Star, TrendingUp, MessageSquare, X 
} from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { TodayView } from './components/TodayView';
import { LibraryView } from './components/LibraryView';
import { ExploreView } from './components/ExploreView';
import { ArchiveView } from './components/ArchiveView';
import { StatsView } from './components/StatsView';
import { ChatView } from './components/ChatView';
import { ProfileView } from './components/ProfileView';
import { ReaderModal } from './components/ReaderModal';
import { GlobalAddModals } from './components/GlobalAddModals';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { BookDetailModal } from './components/BookDetailModal';
import { StandaloneWidgetView } from './components/StandaloneWidgetView';
import { WidgetView } from './components/WidgetView';
import { MainTab } from './types';
import { OwnerGate } from './components/OwnerGate';
import { AppToastHost } from './components/AppToastHost';


const sections = [
  { id: 'today', label: 'Bugün', icon: Flame },
  { id: 'library', label: 'Kütüphanem', icon: BookOpen },
  { id: 'explore', label: 'Keşfet', icon: Compass },
  { id: 'archive', label: 'Arşiv', icon: Archive },
  { id: 'stats', label: 'İstatistik', icon: TrendingUp },
  { id: 'chat', label: 'Robi', icon: MessageSquare },
  { id: 'profile', label: 'Profil', icon: User },
] satisfies Array<{ id: MainTab; label: string; icon: typeof Flame }>;

function SectionNavigation({ current, select, mobile = false }: {
  current: MainTab; select: (id: MainTab) => void; mobile?: boolean;
}) {
  return (
    <nav aria-label={mobile ? 'Alt gezinme' : 'Ana gezinme'} className={mobile ? 'dk-mobile-nav' : 'dk-desktop-nav'}>
      <div className="dk-nav-links">
        {sections.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => select(id)}
            aria-label={id === 'chat' ? 'Robi, yapay zekâ asistanı' : label}
            aria-current={id === current ? 'page' : undefined}
            data-section={id}
            className="dk-nav-link">
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

function MainAppContent() {
  const isWidgetMode = window.location.search.includes('widget') || 
                       window.location.hash.includes('widget') || 
                       window.location.pathname.endsWith('/widget');

  if (isWidgetMode) {
    return <StandaloneWidgetView />;
  }
  const { 
    activeTab, 
    setActiveTab, 
    activeBookForReader, 
    setActiveBookForReader,
    selectedBookForDetail,
    setSelectedBookForDetail,
    updateBookProgress,
    addQuotation,
    theme,
    toggleTheme,
    notifications,
    newBadgeNotification,
    clearBadgeNotification,
    userProfile,
    setIsAddBookModalOpen,
    setIsAddQuoteModalOpen,
    setIsAddReviewModalOpen,
    setIsAddPoemModalOpen
  } = useApp();

  const [isAddMenuOpen, setIsAddMenuOpen] = React.useState(false);
  const previousTab = React.useRef(activeTab);
  React.useLayoutEffect(() => {
    if (previousTab.current !== activeTab) {
      previousTab.current = activeTab;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [activeTab]);

  return (
    <div data-section={activeTab} className="dk-editorial min-h-dvh flex flex-col selection:bg-[#742C3C] selection:text-white">
      
      {/* Non-overlapping Badge Toast (Positioned safely below header, never covering buttons) */}
      <AnimatePresence>
        {newBadgeNotification && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.8, y: -15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: -15 }}
            className="fixed top-16 right-3 sm:right-6 z-30 flex items-center gap-2.5 bg-gradient-to-r from-[#742C3C] to-[#501e29] text-white pl-2.5 pr-2 py-1.5 rounded-full shadow-2xl border-2 border-[#B79A63] backdrop-blur-md cursor-pointer active:scale-95 transition-transform"
            title="Rozetlerinizi görmek için tıklayın"
            onClick={() => setActiveTab('profile')}
          >
            <span className="text-xl shrink-0 w-8 h-8 rounded-full bg-amber-400/20 border border-amber-400/40 flex items-center justify-center animate-bounce">
              {newBadgeNotification.icon}
            </span>
            <div className="text-left leading-tight">
              <span className="text-[10px] font-bold text-amber-300 block uppercase tracking-wider">Rozet Kazanıldı!</span>
              <span className="text-xs font-bold text-white truncate block max-w-[140px]">{newBadgeNotification.name}</span>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                clearBadgeNotification();
              }}
              className="p-1 rounded-full hover:bg-white/20 text-white/70 hover:text-white transition-colors ml-0.5"
              title="Kapat"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Navigation Header Contract */}
      <header className="dk-topbar sticky top-0 z-40">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-2.5 py-2 sm:gap-3 sm:px-4">
          {/* Brand Title */}
          <button type="button" aria-label="Dijital Kütüphanem, Bugün sayfası"
            onClick={() => setActiveTab('today')}
            className="dk-brand min-w-0 flex items-center gap-1.5 rounded-lg text-left sm:gap-2"
          >
            <img
              src="/icon-192.png"
              alt=""
              className="size-7 shrink-0 rounded-lg object-cover sm:size-8"
            />
            <span className="truncate font-serif-title text-[1.02rem] font-bold leading-tight tracking-tight sm:text-xl">
              Dijital Kütüphanem
            </span>
          </button>

          <SectionNavigation current={activeTab} select={setActiveTab} />

          {/* Right Header Action Controls */}
          <div className="dk-header-actions flex shrink-0 items-center gap-1.5 sm:gap-2">
            <PWAInstallButton />

            <button
              type="button"
              onClick={toggleTheme} data-action-color="gold"
              className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#B79A63]/40 bg-[#F7EFE3] text-[#742C3C] transition-colors hover:bg-[#EBDCC8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9F7548] dark:bg-[#35252A] dark:text-[#E3C58D] dark:hover:bg-[#4A3036]"
              aria-label={theme === 'dark' ? 'Gündüz moduna geç' : 'Gece moduna geç'}
              title={theme === 'dark' ? 'Gündüz moduna geç' : 'Gece moduna geç'}
            >
              {theme === 'dark' ? <Sun aria-hidden="true" className="size-4" /> : <Moon aria-hidden="true" className="size-4" />}
            </button>

            {/* Unified Master "+ Ekle" Dropdown Menu Button */}
            <div className="relative">
              <button
                onClick={() => setIsAddMenuOpen(!isAddMenuOpen)} data-action-color="red"
                className="min-h-10 px-2 sm:px-3.5 rounded-xl bg-[#742C3C] text-white text-xs font-bold shadow-sm hover:bg-[#5D2330] transition-all flex items-center gap-1.5 active:scale-95 border border-[#B79A63]/30"
                title="İçerik Ekle Menüsü"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{activeTab === 'library' ? 'İçerik' : 'Ekle'}</span>
              </button>

              {isAddMenuOpen && (
                <>
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setIsAddMenuOpen(false)} 
                  />
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-[#1E1E1E] shadow-2xl border border-black/10 dark:border-white/10 p-2 z-50 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                    <button
                      onClick={() => { setIsAddBookModalOpen(true); setIsAddMenuOpen(false); }}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold hover:bg-[#742C3C]/10 hover:text-[#742C3C] dark:hover:text-[#B79A63] transition-colors flex items-center gap-2 text-slate-800 dark:text-slate-200"
                    >
                      <BookOpen className="w-4 h-4 text-[#742C3C] dark:text-[#B79A63] shrink-0" />
                      <span>📖 Yeni Kitap Ekle</span>
                    </button>

                    <button
                      onClick={() => { setIsAddQuoteModalOpen(true); setIsAddMenuOpen(false); }}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold hover:bg-[#742C3C]/8 dark:hover:bg-[#DABC8D]/10 hover:text-[#742C3C] dark:hover:text-[#E6CA9C] transition-colors flex items-center gap-2 text-slate-800 dark:text-slate-200"
                    >
                      <QuoteIcon className="w-4 h-4 text-[#742C3C] dark:text-[#DABC8D] shrink-0" />
                      <span>💬 Yeni Alıntı Ekle</span>
                    </button>

                    <button
                      onClick={() => { setIsAddPoemModalOpen(true); setIsAddMenuOpen(false); }}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold hover:bg-[#742C3C]/8 dark:hover:bg-[#DABC8D]/10 hover:text-[#742C3C] dark:hover:text-[#E6CA9C] transition-colors flex items-center gap-2 text-slate-800 dark:text-slate-200"
                    >
                      <FileText className="w-4 h-4 text-[#742C3C] dark:text-[#DABC8D] shrink-0" />
                      <span>✍️ Yeni Şiir Ekle</span>
                    </button>

                    <button
                      onClick={() => { setIsAddReviewModalOpen(true); setIsAddMenuOpen(false); }}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold hover:bg-[#742C3C]/8 dark:hover:bg-[#DABC8D]/10 hover:text-[#742C3C] dark:hover:text-[#E6CA9C] transition-colors flex items-center gap-2 text-slate-800 dark:text-slate-200"
                    >
                      <Star className="w-4 h-4 text-[#742C3C] dark:text-[#DABC8D] shrink-0" />
                      <span>⭐ Yeni İnceleme Ekle</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main View Container */}
      <main className="dk-section-main mx-auto w-full max-w-6xl min-w-0 flex-1 px-3 pt-4 sm:px-5 sm:pt-6">
        {activeTab === 'today' && <TodayView />}
        {activeTab === 'library' && <LibraryView />}
        {activeTab === 'explore' && <ExploreView />}
        {activeTab === 'archive' && <ArchiveView />}
        {activeTab === 'stats' && <StatsView />}
        {activeTab === 'chat' && <ChatView />}
        {activeTab === 'profile' && <ProfileView />}
      </main>

      {/* Global Creation Modals Overlay */}
      <GlobalAddModals />


      {/* Reader Modal Overlay when active */}
      {activeBookForReader && (
        <ReaderModal 
          book={activeBookForReader}
          onClose={() => setActiveBookForReader(null)}
          onUpdatePage={(bookId, page) => updateBookProgress(bookId, page)}
          onAddQuote={(quoteText, pageNum, note) => {
            addQuotation(quoteText, pageNum, note, activeBookForReader.id, activeBookForReader.title, activeBookForReader.author);
          }}
        />
      )}

      {/* Book Detail Modal */}
      <BookDetailModal 
        book={selectedBookForDetail}
        onClose={() => setSelectedBookForDetail(null)}
      />

      {/* Offline Status Notice */}
      <OfflineIndicator />

      <AppToastHost />

      <SectionNavigation current={activeTab} select={setActiveTab} mobile />
    </div>
  );
}

function LibraryApp() {
  const isWidget = typeof window !== 'undefined' && (
    window.location.pathname.startsWith('/widget') || 
    new URLSearchParams(window.location.search).get('view') === 'widget'
  );

  if (isWidget) {
    return <WidgetView />;
  }

  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}

export default function App() {
  return <OwnerGate><LibraryApp /></OwnerGate>;
}
