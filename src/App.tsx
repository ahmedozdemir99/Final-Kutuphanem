import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Flame, BookOpen, Compass, Archive, User, Moon, Sun, Plus, Quote as QuoteIcon, FileText, Star, TrendingUp, MessageSquare, X, LayoutGrid, ChevronRight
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

const mobilePrimarySections: Array<{ id: Extract<MainTab, 'today' | 'library' | 'explore' | 'chat'>; label: string; icon: typeof Flame }> = [
  { id: 'today', label: 'Bugün', icon: Flame },
  { id: 'library', label: 'Kütüphane', icon: BookOpen },
  { id: 'explore', label: 'Keşfet', icon: Compass },
  { id: 'chat', label: 'Robi', icon: MessageSquare },
];

const mobileMenuSections: Array<{ id: Extract<MainTab, 'archive' | 'stats' | 'profile'>; label: string; description: string; icon: typeof Archive }> = [
  { id: 'archive', label: 'Arşiv', description: 'Alıntılar, şiirler, incelemeler ve sözlük', icon: Archive },
  { id: 'stats', label: 'İstatistik', description: 'Okuma grafikleri ve tür analizi', icon: TrendingUp },
  { id: 'profile', label: 'Profil ve Yedekleme', description: 'Hedefler, rozetler ve bulut yedeği', icon: User },
];

function SectionNavigation({
  current,
  select,
  mobile = false,
  menuOpen = false,
  onToggleMenu,
}: {
  current: MainTab;
  select: (id: MainTab) => void;
  mobile?: boolean;
  menuOpen?: boolean;
  onToggleMenu?: () => void;
}) {
  if (mobile) {
    const isSecondarySection = current === 'archive' || current === 'stats' || current === 'profile';
    return (
      <nav aria-label="Alt gezinme" className="dk-mobile-nav">
        <div className="dk-nav-links">
          {mobilePrimarySections.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => select(id)}
              aria-label={id === 'chat' ? 'Robi, yapay zekâ asistanı' : id === 'library' ? 'Kütüphanem' : label}
              aria-current={id === current && !menuOpen ? 'page' : undefined}
              data-section={id}
              className="dk-nav-link"
            >
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={onToggleMenu}
            aria-label="Diğer sayfalar menüsü"
            aria-expanded={menuOpen}
            aria-current={isSecondarySection || menuOpen ? 'page' : undefined}
            data-section={isSecondarySection ? current : 'menu'}
            className="dk-nav-link"
          >
            <LayoutGrid aria-hidden="true" />
            <span>Menü</span>
          </button>
        </div>
      </nav>
    );
  }

  return (
    <nav aria-label="Ana gezinme" className="dk-desktop-nav">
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
    newBadgeNotification,
    clearBadgeNotification,
    setIsAddBookModalOpen,
    setIsAddQuoteModalOpen,
    setIsAddReviewModalOpen,
    setIsAddPoemModalOpen
  } = useApp();

  const [isAddMenuOpen, setIsAddMenuOpen] = React.useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const previousTab = React.useRef(activeTab);

  React.useLayoutEffect(() => {
    if (previousTab.current !== activeTab) {
      previousTab.current = activeTab;
      setIsMobileMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [activeTab]);

  React.useEffect(() => {
    if (!isMobileMenuOpen && !isAddMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMobileMenuOpen(false);
        setIsAddMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileMenuOpen, isAddMenuOpen]);

  const handleSelectTab = (id: MainTab) => {
    setIsMobileMenuOpen(false);
    setActiveTab(id);
  };

  return (
    <div data-section={activeTab} className="dk-editorial min-h-dvh flex flex-col selection:bg-[#742C3C] selection:text-white">
      
      {/* Non-overlapping Badge Toast (Positioned safely below header, never covering buttons) */}
      <AnimatePresence>
        {newBadgeNotification && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.8, y: -15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: -15 }}
            className="fixed top-16 right-3 sm:right-6 z-30 flex items-center gap-2.5 bg-gradient-to-r from-[#742C3C] to-[#501e29] text-white pl-2.5 pr-2 py-1.5 rounded-full shadow-2xl border border-[#B79A63] backdrop-blur-md cursor-pointer active:scale-95 transition-transform"
            title="Rozetlerinizi görmek için tıklayın"
            onClick={() => handleSelectTab('profile')}
          >
            <span className="text-xl shrink-0 w-8 h-8 rounded-full bg-amber-400/20 border border-amber-400/40 flex items-center justify-center">
              {newBadgeNotification.icon}
            </span>
            <div className="text-left leading-tight">
              <span className="text-[10px] font-bold text-amber-300 block uppercase tracking-wider">Rozet Kazanıldı</span>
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
            onClick={() => handleSelectTab('today')}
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

          <SectionNavigation current={activeTab} select={handleSelectTab} />

          {/* Right Header Action Controls */}
          <div className="dk-header-actions flex shrink-0 items-center gap-1.5 sm:gap-2">
            <PWAInstallButton />

            <button
              type="button"
              onClick={toggleTheme} data-action-color="gold"
              className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#A78254]/30 bg-[#F4ECE0] text-[#742C3C] transition-colors hover:bg-[#EAE0D0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A713C] dark:border-[#C2A06E]/25 dark:bg-[#2A2023] dark:text-[#E6CA9C] dark:hover:bg-[#382A2E]"
              aria-label={theme === 'dark' ? 'Gündüz moduna geç' : 'Gece moduna geç'}
              title={theme === 'dark' ? 'Gündüz moduna geç' : 'Gece moduna geç'}
            >
              {theme === 'dark' ? <Sun aria-hidden="true" className="size-4" /> : <Moon aria-hidden="true" className="size-4" />}
            </button>

            {/* Unified Master "+ Ekle" Dropdown Menu Button */}
            <div className="relative">
              <button
                onClick={() => setIsAddMenuOpen(!isAddMenuOpen)} data-action-color="red"
                className="h-10 px-2.5 sm:px-3.5 rounded-xl bg-[#742C3C] text-white text-xs font-bold shadow-sm hover:bg-[#5D2330] transition-all flex items-center gap-1.5 active:scale-95 border border-[#B79A63]/30"
                title="İçerik Ekle Menüsü"
                aria-expanded={isAddMenuOpen}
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
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#FFFCF6] dark:bg-[#221B1D] shadow-2xl border border-[#A78254]/25 dark:border-[#C2A06E]/25 p-2 z-50 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                    <button
                      onClick={() => { setIsAddBookModalOpen(true); setIsAddMenuOpen(false); }}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold hover:bg-[#742C3C]/10 hover:text-[#742C3C] dark:hover:bg-[#E6CA9C]/10 dark:hover:text-[#E6CA9C] transition-colors flex items-center gap-2.5 text-[#261E20] dark:text-[#F4E9DD]"
                    >
                      <BookOpen className="w-4 h-4 text-[#742C3C] dark:text-[#E6CA9C] shrink-0" />
                      <span>Yeni Kitap Ekle</span>
                    </button>

                    <button
                      onClick={() => { setIsAddQuoteModalOpen(true); setIsAddMenuOpen(false); }}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold hover:bg-[#742C3C]/10 hover:text-[#742C3C] dark:hover:bg-[#E6CA9C]/10 dark:hover:text-[#E6CA9C] transition-colors flex items-center gap-2.5 text-[#261E20] dark:text-[#F4E9DD]"
                    >
                      <QuoteIcon className="w-4 h-4 text-[#742C3C] dark:text-[#E6CA9C] shrink-0" />
                      <span>Yeni Alıntı Ekle</span>
                    </button>

                    <button
                      onClick={() => { setIsAddPoemModalOpen(true); setIsAddMenuOpen(false); }}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold hover:bg-[#742C3C]/10 hover:text-[#742C3C] dark:hover:bg-[#E6CA9C]/10 dark:hover:text-[#E6CA9C] transition-colors flex items-center gap-2.5 text-[#261E20] dark:text-[#F4E9DD]"
                    >
                      <FileText className="w-4 h-4 text-[#742C3C] dark:text-[#E6CA9C] shrink-0" />
                      <span>Yeni Şiir Ekle</span>
                    </button>

                    <button
                      onClick={() => { setIsAddReviewModalOpen(true); setIsAddMenuOpen(false); }}
                      className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold hover:bg-[#742C3C]/10 hover:text-[#742C3C] dark:hover:bg-[#E6CA9C]/10 dark:hover:text-[#E6CA9C] transition-colors flex items-center gap-2.5 text-[#261E20] dark:text-[#F4E9DD]"
                    >
                      <Star className="w-4 h-4 text-[#742C3C] dark:text-[#E6CA9C] shrink-0" />
                      <span>Yeni İnceleme Ekle</span>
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

      {/* Mobile Secondary Navigation Drawer (Arşiv, İstatistik, Profil ve Yedekleme) */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] lg:hidden"
              aria-hidden="true"
            />
            <motion.div
              role="dialog"
              aria-label="Diğer sayfalar"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-x-3 bottom-[calc(var(--dk-bottom-nav)+0.5rem)] z-50 rounded-2xl border border-[#A78254]/30 bg-[#FFFCF6] p-2.5 shadow-2xl dark:border-[#C2A06E]/30 dark:bg-[#221B1D] lg:hidden"
            >
              <div className="mb-1.5 flex items-center justify-between px-2 pt-0.5">
                <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#78635A] dark:text-[#BBA798]">
                  Diğer Bölümler
                </span>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Menüyü kapat"
                  className="grid size-8 place-items-center rounded-lg text-[#78635A] hover:bg-[#742C3C]/10 hover:text-[#742C3C] dark:text-[#C9B8AA] dark:hover:bg-white/10"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="space-y-1">
                {mobileMenuSections.map(({ id, label, description, icon: Icon }) => {
                  const isActive = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleSelectTab(id)}
                      className={`flex w-full min-h-12 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'bg-[#742C3C] text-white dark:bg-[#8E3549]'
                          : 'text-[#261E20] hover:bg-[#F4ECE0] dark:text-[#F4E9DD] dark:hover:bg-[#2E2427]'
                      }`}
                    >
                      <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${
                        isActive
                          ? 'bg-white/15 text-[#F6E2BA]'
                          : 'bg-[#F4ECE0] text-[#742C3C] dark:bg-[#2D2326] dark:text-[#E6CA9C]'
                      }`}>
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold leading-tight">{label}</span>
                        <span className={`mt-0.5 block truncate text-[11px] ${
                          isActive ? 'text-white/80' : 'text-[#78635A] dark:text-[#BBA798]'
                        }`}>
                          {description}
                        </span>
                      </span>
                      <ChevronRight className={`size-4 shrink-0 ${isActive ? 'text-white/80' : 'text-[#9B8579]'}`} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <SectionNavigation
        current={activeTab}
        select={handleSelectTab}
        mobile
        menuOpen={isMobileMenuOpen}
        onToggleMenu={() => setIsMobileMenuOpen(prev => !prev)}
      />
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
