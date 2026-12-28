import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Maximize2, Minimize2, 
  Bookmark, Copy, Sun, Moon, BookOpen, Quote, Sparkles, Check, 
  FileText, Paperclip, MoveHorizontal, RefreshCcw, Eye, EyeOff, Compass, UploadCloud,
  Maximize, Minimize, Smartphone, Volume2, VolumeX, Headphones, Play, Pause
} from 'lucide-react';
import { UserBook } from '../types';
import { PdfViewer } from './PdfViewer';
import { EpubViewer } from './EpubViewer';
import { readLocalBookFile } from '../lib/bookMedia';
import { getBookFileFromIDB } from '../lib/indexedDb';
import { listPhonePdfBookIds, openPhonePdf } from '../lib/phonePdfFolder';
import { useApp } from '../context/AppContext';
import { VOICE_PRESETS, speakVoiceText, stopAllSpeech, VoicePreset } from '../lib/speechEngine';
import { notifyAppToast } from '../lib/appToast';

const loadBookBookmarks = (bookId: string): number[] => {
  try {
    const raw = localStorage.getItem(`dk_bookmarks_${bookId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed
          .map(value => Number(value))
          .filter(value => Number.isInteger(value) && value >= 1)
      )
    ).sort((a, b) => a - b);
  } catch {
    return [];
  }
};

function getLockedZoom(bookId: string) {
  try {
    const stored = Number(localStorage.getItem(`dk_pdf_locked_zoom_${bookId}`));
    if (Number.isFinite(stored) && stored >= 50 && stored <= 350) return stored;
  } catch {}
  return null;
}

interface ReaderModalProps {
  book: UserBook;
  onClose: () => void;
  onUpdatePage: (bookId: string, newPage: number) => void;
  onAddQuote: (quoteText: string, pageNum: number, note?: string) => void;
}

export const ReaderModal: React.FC<ReaderModalProps> = ({
  book,
  onClose,
  onUpdatePage,
  onAddQuote
}) => {
  const { userProfile, attachBookFile } = useApp();
  const [activeBook, setActiveBook] = useState<UserBook>(book);

  const [pdfToolsHost, setPdfToolsHost] = useState<HTMLDivElement | null>(null);
  const [fileResolved, setFileResolved] = useState(false);
  const [fileUnavailable, setFileUnavailable] = useState(false);
  const fileChangeRevision = useRef(0);
  const pageClampedTo = useRef<number | null>(null);

  // Auto-restore fresh blob object URL from IndexedDB on mount
  useEffect(() => {
    let isMounted = true;
    let restoredUrl: string | undefined;
    const revision = fileChangeRevision.current;
    setFileResolved(false);
    setFileUnavailable(false);
    async function restoreBookFile() {
      // An explicit attachment must win over a folder match for the same book.
      const idbFile = await getBookFileFromIDB(book.id) ?? await openPhonePdf(book.id) ?? await readLocalBookFile(book);
      const folderLinked = !idbFile && await listPhonePdfBookIds().then(ids => ids.has(book.id)).catch(() => false);
      if (!isMounted || revision !== fileChangeRevision.current) {
        if (idbFile) URL.revokeObjectURL(idbFile.objectUrl);
        return;
      }
      if (idbFile) {
        restoredUrl = idbFile.objectUrl;
        setActiveBook(prev => ({
          ...prev,
          fileStorageUrl: idbFile.objectUrl,
          fileName: idbFile.fileName,
          fileType: idbFile.fileType
        }));
      } else if (book.fileStorageUrl?.startsWith('blob:') || (!book.fileStorageUrl && (book.fileName || folderLinked))) {
        setFileUnavailable(true);
      }
      setFileResolved(true);
    }
    void restoreBookFile().catch(() => { if (isMounted && revision === fileChangeRevision.current) { setFileUnavailable(true); setFileResolved(true); } });
    return () => { isMounted = false; if (restoredUrl) URL.revokeObjectURL(restoredUrl); };
  }, [book.id]);

  // Initialize page to the saved page progress (restores exactly where user left off)
  const getInitialPage = () => {
    try {
      const stored = localStorage.getItem(`dk_last_page_${book.id}`);
      if (stored) {
        const p = parseInt(stored, 10);
        if (!isNaN(p) && p > 0) return p;
      }
    } catch {}
    return book.currentPage && book.currentPage > 0 ? book.currentPage : 1;
  };

  const [currentPage, setCurrentPage] = useState<number>(getInitialPage);
  
  // Sync page, outline, and bookmarks when switching to a different book
  useEffect(() => {
    pageClampedTo.current = null;
    setActiveBook(book);
    setDocumentOutline([]);
    setCurrentPage(getInitialPage());
    setBookmarks(loadBookBookmarks(book.id));
  }, [book.id]);

  const [totalPages, setTotalPages] = useState<number>(() => Math.max(book.totalPages || 100, getInitialPage()));
  
  // PDF Zoom level & Dimensions
  const [zoomLevel, setZoomLevel] = useState(() => getLockedZoom(book.id) ?? 100);
  const [zoomLocked, setZoomLocked] = useState(() => getLockedZoom(book.id) !== null);
  useEffect(() => {
    if (!zoomLocked) return;
    try { localStorage.setItem(`dk_pdf_locked_zoom_${book.id}`, String(zoomLevel)); } catch {}
  }, [book.id, zoomLocked, zoomLevel]);
  const [pdfDimensions, setPdfDimensions] = useState<{ width: number; height: number } | null>(null);
  const [hasAutoFitted, setHasAutoFitted] = useState<boolean>(false);

  // Fullscreen & Dedicated Fullscreen Reading Mode
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isZenMode, setIsZenMode] = useState<boolean>(false);

  // Reader theme state (synced with app or localStorage)
  const [readerTheme, setReaderTheme] = useState<'ivory' | 'dark' | 'sepia'>(() => {
    try {
      const saved = localStorage.getItem('dk_reader_theme');
      if (saved === 'dark' || saved === 'sepia' || saved === 'ivory') {
        return saved;
      }
    } catch {}
    return userProfile?.theme === 'dark' ? 'dark' : 'ivory';
  });

  const [fontSize, setFontSize] = useState<number>(18);
  const [lineHeight] = useState<number>(1.6);
  const [selectedText, setSelectedText] = useState<string>('');
  const [quoteNote, setQuoteNote] = useState<string>('');
  const [showQuoteModal, setShowQuoteModal] = useState<boolean>(false);
  const [bookmarks, setBookmarks] = useState<number[]>(() => loadBookBookmarks(book.id));
  const [documentOutline, setDocumentOutline] = useState<{ title: string; page: number; level: number }[]>([]);
  const [showToc, setShowToc] = useState<boolean>(false);
  const [showThemeMenu, setShowThemeMenu] = useState<boolean>(false);
  const [copiedSuccess, setCopiedSuccess] = useState<boolean>(false);
  const [isUploadingPdf, setIsUploadingPdf] = useState<boolean>(false);

  // Voice engine states (3 Erkek & 3 Kadın)
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(() => {
    try {
      return localStorage.getItem('dk_reader_voice') || 'ahmet_fenrir';
    } catch {
      return 'ahmet_fenrir';
    }
  });
  const [isPlayingVoice, setIsPlayingVoice] = useState<boolean>(false);
  const [showVoiceMenu, setShowVoiceMenu] = useState<boolean>(false);
  const [currentPageText, setCurrentPageText] = useState<string>('');

  const activeVoicePreset = VOICE_PRESETS.find(p => p.id === selectedVoiceId) || VOICE_PRESETS[0];

  const handleSelectVoice = (voiceId: string) => {
    setSelectedVoiceId(voiceId);
    try {
      localStorage.setItem('dk_reader_voice', voiceId);
      localStorage.setItem('robi_voice_id', voiceId);
      localStorage.setItem('robi_voice_tone', voiceId);
    } catch {}
    if (isPlayingVoice) {
      stopAllSpeech();
      setIsPlayingVoice(false);
    }
  };

  const handleToggleVoiceReading = async () => {
    if (isPlayingVoice) {
      stopAllSpeech();
      setIsPlayingVoice(false);
      return;
    }

    let textToRead = '';
    
    // Priority 1: Highlighted / selected text by user
    if (selectedText.trim()) {
      textToRead = selectedText.trim();
    } else if (currentPageText.trim()) {
      textToRead = currentPageText.trim();
    } else if (activeBook.fileStorageUrl && activeBook.fileType === 'pdf') {
      try {
        const pdfjs = await import('../lib/pdfReaderEngine');
        const loadingTask = pdfjs.getDocument({ url: activeBook.fileStorageUrl });
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(currentPage);
        const textContent = await page.getTextContent();
        const extracted = textContent.items.map((item: any) => item.str).join(' ').replace(/\s+/g, ' ').trim();
        if (extracted && extracted.length > 5) {
          textToRead = extracted;
          setCurrentPageText(extracted);
        }
      } catch (e) {
        console.warn("PDF on-demand text extraction notice:", e);
      }
    }

    if (!textToRead.trim()) {
      const pageEl = document.getElementById('digital-reader-page-content');
      const domText = pageEl?.innerText?.trim();
      if (domText && domText.length > 20) {
        textToRead = domText;
      } else {
        textToRead = `${activeBook.title}. Yazar: ${activeBook.author}. Sayfa ${currentPage}. ${activeBook.description || ''}`;
      }
    }

    if (!textToRead.trim()) return;

    try {
      setIsPlayingVoice(true);
      await speakVoiceText(textToRead, selectedVoiceId, {
        onStart: () => setIsPlayingVoice(true),
        onEnd: () => setIsPlayingVoice(false),
        onError: () => setIsPlayingVoice(false)
      });
    } catch {
      setIsPlayingVoice(false);
    }
  };

  useEffect(() => {
    return () => {
      stopAllSpeech();
    };
  }, []);

  const containerRef = useRef<HTMLDivElement>(null);
  const contentAreaRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-fit calculation when PDF page dimensions are reported
  const handlePageDimensionsLoaded = useCallback((width: number, height: number) => {
    setPdfDimensions({ width, height });

    // On initial open: automatically fit the book to full screen dimensions
    if (!zoomLocked && !hasAutoFitted && width > 0 && height > 0) {
      const containerW = contentAreaRef.current?.clientWidth || window.innerWidth;
      const containerH = contentAreaRef.current?.clientHeight || window.innerHeight;

      let optimalZoom = 100;
      if (window.innerWidth < 768) {
        // Mobile portrait: fit to width for optimal text size
        optimalZoom = Math.floor(((containerW - 16) / width) * 100);
      } else {
        // Desktop / Tablet landscape: fit the full book page seamlessly
        const widthFit = ((containerW - 48) / width) * 100;
        const heightFit = ((containerH - 80) / height) * 100;
        optimalZoom = Math.floor(Math.min(widthFit, heightFit));
      }

      optimalZoom = Math.max(15, Math.min(250, optimalZoom));
      setZoomLevel(optimalZoom);
      setHasAutoFitted(true);
    }
  }, [hasAutoFitted, zoomLocked]);

  // Persist theme changes
  const handleThemeChange = (newTheme: 'ivory' | 'dark' | 'sepia') => {
    setReaderTheme(newTheme);
    try {
      localStorage.setItem('dk_reader_theme', newTheme);
    } catch {}
    setShowThemeMenu(false);
  };

  // Sync page change back to parent and storage instantly
  useEffect(() => {
    setCurrentPageText('');
    if (pageClampedTo.current === currentPage) return;
    pageClampedTo.current = null;
    try {
      localStorage.setItem(`dk_last_page_${activeBook.id}`, String(currentPage));
    } catch {}
    onUpdatePage(activeBook.id, currentPage);
  }, [currentPage, activeBook.id]);

  const handleClose = () => {
    stopAllSpeech();
    if (pageClampedTo.current !== currentPage && !fileUnavailable) {
      try {
        localStorage.setItem(`dk_last_page_${activeBook.id}`, String(currentPage));
      } catch {}
      onUpdatePage(activeBook.id, currentPage);
    }
    if (typeof document !== 'undefined' && document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    onClose();
  };

  const handleNextPage = useCallback(() => {
    if (currentPage < totalPages) {
      const next = currentPage + 1;
      setCurrentPage(next);
      try { localStorage.setItem(`dk_last_page_${activeBook.id}`, String(next)); } catch {}
      onUpdatePage(activeBook.id, next);
    }
  }, [currentPage, totalPages, activeBook.id, onUpdatePage]);

  const handlePrevPage = useCallback(() => {
    if (currentPage > 1) {
      const prev = currentPage - 1;
      setCurrentPage(prev);
      try { localStorage.setItem(`dk_last_page_${activeBook.id}`, String(prev)); } catch {}
      onUpdatePage(activeBook.id, prev);
    }
  }, [currentPage, activeBook.id, onUpdatePage]);

  // Clean up any browser-level OS fullscreen on mount or close to prevent browser toast
  useEffect(() => {
    if (typeof document !== 'undefined' && document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  const toggleFullscreen = async () => {
    // If native OS fullscreen is active, exit it so browser popup doesn't appear
    if (typeof document !== 'undefined' && document.fullscreenElement && document.exitFullscreen) {
      try {
        await document.exitFullscreen();
      } catch {}
    }
    setIsFullscreen(prev => !prev);
  };

  // Dedicated "Tam Ekran Okuma Modu" (Pure in-app immersive reading without browser OS toast popups)
  const toggleFullscreenReadingMode = async () => {
    // Exit native OS fullscreen if active so Chrome toast disappears immediately
    if (typeof document !== 'undefined' && document.fullscreenElement && document.exitFullscreen) {
      try {
        await document.exitFullscreen();
      } catch {}
    }

    if (!isZenMode) {
      // Enter full screen reading mode
      setIsZenMode(true);
      setIsFullscreen(true);
      if (pdfDimensions) {
        handleFitPage();
      }
    } else {
      // Exit fullscreen reading mode
      setIsZenMode(false);
      setIsFullscreen(false);
    }
  };

  // Double-click/double-tap to exit full-screen reading mode
  const handleReaderDoubleClick = useCallback((e?: React.MouseEvent) => {
    // If clicking on interactive elements like buttons, inputs, links, ignore
    const target = e?.target as HTMLElement | undefined;
    if (target?.closest('button, a, input, select, textarea, [role="button"]')) {
      return;
    }
    // "Tam ekran okuma modu de olsun çift tıklayınca çıksın tam ekrandan"
    if (isFullscreen || isZenMode) {
      toggleFullscreenReadingMode();
    }
  }, [isFullscreen, isZenMode]);

  // Touch double-tap detection for mobile devices in full-screen reading mode
  const lastTouchTapRef = useRef<number>(0);
  const handleContentTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length === 1 && (isFullscreen || isZenMode)) {
      const now = Date.now();
      if (now - lastTouchTapRef.current < 350) {
        lastTouchTapRef.current = 0;
        toggleFullscreenReadingMode();
      } else {
        lastTouchTapRef.current = now;
      }
    }
  }, [isFullscreen, isZenMode]);

  // Trackpad pinch-to-zoom / Ctrl + Mouse Wheel zoom for PDF
  useEffect(() => {
    const el = containerRef.current;
    if (!el || activeBook.fileType !== 'pdf') return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 15 : -15;
        setZoomLevel(prev => Math.max(15, Math.min(350, prev + delta)));
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [activeBook.fileType]);

  // Keyboard navigation & shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }
      if (e.key === 'Escape') {
        if (isZenMode) {
          setIsZenMode(false);
        } else if (isFullscreen) {
          toggleFullscreen();
        } else {
          handleClose();
        }
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        handleNextPage();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        handlePrevPage();
      } else if (e.key === '+' || e.key === '=') {
        if (activeBook.fileType === 'pdf') {
          e.preventDefault();
          setZoomLevel(prev => Math.min(350, prev + 15));
        }
      } else if (e.key === '-') {
        if (activeBook.fileType === 'pdf') {
          e.preventDefault();
          setZoomLevel(prev => Math.max(15, prev - 15));
        }
      } else if (e.key === '0') {
        if (activeBook.fileType === 'pdf') {
          e.preventDefault();
          handleFitPage();
        }
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFullscreenReadingMode();
      } else if (e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setIsZenMode(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPage, totalPages, activeBook.id, activeBook.fileType, isZenMode, isFullscreen, handleNextPage, handlePrevPage]);

  // Fit to Width calculation
  const handleFitWidth = () => {
    if (!contentAreaRef.current || !pdfDimensions || pdfDimensions.width === 0) {
      setZoomLevel(125);
      return;
    }
    const availableWidth = contentAreaRef.current.clientWidth - 32;
    const computedScale = Math.round((availableWidth / pdfDimensions.width) * 100);
    setZoomLevel(Math.max(15, Math.min(350, computedScale)));
  };

  // Fit to Page calculation
  const handleFitPage = () => {
    if (!contentAreaRef.current || !pdfDimensions || pdfDimensions.height === 0) {
      setZoomLevel(90);
      return;
    }
    const availableHeight = contentAreaRef.current.clientHeight - (isZenMode ? 32 : 80);
    const computedScale = Math.round((availableHeight / pdfDimensions.height) * 100);
    setZoomLevel(Math.max(15, Math.min(350, computedScale)));
  };

  const handleJumpToPage = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const input = form.elements.namedItem('pageInput') as HTMLInputElement;
    const pageNum = parseInt(input.value, 10);
    if (!isNaN(pageNum) && pageNum >= 1) {
      const target = Math.min(pageNum, totalPages);
      setCurrentPage(target);
      try { localStorage.setItem(`dk_last_page_${activeBook.id}`, String(target)); } catch {}
      onUpdatePage(activeBook.id, target);
    }
  };

  const persistBookmarks = (bookId: string, next: number[]) => {
    try {
      localStorage.setItem(`dk_bookmarks_${bookId}`, JSON.stringify(next));
    } catch {}
  };

  const toggleBookmark = () => {
    const exists = bookmarks.includes(currentPage);
    const next = exists
      ? bookmarks.filter(p => p !== currentPage)
      : [...bookmarks, currentPage].sort((a, b) => a - b);
    setBookmarks(next);
    persistBookmarks(activeBook.id, next);
    notifyAppToast(
      exists
        ? `Sayfa ${currentPage} yer imlerinden kaldırıldı.`
        : `Sayfa ${currentPage} yer imlerine eklendi.`,
      'info',
      2200
    );
  };

  const handleTextSelection = () => {
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 0) {
      setSelectedText(selection.toString().trim());
    }
  };

  const handleCopySelectedText = () => {
    if (selectedText) {
      navigator.clipboard.writeText(selectedText);
      setCopiedSuccess(true);
      setTimeout(() => setCopiedSuccess(false), 2000);
    }
  };

  const handleSaveQuoteFromReader = () => {
    if (selectedText) {
      onAddQuote(selectedText, currentPage, quoteNote);
      setShowQuoteModal(false);
      setSelectedText('');
      setQuoteNote('');
    }
  };

  // Direct PDF/EPUB file attachment from reader
  const handleDirectFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.currentTarget.value = "";
    if (!file || isUploadingPdf) return;
    try {
      setIsUploadingPdf(true);
      const objectUrl = await attachBookFile(activeBook.id, file);
      const fileType = /\.epub$/i.test(file.name) ? 'epub' : 'pdf';
      fileChangeRevision.current++;
      setFileResolved(true);
      setFileUnavailable(false);
      setCurrentPageText("");
      setHasAutoFitted(false);
      setDocumentOutline([]);
      notifyAppToast(activeBook.fileName || activeBook.fileStorageUrl ? 'Dosya değiştirildi.' : 'Dosya kitaba bağlandı.', 'success');
      setActiveBook(prev => ({
        ...prev,
        fileStorageUrl: objectUrl,
        fileName: file.name,
        fileType: fileType as 'pdf' | 'epub'
      }));
    } catch (err) {
      console.error('File attach error:', err);
      notifyAppToast(err instanceof Error ? err.message : 'Dosya bu cihazda kaydedilemedi. Varsa eski bağlantı korunuyor.', 'error');
    } finally {
      setIsUploadingPdf(false);
    }
  };

  const mockChapters = Array.from({ length: Math.min(12, Math.ceil(totalPages / 25)) }).map((_, i) => ({
    title: `Bölüm ${i + 1}: ${i === 0 ? 'Giriş ve Başlangıç' : i === 1 ? 'Temel Kavramlar' : `Tefekkür ve İncelemeler ${i + 1}`}`,
    page: Math.min(totalPages, i * 25 + 1),
    level: 0
  }));
  const hasRealOutline = documentOutline.length > 0;
  const activeChapters = hasRealOutline ? documentOutline : mockChapters;

  const getThemeClasses = () => {
    switch (readerTheme) {
      case 'dark':
        return 'bg-[#111316] text-[#E3E6E9] border-slate-800';
      case 'sepia':
        return 'bg-[#E6EDF7] text-[#2D3540] border-[#C9D7E8]';
      case 'ivory':
      default:
        return 'bg-[#F3F6FA] text-[#222631] border-[#DCE3EC]';
    }
  };

  return (
    <div 
      ref={containerRef}
      className={`fixed inset-0 z-50 flex flex-col ${getThemeClasses()} transition-colors duration-200 select-text ${
        isFullscreen ? 'w-screen h-screen' : ''
      }`}
      onMouseUp={handleTextSelection}
      onTouchEnd={handleTextSelection}
    >
      {/* Hidden File Input for PDF Attachment */}
      <input 
        ref={fileInputRef}
        type="file"
        accept=".pdf,.epub"
        onChange={handleDirectFileUpload}
        className="hidden"
      />

      {/* Top Controls Bar (Hidden in Zen / Fullscreen Reading Mode) */}
      {!isZenMode && (
        <div className="relative flex flex-wrap gap-y-1.5 items-center justify-between px-2.5 sm:px-4 py-2 border-b border-black/10 dark:border-white/10 shrink-0 bg-[#FBFCFE] text-[#172638] dark:bg-[#181B22] dark:text-[#F0F6FC] z-30">
          {/* Left: Close & Book Title */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={handleClose}
              className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              title="Kapat ve Kaldığım Yeri Kaydet (Esc)"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Attach PDF File Button */}
            <button
              type="button"
              disabled={isUploadingPdf}
              aria-label="PDF / EPUB dosyasını bağla veya değiştir"
              onClick={() => fileInputRef.current?.click()}
              className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#742C3C]/25 bg-[#742C3C]/10 hover:bg-[#742C3C]/15 disabled:opacity-50 dark:border-[#84A0C4]/40 dark:bg-[#84A0C4]/15"
              title={activeBook.fileStorageUrl ? 'PDF / EPUB Dosyasını Değiştir' : 'PDF veya EPUB Dosyası Yükle'}
            >
              <Paperclip className="w-4 h-4 text-[#742C3C] dark:text-[#84A0C4]" />
            </button>

            <div className="hidden sm:block">
              <h3 className="font-serif-title font-bold text-sm md:text-base truncate max-w-[180px] md:max-w-[280px]">
                {activeBook.title}
              </h3>
              <p className="text-[11px] opacity-70 truncate">
                {activeBook.author} {activeBook.fileType && `· (${activeBook.fileType.toUpperCase()})`}
              </p>
            </div>
          </div>

          {/* Center: Page Navigator */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button 
              onClick={handlePrevPage} 
              disabled={currentPage <= 1}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 transition-opacity"
              title="Önceki Sayfa (Sol Ok)"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <form onSubmit={handleJumpToPage} className="flex items-center gap-1">
              <input 
                name="pageInput"
                type="number"
                min={1}
                max={totalPages}
                defaultValue={currentPage}
                key={currentPage}
                className="w-12 sm:w-14 text-center py-1 px-1 text-xs sm:text-sm font-bold rounded-lg border border-black/20 dark:border-white/20 bg-transparent focus:outline-none focus:ring-1 focus:ring-[#742C3C]"
              />
              <span className="text-xs opacity-70">/ {totalPages}</span>
            </form>

            <button 
              onClick={handleNextPage} 
              disabled={currentPage >= totalPages}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 transition-opacity"
              title="Sonraki Sayfa (Sağ Ok)"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Right Toolbar Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* PDF Zoom Controls */}
            {activeBook.fileType === 'pdf' && (
              <div className="flex items-center gap-1 bg-black/5 dark:bg-white/10 px-1.5 py-1 rounded-xl">
                <button 
                  onClick={() => setZoomLevel(prev => Math.max(15, prev - 15))}
                  className="p-1 hover:bg-black/10 dark:hover:bg-white/20 rounded transition-colors"
                  title="Küçült (-)"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => {
                    const presets = [75, 100, 125, 150, 200];
                    const next = presets.find(p => p > zoomLevel) || 75;
                    setZoomLevel(next);
                  }}
                  className="text-xs font-bold px-1.5 py-0.5 rounded hover:bg-black/10 dark:hover:bg-white/20 min-w-[46px] text-center"
                  title="Yakınlaştırma Oranı (İki parmakla da büyütebilirsiniz)"
                >
                  %{zoomLevel}
                </button>

                <button 
                  onClick={() => setZoomLevel(prev => Math.min(350, prev + 15))}
                  className="p-1 hover:bg-black/10 dark:hover:bg-white/20 rounded transition-colors"
                  title="Büyüt (+)"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>

                <div className="hidden lg:flex items-center gap-0.5 border-l border-black/10 dark:border-white/10 pl-1 ml-0.5">
                  <button
                    onClick={handleFitWidth}
                    className="p-1 hover:bg-black/10 dark:hover:bg-white/20 rounded text-[11px] font-semibold flex items-center gap-0.5"
                    title="Genişliğe Tam Sığdır"
                  >
                    <MoveHorizontal className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={handleFitPage}
                    className="p-1 hover:bg-black/10 dark:hover:bg-white/20 rounded text-[11px] font-semibold"
                    title="Sayfaya Tam Sığdır"
                  >
                    <RefreshCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}

            {/* Gece / Fildişi / Sepya Modu Seçici */}
            <div className="static sm:relative">
              <button
                aria-expanded={showThemeMenu}
                onClick={() => { setShowVoiceMenu(false); setShowThemeMenu(!showThemeMenu); }}
                className={`grid min-h-10 min-w-10 place-items-center rounded-xl border border-[#B9D0E5] bg-[#EAF2FA] text-[#17344D] transition-all dark:border-[#496985] dark:bg-[#202A36] dark:text-[#E6EEF8] ${
                  readerTheme === 'dark' 
                    ? 'bg-black/20 text-sky-400 border border-sky-400/30' 
                    : readerTheme === 'sepia'
                    ? 'bg-[#C9D7E8] text-[#353F4C]'
                    : 'hover:bg-black/5 dark:hover:bg-white/10'
                }`}
                title="Okuma Teması (Gece / Gündüz / Sepya)"
              >
                {readerTheme === 'dark' ? (
                  <Moon className="w-4 h-4 fill-current text-sky-400" />
                ) : readerTheme === 'sepia' ? (
                  <Compass className="w-4 h-4 text-[#5374A0]" />
                ) : (
                  <Sun className="w-4 h-4 text-blue-600" />
                )}
              </button>

              {/* Theme Dropdown Menu */}
              {showThemeMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowThemeMenu(false)} />
                  <div role="dialog" aria-label="Okuma teması" className="absolute inset-x-2 top-full mt-1 sm:inset-x-auto sm:right-0 sm:w-48 rounded-xl bg-white dark:bg-[#1E1E1E] shadow-2xl border border-black/10 dark:border-white/10 p-2 z-50 space-y-1 animate-in fade-in zoom-in-95">
                    <button
                      onClick={() => handleThemeChange('ivory')}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between ${
                        readerTheme === 'ivory' ? 'bg-[#742C3C] text-white' : 'hover:bg-black/5 dark:hover:bg-white/5 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2">☀️ Gündüz (Fildişi)</span>
                      {readerTheme === 'ivory' && <Check className="w-3.5 h-3.5" />}
                    </button>

                    <button
                      onClick={() => handleThemeChange('sepia')}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between ${
                        readerTheme === 'sepia' ? 'bg-[#5374A0] text-white' : 'hover:bg-black/5 dark:hover:bg-white/5 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2">📜 Sepya (Kitap Kağıdı)</span>
                      {readerTheme === 'sepia' && <Check className="w-3.5 h-3.5" />}
                    </button>

                    <button
                      onClick={() => handleThemeChange('dark')}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between ${
                        readerTheme === 'dark' ? 'bg-sky-400 text-slate-950 font-bold' : 'hover:bg-black/5 dark:hover:bg-white/5 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span className="flex items-center gap-2">🌙 Gece Modu (Karanlık)</span>
                      {readerTheme === 'dark' && <Check className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Sesli Okuma ve 6 Gerçekçi Ses Seçenekleri (3 Erkek & 3 Kadın) */}
            <div className="static sm:relative">
              <button
                aria-expanded={showVoiceMenu}
                onClick={() => { setShowThemeMenu(false); setShowVoiceMenu(!showVoiceMenu); }}
                className={`min-h-10 min-w-10 rounded-xl border border-[#B9D0E5] bg-[#EAF2FA] px-2 text-[#17344D] transition-all flex items-center justify-center gap-1.5 dark:border-[#496985] dark:bg-[#202A36] dark:text-[#E6EEF8] ${
                  isPlayingVoice 
                    ? 'bg-[#742C3C] text-sky-200 ring-2 ring-sky-400 shadow-md animate-pulse' 
                    : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300'
                }`}
                title="Sesli Okuma ve Ses Seçenekleri (3 Erkek, 3 Kadın Sesi)"
              >
                {isPlayingVoice ? (
                  <Volume2 className="w-4 h-4 text-sky-300" />
                ) : (
                  <Headphones className="w-4 h-4 text-[#742C3C] dark:text-[#84A0C4]" />
                )}
                <span className="text-[11px] font-bold hidden md:inline">
                  {isPlayingVoice ? 'Okunuyor...' : activeVoicePreset.name.split(' ')[0]}
                </span>
              </button>

              {/* Voice Options Dropdown Menu */}
              {showVoiceMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowVoiceMenu(false)} />
                  <div role="dialog" aria-label="Ses seçenekleri" className="absolute inset-x-2 top-full mt-1 max-h-[min(65dvh,29rem)] overflow-y-auto sm:inset-x-auto sm:right-0 sm:w-80 rounded-xl bg-[#FBFCFE] dark:bg-[#191D25] shadow-2xl border border-[#6C8BB2]/25 dark:border-[#8CA8CC]/25 p-3 z-50 space-y-2.5 animate-in fade-in zoom-in-95">
                    
                    {/* Header & Quick Play/Stop Action */}
                    <div className="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/10">
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-[#84A0C4]" />
                        <h4 className="font-serif-title font-bold text-xs text-[#742C3C] dark:text-[#D3DEED]">
                          Ses seçenekleri
                        </h4>
                      </div>
                      <button
                        onClick={() => setShowVoiceMenu(false)}
                        className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-400"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Play / Stop Primary Button */}
                    <button
                      onClick={handleToggleVoiceReading}
                      className={`w-full py-2 px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-sm ${
                        isPlayingVoice 
                          ? 'bg-rose-600 hover:bg-rose-700 text-white' 
                          : 'bg-[#742C3C] hover:bg-[#8A3447] text-sky-200'
                      }`}
                    >
                      {isPlayingVoice ? (
                        <>
                          <VolumeX className="w-4 h-4 text-rose-200" />
                          <span>Sesli Okumayı Durdur</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 text-sky-300 fill-current" />
                          <span>Sayfayı Sesli Dinle ({activeVoicePreset.name.split(' ')[0]})</span>
                        </>
                      )}
                    </button>

                    {/* Voice Selection List */}
                    <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 text-xs">
                      {/* Erkek Sesleri */}
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#78635A] dark:text-[#9EACBE] pt-1 px-1">
                        Erkek Ses Tonları
                      </div>
                      {VOICE_PRESETS.filter(p => p.gender === 'male').map(preset => {
                        const isSelected = preset.id === selectedVoiceId;
                        return (
                          <button
                            key={preset.id}
                            onClick={() => handleSelectVoice(preset.id)}
                            className={`w-full text-left p-2 rounded-2xl flex items-center justify-between transition-all ${
                              isSelected 
                                ? 'bg-[#742C3C]/10 dark:bg-[#742C3C]/30 border border-[#742C3C]/40 text-[#742C3C] dark:text-[#D3DEED]' 
                                : 'hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-base">{preset.avatar}</span>
                              <div className="min-w-0">
                                <div className="font-bold text-[11px] truncate">{preset.name}</div>
                                <div className="text-[11px] opacity-70 truncate">{preset.tagline}</div>
                              </div>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-[#742C3C] dark:text-[#84A0C4] shrink-0" />}
                          </button>
                        );
                      })}

                      {/* Kadın Sesleri */}
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#78635A] dark:text-[#9EACBE] pt-2 px-1">
                        Kadın Ses Tonları
                      </div>
                      {VOICE_PRESETS.filter(p => p.gender === 'female').map(preset => {
                        const isSelected = preset.id === selectedVoiceId;
                        return (
                          <button
                            key={preset.id}
                            onClick={() => handleSelectVoice(preset.id)}
                            className={`w-full text-left p-2 rounded-2xl flex items-center justify-between transition-all ${
                              isSelected 
                                ? 'bg-[#742C3C]/10 dark:bg-[#742C3C]/30 border border-[#742C3C]/40 text-[#742C3C] dark:text-[#D3DEED]' 
                                : 'hover:bg-black/5 dark:hover:bg-white/5 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-base">{preset.avatar}</span>
                              <div className="min-w-0">
                                <div className="font-bold text-[11px] truncate">{preset.name}</div>
                                <div className="text-[11px] opacity-70 truncate">{preset.tagline}</div>
                              </div>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-[#742C3C] dark:text-[#84A0C4] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Bookmark Button */}
            <button 
              onClick={toggleBookmark}
              aria-label="Yer imi ekle veya kaldır"
              className={`grid min-h-10 min-w-10 place-items-center rounded-xl border border-[#B9D0E5] bg-[#EAF2FA] text-[#17344D] transition-colors dark:border-[#496985] dark:bg-[#202A36] dark:text-[#E6EEF8] ${
                bookmarks.includes(currentPage) 
                  ? 'text-[#742C3C] dark:text-[#84A0C4] bg-[#742C3C]/10' 
                  : 'hover:bg-black/5 dark:hover:bg-white/10'
              }`}
              title="Yer İmi Ekle / Kaldır"
            >
              <Bookmark className={`w-4 h-4 ${bookmarks.includes(currentPage) ? 'fill-current' : ''}`} />
            </button>

            {/* Table of contents */}
            <button 
              onClick={() => setShowToc(!showToc)}
              aria-label="İçindekiler bölümünü aç"
              className="grid min-h-10 min-w-10 place-items-center rounded-xl border border-[#B9D0E5] bg-[#EAF2FA] text-[#17344D] transition-colors hover:bg-[#D8E8F6] dark:border-[#496985] dark:bg-[#202A36] dark:text-[#E6EEF8] dark:hover:bg-[#30465D]"
              title="İçindekiler Bölümü"
            >
              <BookOpen className="w-4 h-4" />
            </button>
            {activeBook.fileType === 'pdf' && <div ref={setPdfToolsHost} className="shrink-0" />}
          </div>
        </div>
      )}

      {/* Fullscreen Reading Mode: ONLY the clean close (X) button at the top-right */}
      {isZenMode && (
        <button
          onClick={toggleFullscreenReadingMode}
          className="absolute top-3.5 right-3.5 z-40 p-2.5 rounded-full bg-black/45 hover:bg-black/75 text-white/90 hover:text-white backdrop-blur-md shadow-xl border border-white/20 transition-all active:scale-90 cursor-pointer"
          title="Tam Ekrandan Çık (Esc veya Çift Tıklama)"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      {/* Main Reading View Area */}
      <div className="flex-1 overflow-hidden relative flex">
        {/* Table of Contents & Bookmarks Drawer */}
        {showToc && (
          <div className="w-72 border-r border-black/10 dark:border-white/10 bg-white/95 dark:bg-black/90 backdrop-blur-md p-4 overflow-y-auto z-30 animate-in slide-in-from-left duration-200 space-y-5">
            <div className="flex items-center justify-between">
              <h4 className="font-serif-title font-bold text-lg">İçindekiler</h4>
              <button onClick={() => setShowToc(false)} className="text-xs opacity-60 hover:opacity-100 font-bold">Kapat</button>
            </div>

            {bookmarks.length > 0 && (
              <div className="space-y-2 pb-3 border-b border-black/10 dark:border-white/10">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#742C3C] dark:text-[#84A0C4]">
                  <span className="flex items-center gap-1">
                    <Bookmark className="w-3.5 h-3.5 fill-current" />
                    <span>Yer İmlerim ({bookmarks.length})</span>
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {bookmarks.map(pageNum => (
                    <div
                      key={pageNum}
                      className={`inline-flex items-center rounded-lg border text-xs font-semibold overflow-hidden ${
                        currentPage === pageNum
                          ? 'bg-[#742C3C] text-white border-[#742C3C]'
                          : 'bg-[#742C3C]/10 text-[#742C3C] dark:text-[#D3DEED] border-[#742C3C]/20'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentPage(Math.min(pageNum, totalPages));
                          setShowToc(false);
                        }}
                        className="px-2.5 py-1 hover:opacity-80"
                      >
                        s. {pageNum}
                      </button>
                      <button
                        type="button"
                        aria-label={`Sayfa ${pageNum} yer imini kaldır`}
                        onClick={() => {
                          const next = bookmarks.filter(p => p !== pageNum);
                          setBookmarks(next);
                          persistBookmarks(activeBook.id, next);
                        }}
                        className="px-1.5 py-1 hover:bg-black/10 dark:hover:bg-white/10"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1">
              {!hasRealOutline && (
                <p className="text-[11px] opacity-60 pb-1.5">
                  {activeBook.fileStorageUrl ? 'Yerleşik içindekiler bulunamadı · tahmini bölümler' : 'Tahmini bölümler'}
                </p>
              )}
              {activeChapters.map((chap, idx) => {
                const isActive = currentPage >= chap.page && (idx === activeChapters.length - 1 || currentPage < activeChapters[idx + 1].page);
                const indentClass = chap.level >= 2 ? 'pl-8' : chap.level === 1 ? 'pl-5' : 'pl-3';
                return (
                  <button
                    key={`${chap.page}-${idx}`}
                    onClick={() => {
                      setCurrentPage(chap.page);
                      setShowToc(false);
                    }}
                    className={`w-full text-left pr-3 py-2 ${indentClass} rounded-lg text-sm flex items-center justify-between transition-colors ${
                      isActive
                        ? 'bg-[#742C3C] text-white font-medium'
                        : 'hover:bg-black/5 dark:hover:bg-white/10'
                    }`}
                  >
                    <span className="truncate pr-2">{chap.title}</span>
                    <span className="text-xs opacity-70 shrink-0">s. {chap.page}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Floating Side Page-Turn Buttons for Effortless Reading in Fullscreen */}
        <button
          onClick={handlePrevPage}
          disabled={currentPage <= 1}
          className="absolute left-2 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-black/35 hover:bg-black/75 text-white backdrop-blur-sm opacity-20 hover:opacity-100 transition-opacity disabled:opacity-0"
          title="Önceki Sayfa"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <button
          onClick={handleNextPage}
          disabled={currentPage >= totalPages}
          className="absolute right-2 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-black/35 hover:bg-black/75 text-white backdrop-blur-sm opacity-20 hover:opacity-100 transition-opacity disabled:opacity-0"
          title="Sonraki Sayfa"
        >
          <ChevronRight className="w-6 h-6" />
        </button>

        {/* Reader Display Area */}
        <div 
          ref={contentAreaRef}
          onDoubleClick={handleReaderDoubleClick}
          onTouchStart={handleContentTouchStart}
          className="flex-1 overflow-hidden relative flex justify-center items-stretch w-full h-full"
        >
          {!fileResolved ? (
            <p role="status" className="m-auto px-4 py-6 text-center text-sm">Kitap dosyası açılıyor…</p>
          ) : fileUnavailable ? (
            <div role="alert" className="m-auto max-w-md space-y-3 px-5 text-center">
              <p className="font-semibold">Bağlı dosya bu cihazda okunamadı.</p>
              <p className="text-sm">Dosya taşınmış olabilir veya klasör izni kapanmış olabilir. Aynı dosyayı ya da yeni baskıyı yeniden seçebilirsin.</p>
              <button type="button" disabled={isUploadingPdf} onClick={() => fileInputRef.current?.click()} className="mx-auto inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#742C3C] px-4 text-sm font-semibold text-white">
                <Paperclip className="size-4" /> Dosya Seç
              </button>
            </div>
          ) : activeBook.fileStorageUrl && activeBook.fileType === 'pdf' ? (
            /* Upgraded Canvas PDF Viewer - Two-Finger Pinch Zoom + Auto-Fit */
            <div className="w-full h-full flex flex-col overflow-hidden">
              <PdfViewer
                key={activeBook.fileStorageUrl}
                toolbarHost={pdfToolsHost}
                onReplace={() => fileInputRef.current?.click()}
                onGoToPage={page => setCurrentPage(Math.max(1, Math.min(page, totalPages)))}
                zoomLocked={zoomLocked}
                onToggleZoomLock={() => {
                  if (zoomLocked) {
                    try { localStorage.removeItem(`dk_pdf_locked_zoom_${book.id}`); } catch {}
                  }
                  setZoomLocked(!zoomLocked);
                }}
                pdfUrl={activeBook.fileStorageUrl}
                pageNumber={currentPage}
                zoomScale={zoomLevel / 100}
                readerTheme={readerTheme}
                title={activeBook.title}
                onPageDimensionsLoaded={handlePageDimensionsLoaded}
                onZoomChange={(newPercent) => setZoomLevel(newPercent)}
                onDoubleClick={handleReaderDoubleClick}
                isFullScreenMode={isFullscreen || isZenMode}
                onToggleFullScreen={toggleFullscreenReadingMode}
                onTextExtracted={(extractedStr) => setCurrentPageText(extractedStr)}
                onOutlineLoaded={(outline) => setDocumentOutline(outline)}
                onTotalPagesLoaded={(total) => {
                  if (total && total !== totalPages) {
                    setTotalPages(total);
                    if (currentPage > total) {
                      // A shorter edition may display its last page without replacing
                      // the saved reading position until the reader navigates.
                      pageClampedTo.current = total;
                      setCurrentPage(total);
                    }
                  }
                }}
              />
            </div>
          ) : activeBook.fileStorageUrl && activeBook.fileType === 'epub' ? (
            /* Attached EPUB Reader */
            <div 
              onDoubleClick={handleReaderDoubleClick}
              className="w-full h-full overflow-y-auto p-4 md:p-8 flex justify-center items-start"
            >
              <EpubViewer 
                epubUrl={activeBook.fileStorageUrl}
                chapterIndex={currentPage}
                fontSize={fontSize}
                lineHeight={lineHeight}
                title={activeBook.title}
                onChaptersLoaded={(chapters) => setDocumentOutline(chapters)}
                onTotalChaptersLoaded={(total) => {
                  if (total && total !== totalPages) {
                    setTotalPages(total);
                  }
                }}
              />
            </div>
          ) : (
            /* Digital Reader Text Display with PDF Attachment Prompt */
            <div 
              onDoubleClick={handleReaderDoubleClick}
              className="w-full h-full overflow-y-auto p-4 md:p-8 flex flex-col items-center justify-start cursor-default"
            >
              <div 
                className={`w-full max-w-3xl rounded-3xl shadow-2xl p-6 md:p-12 min-h-[680px] flex flex-col justify-between border transition-all ${
                  readerTheme === 'dark'
                    ? 'bg-[#181818] text-slate-100 border-white/10'
                    : readerTheme === 'sepia'
                    ? 'bg-[#E6EDF7] text-[#2D3540] border-[#C9D7E8]'
                    : 'bg-white text-slate-800 border-black/10'
                }`}
                style={{ fontSize: `${fontSize}px`, lineHeight: lineHeight }}
              >
                {/* Header page info */}
                <div className="flex justify-between items-center text-xs opacity-50 border-b border-black/10 dark:border-white/10 pb-3 mb-6 select-none font-serif-title">
                  <span>{activeBook.seriesTitle || activeBook.category}</span>
                  <span>Sayfa {currentPage} / {totalPages}</span>
                </div>

                {/* Book Body Text Content */}
                <div id="digital-reader-page-content" className="flex-1 text-justify font-sans tracking-normal space-y-4 leading-relaxed">
                  <h2 className="font-serif-title font-bold text-2xl md:text-3xl text-center mb-6 text-[#742C3C] dark:text-[#84A0C4]">
                    {currentPage === 1 ? activeBook.title : `Bölüm ${Math.ceil(currentPage / 25)}: Hikmet ve Tefekkür`}
                  </h2>

                  <p className="first-letter:text-4xl first-letter:font-serif-title first-letter:font-bold first-letter:float-left first-letter:mr-2 first-letter:text-[#742C3C] dark:first-letter:text-[#84A0C4]">
                    İlim ve hakikat yolculuğu, zihnin derinliklerinde başlayan sessiz bir tefekkür ile tecellî eder. Her sahife, hakikate açılan mütevazı bir kapı ve insan ruhunu zenginleştiren kutlu bir adımdır. Yıllar boyunca biriken bu birikim, okuyucunun sadece bilgisini değil, ahlakını ve ufkunu da yükseltir.
                  </p>

                  <p>
                    Okuma eylemi pasif bir takip değildir; müellif ile okur arasında kurulan zamansız bir diyalogdur. Okuduğumuz her satırda kendi zihin dünyamızın aynasıyla karşılaşır, geçmişin birikimini geleceğin idrakine taşırız.
                  </p>

                  <div className="my-6 p-4 rounded-xl bg-black/5 dark:bg-white/5 border-l-4 border-[#742C3C] dark:border-[#84A0C4] font-serif-title italic text-base">
                    "Bir kitabı okurken altını çizdiğin her cümle, aslında kendi ruhunun o andaki hizasını gösterir."
                  </div>

                  <p>
                    {currentPage % 2 === 0 
                      ? "İnsan hafızası unutmaya meyillidir; fakat kütüphaneler ve kayda geçirilen hikmetler zamanın yıpratıcı tesirine karşı direnir. Dijital Kütüphanem ile bu okuma hayatı kalıcı bir bilgi hazinesine dönüştürülür."
                      : "Derinlemesine okuma, yüzeysel bilgi turlarının aksine sabır ve dikkati gerektirir. Günde 40 sayfalık kararlı bir tempo, yılda onlarca cildin ve binlerce sayfanın fethini mümkün kılar."}
                  </p>

                  {/* One-Click Attach PDF Banner */}
                  <div className="mt-8 p-4 rounded-2xl bg-[#742C3C]/10 dark:bg-sky-400/10 border border-[#742C3C]/20 dark:border-sky-400/20 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <FileText className="w-5 h-5 text-[#742C3C] dark:text-[#84A0C4] shrink-0" />
                      <div>
                        <p className="font-bold text-slate-900 dark:text-slate-100">Bu esere ait orijinal PDF dosyanız var mı?</p>
                        <p className="opacity-70">PDF dosyanızı ekleyerek orijinal sayfaları tam ekran ve gece modunda okuyabilirsiniz.</p>
                      </div>
                    </div>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingPdf}
                      className="px-4 py-2 rounded-xl bg-[#742C3C] text-white hover:bg-[#5a222f] font-bold shrink-0 flex items-center gap-1.5 shadow-md active:scale-95"
                    >
                      <UploadCloud className="w-4 h-4" />
                      <span>{isUploadingPdf ? 'Yükleniyor...' : 'PDF Dosyası Ekle'}</span>
                    </button>
                  </div>
                </div>

                {/* Footer reader toolbar & indicator */}
                <div className="flex justify-between items-center text-xs opacity-50 border-t border-black/10 dark:border-white/10 pt-3 mt-8 select-none">
                  <span>Dijital Kütüphanem Okuyucu</span>
                  <span>İlerleme: %{Math.round((currentPage / totalPages) * 100)}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Text Selection Floating Action Menu */}
      {selectedText && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 bg-[#742C3C] text-white px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 border border-[#84A0C4]/30">
          <span className="text-xs max-w-[140px] truncate font-medium">"{selectedText}"</span>
          
          <button 
            onClick={handleCopySelectedText}
            className="flex items-center gap-1 text-xs font-semibold hover:text-[#84A0C4] transition-colors"
          >
            {copiedSuccess ? <Check className="w-3.5 h-3.5 text-sky-300" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSuccess ? 'Kopyalandı' : 'Kopyala'}</span>
          </button>

          <span className="opacity-40">|</span>

          <button 
            onClick={() => setShowQuoteModal(true)}
            className="flex items-center gap-1 text-xs font-semibold text-[#84A0C4] hover:text-sky-200 transition-colors"
          >
            <Quote className="w-3.5 h-3.5" />
            <span>Alıntıya Kaydet</span>
          </button>
        </div>
      )}

      {/* Save Quote Modal */}
      {showQuoteModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E1E1E] rounded-2xl p-6 max-w-md w-full shadow-2xl border border-black/10">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#84A0C4]">Alıntı Arşivine Ekle</h3>
              <button onClick={() => setShowQuoteModal(false)} className="p-1 rounded hover:bg-black/5">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-[#F3F6FA] dark:bg-[#141414] rounded-xl text-sm italic font-serif-title mb-4 max-h-36 overflow-y-auto">
              "{selectedText}"
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium mb-1 opacity-70">Sayfa Numarası</label>
                <input 
                  type="number"
                  value={currentPage}
                  readOnly
                  className="w-full px-3 py-2 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1 opacity-70">Kişisel Not veya Düşünceniz</label>
                <textarea 
                  rows={3}
                  value={quoteNote}
                  onChange={e => setQuoteNote(e.target.value)}
                  placeholder="Bu alıntıyla ilgili düşüncenizi yazabilirsiniz..."
                  className="w-full px-3 py-2 rounded-lg bg-black/5 dark:bg-white/5 border border-black/10 focus:outline-none focus:ring-1 focus:ring-[#742C3C]"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowQuoteModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-gray-200 dark:bg-gray-800"
                >
                  İptal
                </button>
                <button
                  type="button"
                  onClick={handleSaveQuoteFromReader}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-[#742C3C] text-white flex items-center justify-center gap-1.5"
                >
                  <Sparkles className="w-4 h-4 text-[#84A0C4]" />
                  <span>Arşive Kaydet</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
