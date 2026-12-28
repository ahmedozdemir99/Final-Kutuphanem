import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, FileText, Download, Eye, EyeOff, Sparkles, Move, Maximize2, Paperclip, ExternalLink, Crop, Lock, Search, X, SlidersHorizontal } from 'lucide-react';
import { foldPdfSearchText, measurePdfMargins, pdfBitmapScale, pdfPageHasVisibleInk, type PdfCrop } from '../lib/pdfRendering';

interface PdfViewerProps {
  pdfUrl: string;
  pageNumber: number;
  onReplace?: () => void;
  toolbarHost?: HTMLDivElement | null;
  onGoToPage?: (page: number) => void;
  zoomLocked?: boolean;
  onToggleZoomLock?: () => void;
  zoomScale?: number;
  readerTheme?: 'ivory' | 'dark' | 'sepia';
  onTotalPagesLoaded?: (total: number) => void;
  title?: string;
  onPageDimensionsLoaded?: (width: number, height: number) => void;
  onZoomChange?: (newScalePercent: number) => void;
  onDoubleClick?: (e?: React.MouseEvent) => void;
  isFullScreenMode?: boolean;
  onToggleFullScreen?: () => void;
  onTextExtracted?: (text: string) => void;
  onOutlineLoaded?: (items: { title: string; page: number; level: number }[]) => void;
}

export const PdfViewer: React.FC<PdfViewerProps> = ({
  pdfUrl,
  pageNumber,
  onReplace,
  toolbarHost,
  onGoToPage,
  zoomLocked = false,
  onToggleZoomLock,
  zoomScale = 1.0,
  readerTheme = 'ivory',
  onTotalPagesLoaded,
  title = 'PDF Dokümanı',
  onPageDimensionsLoaded,
  onZoomChange,
  onDoubleClick,
  isFullScreenMode = false,
  onToggleFullScreen,
  onTextExtracted,
  onOutlineLoaded
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [compatibility, setCompatibility] = useState(false);
  const [blankPage, setBlankPage] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [attempt, setAttempt] = useState(0);
  const [password, setPassword] = useState('');
  const [passwordRequest, setPasswordRequest] = useState<{ submit: (password: string) => void; invalid: boolean } | null>(null);

  const [extractedText, setExtractedText] = useState<string>('');
  const [showTextLayer, setShowTextLayer] = useState<boolean>(false);
  const [invertNightFilter, setInvertNightFilter] = useState<boolean>(true);

  const [cropEnabled, setCropEnabled] = useState(() => {
    try { return localStorage.getItem('dk_pdf_crop') === '1'; } catch { return false; }
  });
  const [crop, setCrop] = useState<PdfCrop | null>(null);
  const [pageSize, setPageSize] = useState<{ width: number; height: number } | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState('');
  const [searchNote, setSearchNote] = useState('');
  const [hits, setHits] = useState<{ page: number; excerpt: string }[]>([]);
  const searchGeneration = useRef(0);

  const findInPdf = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!pdfDoc || query.trim().length < 2) return;
    const needle = foldPdfSearchText(query.trim());
    const generation = ++searchGeneration.current;
    setSearchNote('PDF metni taranıyor…');
    setHits([]);
    let count = 0;
    let readable = false;
    for (let number = 1; number <= pdfDoc.numPages; number++) {
      if (searchGeneration.current !== generation) return;
      try {
        const page = await pdfDoc.getPage(number);
        const content = await page.getTextContent();
        const pageText = content.items.map((item: any) => 'str' in item ? item.str : '').join(' ').replace(/\s+/g, ' ').trim();
        if (searchGeneration.current !== generation) return;
        if (pageText) readable = true;
        const index = foldPdfSearchText(pageText).indexOf(needle);
        if (index >= 0) {
          const from = Math.max(0, index - 35);
          const end = Math.min(pageText.length, index + needle.length + 44);
          const excerpt = (from > 0 ? '…' : '') + pageText.slice(from,end) + (end < pageText.length ? '…' : '');
          setHits(previous => [...previous, { page: number, excerpt }]);
          if (++count === 60) {
            setSearchNote('İlk 60 eşleşen sayfa gösteriliyor.');
            return;
          }
        }
      } catch { /* a damaged page must not stop searching the remaining pages */ }
      if (number % 16 === 0) await new Promise(resolve => setTimeout(resolve, 0));
    }
    if (searchGeneration.current === generation) {
      setSearchNote(!readable ? 'Bu PDF’de aranabilir metin bulunamadı. Görüntü olarak taranmış olabilir.' : count ? `${count} sayfada eşleşme` : 'Eşleşme bulunamadı.');
    }
  };

  useEffect(() => () => { searchGeneration.current++; }, [pdfUrl, attempt]);

  // Pinch-to-zoom and touch panning state
  const touchStateRef = useRef<{
    initialPinchDist: number;
    initialZoom: number;
    isPinching: boolean;
    touchStartX: number;
    touchStartY: number;
    scrollStartX: number;
    scrollStartY: number;
    isTouchPanning: boolean;
    lastTapTime: number;
  }>({
    initialPinchDist: 0,
    initialZoom: 100,
    isPinching: false,
    touchStartX: 0,
    touchStartY: 0,
    scrollStartX: 0,
    scrollStartY: 0,
    isTouchPanning: false,
    lastTapTime: 0
  });

  // Mouse Drag-to-pan state when zoomed in
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number; scrollLeft: number; scrollTop: number }>({
    x: 0,
    y: 0,
    scrollLeft: 0,
    scrollTop: 0
  });

  // Load PDF Document
  useEffect(() => {
    let isMounted = true;
    let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | undefined;
    let deadline: ReturnType<typeof setTimeout> | undefined;

    async function loadDocument() {
      if (!pdfUrl) return;
      try {
        setLoading(true);
        setError(null);
        setPdfDoc(null);
        setExtractedText('');
        setPasswordRequest(null);
        setPassword('');
        const { getDocument } = await import('../lib/pdfReaderEngine');
        if (!isMounted) return;
        loadingTask = getDocument({
          url: pdfUrl,
          ...(compatibility ? { disableFontFace: true, useSystemFonts: false } : {})
        });
        deadline = setTimeout(() => {
          if (!isMounted) return;
          setError('PDF belirtilen sürede yüklenemedi. Bağlantıyı kontrol edip yeniden deneyebilirsin.');
          setLoading(false);
          if (loadingTask) void loadingTask.destroy().catch(() => {});
        }, 35000);
        loadingTask.onPassword = (submit: (password: string) => void, reason: number) => {
          clearTimeout(deadline);
          if (isMounted) {
            setLoading(false);
            setPasswordRequest({ submit, invalid: reason === 2 });
          }
        };
        const pdf = await loadingTask.promise;

        clearTimeout(deadline);
        if (!isMounted) return;
        setPasswordRequest(null);
        setPassword('');
        setPdfDoc(pdf);
        if (onTotalPagesLoaded && pdf.numPages) {
          onTotalPagesLoaded(pdf.numPages);
        }
        setLoading(false);
        if (onOutlineLoaded) {
          try {
            const rawOutline = await pdf.getOutline();
            const parsed: { title: string; page: number; level: number }[] = [];
            if (Array.isArray(rawOutline) && rawOutline.length > 0) {
              const walk = async (nodes: any[], level: number) => {
                for (const node of nodes) {
                  if (parsed.length >= 200) break;
                  const itemTitle = typeof node?.title === 'string' ? node.title.trim() : '';
                  let resolvedPage: number | null = null;
                  try {
                    let dest = node?.dest;
                    if (typeof dest === 'string') {
                      dest = await pdf.getDestination(dest);
                    }
                    if (Array.isArray(dest) && dest[0]) {
                      const pageIndex = await pdf.getPageIndex(dest[0]);
                      if (typeof pageIndex === 'number' && pageIndex >= 0) {
                        resolvedPage = pageIndex + 1;
                      }
                    }
                  } catch {
                    resolvedPage = null;
                  }
                  if (itemTitle && resolvedPage && resolvedPage <= (pdf.numPages || Infinity)) {
                    parsed.push({ title: itemTitle, page: resolvedPage, level });
                  }
                  if (Array.isArray(node?.items) && node.items.length > 0 && level < 2) {
                    await walk(node.items, level + 1);
                  }
                }
              };
              await walk(rawOutline, 0);
            }
            if (isMounted) {
              onOutlineLoaded(parsed);
            }
          } catch {
            if (isMounted) onOutlineLoaded([]);
          }
        }
      } catch (err: any) {
        clearTimeout(deadline);
        if (isMounted) {
          setError(previous => previous ?? (err?.name === 'InvalidPDFException'
            ? 'Dosya geçerli bir PDF olarak okunamadı. Orijinal dosyayı ya da başka bir baskıyı yeniden seçebilirsin.'
            : 'Bu PDF uygulama içinde açılamadı. Dosyayı ayrı açabilir veya yeniden bağlayabilirsin.'));
          setLoading(false);
        }
      }
    }

    loadDocument();

    return () => {
      isMounted = false;
      clearTimeout(deadline);
      if (loadingTask) void loadingTask.destroy().catch(() => {});
    };
  }, [pdfUrl, attempt, compatibility]);

  // Render Page to Canvas & Extract Text Content
  useEffect(() => {
    let isMounted = true;
    let renderTask: any = null;

    async function renderPage() {
      if (!pdfDoc || !canvasRef.current) return;
      try {
        setLoading(true);
        const safePageNum = Math.min(Math.max(1, pageNumber), pdfDoc.numPages || 1);
        const page = await pdfDoc.getPage(safePageNum);

        if (!isMounted || !canvasRef.current) return;

        // Base 1.0 viewport for CSS pixel sizing & parent dimension reporting
        const baseViewport = page.getViewport({ scale: 1.0 });
        if (onPageDimensionsLoaded) {
          onPageDimensionsLoaded(baseViewport.width, baseViewport.height);
        }

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) throw new Error('Canvas unavailable');
        const cssWidth = Math.max(1, Math.round(baseViewport.width * zoomScale));
        const cssHeight = Math.max(1, Math.round(baseViewport.height * zoomScale));
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = `${cssHeight}px`;
        setPageSize({ width: cssWidth, height: cssHeight });
        setCrop(null);
        const preferredScale = pdfBitmapScale(baseViewport.width, baseViewport.height, zoomScale, window.devicePixelRatio || 1);

        // Large scanned pages can exhaust mobile canvas memory. Retry at a lower
        // bitmap resolution without changing the user's visual zoom.
        setBlankPage(false);
        const draw = async (scale: number) => {
          const viewport = page.getViewport({ scale });
          // Draw off-screen so Android cannot display an already-cleared canvas
          // while the active page or fit zoom is changing.
          const staging = document.createElement('canvas');
          staging.width = Math.max(1, Math.floor(viewport.width));
          staging.height = Math.max(1, Math.floor(viewport.height));
          try {
            const stagingContext = staging.getContext('2d', { alpha: false });
            if (!stagingContext) throw new Error('Canvas unavailable');
            renderTask = page.render({canvas: staging, canvasContext: stagingContext, viewport, background: '#fff'});
            await renderTask.promise;
            if (!isMounted) return;
            canvas.width = staging.width;
            canvas.height = staging.height;
            ctx.drawImage(staging, 0, 0);
          } finally {
            staging.width = staging.height = 0;
          }
        };
        try {
          await draw(preferredScale);
        } catch (err: any) {
          if (!isMounted || err?.name === 'RenderingCancelledException') return;
          await draw(preferredScale / 2);
        }
        if (!isMounted) return;
        const visible = pdfPageHasVisibleInk(canvas);
        if (visible && cropEnabled) {
          try { setCrop(measurePdfMargins(canvas)); } catch { /* retain complete page */ }
        }
        setExtractedText('');
        onTextExtracted?.('');

        // Extract Text Content for selection & quoting
        try {
          const textContent = await page.getTextContent();
          const pageTextStr = textContent.items
            .map((item: any) => item.str)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          
          if (isMounted) {
            if (!visible && pageTextStr && !compatibility) {
              // The page has a text layer but produced no visible pixels.
              // Reload once with font outlines instead of browser font loading.
              setCompatibility(true);
              return;
            }
            setExtractedText(pageTextStr);
            onTextExtracted?.(pageTextStr);
            setBlankPage(!visible);
          }
        } catch {
          if (isMounted) setBlankPage(!visible);
        }

        if (isMounted) setLoading(false);
      } catch (err: any) {
        if (isMounted && err?.name !== 'RenderingCancelledException') {
          setError('Bu PDF sayfası görüntülenemedi. Yeniden deneyebilir veya PDF’yi ayrı açabilirsin.');
          setLoading(false);
        }
      }
    }

    renderPage();

    return () => {
      isMounted = false;
      if (renderTask) {
        try { renderTask.cancel(); } catch {}
      }
    };
  }, [pdfDoc, pageNumber, zoomScale, cropEnabled]);

  // Touch: Native Pinch-to-Zoom with Two Fingers & Single Finger Panning
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleTouchStart = (e: TouchEvent) => {
      // 1. Double tap detection
      if (e.touches.length === 1) {
        const now = Date.now();
        if (now - touchStateRef.current.lastTapTime < 350) {
          e.preventDefault();
          touchStateRef.current.lastTapTime = 0;
          if (isFullScreenMode && onDoubleClick) {
            onDoubleClick();
            return;
          }
          // Otherwise toggle between fit (100%) and 160%
          const nextZoom = zoomScale > 1.2 ? 100 : 160;
          onZoomChange?.(nextZoom);
          return;
        }
        touchStateRef.current.lastTapTime = now;

        // Single finger panning when zoomed in
        if (zoomScale > 1.0) {
          touchStateRef.current.isTouchPanning = true;
          touchStateRef.current.touchStartX = e.touches[0].clientX;
          touchStateRef.current.touchStartY = e.touches[0].clientY;
          touchStateRef.current.scrollStartX = container.scrollLeft;
          touchStateRef.current.scrollStartY = container.scrollTop;
        }
      }

      // 2. Two fingers: Initialize Pinch-to-Zoom
      if (e.touches.length === 2) {
        e.preventDefault();
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        touchStateRef.current.initialPinchDist = dist;
        touchStateRef.current.initialZoom = Math.round(zoomScale * 100);
        touchStateRef.current.isPinching = true;
        touchStateRef.current.isTouchPanning = false;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      // Two-Finger Pinch Zooming
      if (e.touches.length === 2 && touchStateRef.current.isPinching) {
        e.preventDefault();
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        if (touchStateRef.current.initialPinchDist > 0) {
          const factor = dist / touchStateRef.current.initialPinchDist;
          const targetPercent = Math.round(
            Math.max(15, Math.min(350, touchStateRef.current.initialZoom * factor))
          );
          if (onZoomChange) {
            onZoomChange(targetPercent);
          }
        }
        return;
      }

      // Single finger panning when zoomed in
      if (e.touches.length === 1 && touchStateRef.current.isTouchPanning && zoomScale > 1.0) {
        const dx = e.touches[0].clientX - touchStateRef.current.touchStartX;
        const dy = e.touches[0].clientY - touchStateRef.current.touchStartY;
        container.scrollLeft = touchStateRef.current.scrollStartX - dx;
        container.scrollTop = touchStateRef.current.scrollStartY - dy;
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        touchStateRef.current.isPinching = false;
      }
      if (e.touches.length === 0) {
        touchStateRef.current.isTouchPanning = false;
      }
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: false });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd);
    container.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
      container.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [zoomScale, onZoomChange]);

  // Mouse Drag-to-pan handlers for zoomed canvas
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (zoomScale > 1.0 && containerRef.current) {
      if ((e.target as HTMLElement)?.closest('.select-text')) return;
      setIsDragging(true);
      setDragStart({
        x: e.clientX,
        y: e.clientY,
        scrollLeft: containerRef.current.scrollLeft,
        scrollTop: containerRef.current.scrollTop
      });
    }
  }, [zoomScale]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging || !containerRef.current) return;
    e.preventDefault();
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    containerRef.current.scrollLeft = dragStart.scrollLeft - dx;
    containerRef.current.scrollTop = dragStart.scrollTop - dy;
  }, [isDragging, dragStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Compute Canvas Night & Sepia CSS Filter
  const getCanvasFilter = () => {
    if (!invertNightFilter) return 'none';
    if (readerTheme === 'dark') {
      return 'invert(0.92) hue-rotate(180deg) contrast(1.15) brightness(0.96)';
    }
    if (readerTheme === 'sepia') {
      return 'sepia(0.38) contrast(0.96) brightness(0.97)';
    }
    return 'none';
  };

  const getContainerBg = () => {
    if (readerTheme === 'dark') {
      return 'bg-[#111316] text-[#E3E6E9]';
    }
    if (readerTheme === 'sepia') {
      return 'bg-[#E2E9F3] text-[#2D3540]';
    }
    return 'bg-[#EFF3F7] text-slate-800';
  };

  if (error || passwordRequest) {
    return (
      <div className={`flex h-full w-full items-center justify-center overflow-auto px-4 py-6 ${getContainerBg()}`}>
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-current/15 p-4 text-center">
          <h4 className="font-serif-title text-lg font-bold">{title}</h4>
          {error ? <p role="alert" className="text-sm">{error}</p> :
            <form className="space-y-2" onSubmit={event => {
              event.preventDefault();
              if (!password) return;
              passwordRequest?.submit(password);
              setPassword('');
              setPasswordRequest(null);
              setLoading(true);
            }}>
              <label className="block space-y-2 text-sm">
                <span>{passwordRequest?.invalid ? 'Şifre doğru değil. Yeniden gir.' : 'Bu PDF şifreli. Açmak için şifresini gir.'}</span>
                <input type="password" autoComplete="off" value={password} onChange={event => setPassword(event.target.value)}
                  className="block min-h-11 w-full rounded-lg border border-current/30 bg-transparent px-3" />
              </label>
              <button type="submit" disabled={!password} className="min-h-10 rounded-lg bg-[#742C3C] px-4 text-sm text-white disabled:opacity-50">PDF’yi Aç</button>
            </form>
          }
          <div className="flex flex-wrap justify-center gap-2 text-sm">
            {error && <button type="button" onClick={() => { setError(null); setLoading(true); setAttempt(value => value + 1); }}
              className="min-h-10 rounded-lg bg-[#742C3C] px-3 font-semibold text-white">Yeniden Dene</button>}
            <a href={pdfUrl} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-current/30 px-3"><ExternalLink className="size-4" /> Ayrı Aç</a>
            <a href={pdfUrl} download rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-current/30 px-3"><Download className="size-4" /> PDF’yi İndir</a>
            {onReplace && <button type="button" onClick={onReplace}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-current/30 px-3"><Paperclip className="size-4" /> Dosyayı Değiştir</button>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onDoubleClick={(e) => {
        if (onDoubleClick) {
          onDoubleClick(e);
        }
      }}
      className={`w-full h-full flex flex-col items-center overflow-auto p-2 sm:p-4 md:p-6 relative transition-colors duration-200 select-none ${getContainerBg()} ${
        zoomScale > 1.0 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
      }`}
    >
      {/* Loading Overlay */}
      {loading && (
        <div className="absolute inset-0 z-20 bg-white/60 dark:bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 text-[#742C3C] dark:text-[#84A0C4] animate-spin" />
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Sayfa {pageNumber} Yükleniyor (%{Math.round(zoomScale * 100)})...
          </span>
        </div>
      )}

      {toolbarHost && !isFullScreenMode && createPortal(<>
        <button type="button" aria-label="PDF araçları" aria-expanded={showTools} title="PDF araçları"
          onClick={() => { setShowSearch(false); setShowTools(value => !value); }}
          className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#B9D0E5] bg-[#EAF2FA] text-[#17344D] hover:bg-[#D8E8F6] dark:border-[#496985] dark:bg-[#202A36] dark:text-[#E6EEF8] dark:hover:bg-[#30465D]">
          <SlidersHorizontal className="size-4" />
        </button>
        {showTools && <div aria-label="PDF araç seçenekleri"
          className="absolute inset-x-0 top-full z-30 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-y border-[#B9D0E5] bg-[#FBFCFE] px-3 py-2 text-xs text-[#17344D] shadow-md dark:border-[#496985] dark:bg-[#111820] dark:text-[#E6EEF8]">
          {/* Mobile-friendly page fitting controls */}
          {pageSize && containerRef.current && (
            <>
              <button type="button" onClick={() => {
                const baseWidth = pageSize.width / Math.max(0.01, zoomScale);
                const availableWidth = Math.max(120, containerRef.current!.clientWidth - 24);
                onZoomChange?.(Math.max(15, Math.min(350, Math.floor(availableWidth / baseWidth * 100))));
                setShowTools(false);
              }} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[#742C3C]/10 px-3 font-bold text-[#742C3C] dark:text-[#BAD0EC]">
                <Move className="size-3.5" /> Genişliğe Sığdır
              </button>
              <button type="button" onClick={() => {
                const baseWidth = pageSize.width / Math.max(0.01, zoomScale);
                const baseHeight = pageSize.height / Math.max(0.01, zoomScale);
                const availableWidth = Math.max(120, containerRef.current!.clientWidth - 24);
                const availableHeight = Math.max(120, containerRef.current!.clientHeight - 24);
                const fit = Math.min(availableWidth / baseWidth, availableHeight / baseHeight) * 100;
                onZoomChange?.(Math.max(15, Math.min(350, Math.floor(fit))));
                setShowTools(false);
              }} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[#742C3C]/10 px-3 font-bold text-[#742C3C] dark:text-[#BAD0EC]">
                <Maximize2 className="size-3.5" /> Sayfaya Sığdır
              </button>
            </>
          )}

          {/* Tam Ekran Okuma Modu Butonu */}
          {onToggleFullScreen && (
            <button
              onClick={() => { setShowTools(false); onToggleFullScreen(); }}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#742C3C] hover:bg-[#5a222f] text-white shadow-xs transition-all active:scale-95"
              title="Tam Ekran Okuma Modu (F tuşu veya Çift Tıklama)"
            >
              <Maximize2 className="w-3.5 h-3.5 text-sky-300" />
              <span>Tam Ekran Okuma</span>
            </button>
          )}

          {readerTheme === 'dark' && (
            <button
              onClick={() => setInvertNightFilter(prev => !prev)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all ${
                invertNightFilter 
                  ? 'bg-sky-400 text-slate-950 shadow-xs' 
                  : 'bg-white/10 text-white/70 hover:text-white'
              }`}
              title="Gece Filtresi (Sayfayı Karartıp Yazıları Aydınlatır)"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Gece Filtresi: {invertNightFilter ? 'Açık' : 'Kapalı'}</span>
            </button>
          )}

          {extractedText && (
            <button
              onClick={() => setShowTextLayer(prev => !prev)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all ${
                showTextLayer 
                  ? 'bg-[#742C3C] text-white' 
                  : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-black/10'
              }`}
              title="Seçilebilir Metin Katmanını Göster/Gizle"
            >
              {showTextLayer ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>Metin Katmanı {showTextLayer ? 'Açık' : 'Kapalı'}</span>
            </button>
          )}

          <button type="button" aria-pressed={cropEnabled} onClick={() => {
            const next = !cropEnabled;
            setCropEnabled(next);
            try { localStorage.setItem('dk_pdf_crop', next ? '1' : '0'); } catch {}
          }} className="inline-flex min-h-9 items-center gap-1 rounded-full px-2 font-bold aria-pressed:bg-[#742C3C] aria-pressed:text-white">
            <Crop className="size-3.5" /> Kenarları Gizle
          </button>
          {onToggleZoomLock && <button type="button" aria-pressed={zoomLocked} onClick={onToggleZoomLock}
            className="inline-flex min-h-9 items-center gap-1 rounded-full px-2 font-bold aria-pressed:bg-[#742C3C] aria-pressed:text-white">
            <Lock className="size-3.5" /> Yakınlaştırmayı Kilitle
          </button>}
          {onGoToPage && <button type="button" aria-expanded={showSearch} onClick={() => {
            setShowTools(false);
            if (showSearch) { searchGeneration.current++; setSearchNote(''); }
            setShowSearch(!showSearch);
          }} className="inline-flex min-h-9 items-center gap-1 rounded-full px-2 font-bold">
            <Search className="size-3.5" /> PDF’de Ara
          </button>}

        </div>}
      {showSearch && onGoToPage && (
        <section aria-label="PDF metin arama" className="absolute inset-x-2 top-full z-30 mx-auto w-auto max-w-xl rounded-b-xl border border-[#742C3C]/20 bg-[#FBFCFE] p-3 shadow-lg dark:bg-[#242024]">
          <form onSubmit={findInPdf} className="flex gap-2">
            <input type="search" value={query} onChange={event => {
              searchGeneration.current++;
              setQuery(event.target.value);
              setHits([]);
              setSearchNote('');
            }} aria-label="PDF’de aranacak metin" placeholder="Kelime veya ifade" className="min-h-10 min-w-0 flex-1 rounded-lg border border-current/25 bg-transparent px-2 text-sm" />
            <button type="submit" disabled={!pdfDoc || query.trim().length < 2} className="rounded-lg bg-[#742C3C] px-3 text-sm text-white disabled:opacity-50">Ara</button>
            <button type="button" aria-label="Aramayı kapat" onClick={() => { searchGeneration.current++; setSearchNote(''); setShowSearch(false); }} className="grid size-10 place-items-center rounded-lg"><X className="size-4" /></button>
          </form>
          {searchNote && <p role="status" className="mt-2 text-xs">{searchNote}</p>}
          {hits.length > 0 && <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto">
            {hits.map(hit => <li key={hit.page}><button type="button"
              onClick={() => { searchGeneration.current++; setShowSearch(false); onGoToPage(hit.page); }}
              className="w-full rounded-lg px-2 py-2 text-left text-xs hover:bg-[#742C3C]/10">
              <strong>Sayfa {hit.page}:</strong> {hit.excerpt}
            </button></li>)}
          </ul>}
        </section>
      )}

      </>, toolbarHost)}

      {blankPage && !loading && (
        <section className="m-auto w-full max-w-2xl space-y-3 rounded-xl border border-current/15 px-4 py-5" aria-label="PDF sayfası görüntüleme durumu">
          <p role="status" className="text-sm font-semibold">{extractedText ? 'Sayfa görsel olarak çizilemedi. Okunabilir metni aşağıda gösteriyorum.' : 'Bu sayfada görünür içerik bulunmadı.'}</p>
          <div className="flex flex-wrap gap-2 text-sm">
            <button type="button" className="rounded-lg border border-current/25 px-3 py-1.5"
              onClick={() => { setCompatibility(true); setAttempt(value => value + 1); }}>Yeniden Çiz</button>
            <a href={`${pdfUrl.split('#')[0]}#page=${pageNumber}`} target="_blank" rel="noopener noreferrer"
              className="rounded-lg border border-current/25 px-3 py-1.5">PDF’yi Ayrı Aç</a>
            {onGoToPage && pageNumber < (pdfDoc?.numPages ?? 0) && <button type="button"
              onClick={() => onGoToPage(pageNumber + 1)} className="rounded-lg border border-current/25 px-3 py-1.5">Sonraki Sayfa</button>}
          </div>
          {extractedText && <p className="whitespace-pre-wrap select-text font-serif text-base leading-relaxed">{extractedText}</p>}
        </section>
      )}
      {/* PDF Canvas Container */}
      <div className={blankPage && !loading ? "hidden" : "min-w-fit flex flex-col items-center justify-center my-auto"}>
        <div className="overflow-hidden rounded-lg border border-black/10 shadow-2xl" style={crop && pageSize ? {
          width: pageSize.width * (1 - crop.left - crop.right),
          height: pageSize.height * (1 - crop.top - crop.bottom)
        } : undefined}>
          <canvas ref={canvasRef} className="block max-w-none bg-white transition-[filter] duration-200"
            style={{
              filter: getCanvasFilter(),
              transform: crop && pageSize ? `translate(${-crop.left * pageSize.width}px, ${-crop.top * pageSize.height}px)` : undefined
            }}
          />
        </div>

        {/* Extracted Text Layer for Copying & Selecting */}
        {showTextLayer && extractedText && (
          <div className="w-full max-w-3xl mt-6 p-4 md:p-6 bg-white dark:bg-[#1A1A1A] rounded-2xl border border-black/10 dark:border-white/10 space-y-2 select-text font-serif text-xs md:text-sm leading-relaxed shadow-lg">
            <div className="flex justify-between items-center text-[11px] font-bold text-[#742C3C] dark:text-[#84A0C4] border-b border-black/5 dark:border-white/5 pb-2 select-none">
              <span className="flex items-center gap-1.5">
                <FileText className="w-4 h-4" />
                <span>PDF Seçilebilir Metin Katmanı (Metin Seç & Alıntı Yap)</span>
              </span>
              <span>Sayfa {pageNumber}</span>
            </div>
            <p className="select-text text-slate-800 dark:text-slate-200 text-justify leading-relaxed whitespace-pre-line">
              {extractedText}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
