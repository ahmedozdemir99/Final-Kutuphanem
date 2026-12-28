import React, { useEffect, useRef, useState } from 'react';
import { isValidCoverDimensions, resolveCoverImageSource } from '../lib/coverImageSource';
import { lookupCatalogCover } from '../lib/catalogCoverLookup';

interface BookCoverImageProps {
  src?: string;
  alt: string;
  title: string;
  author?: string;
  category?: string;
  className?: string;
  isMultiVolume?: boolean;
  volumeNumber?: number;
  progressPercent?: number; // 0 to 100
  isCompleted?: boolean;
  onCoverLoadResult?: (ok: boolean) => void;
  compact?: boolean;
  deferLoad?: boolean;
}

const CATEGORY_COLORS: Record<string, { bg: string; text: string; accent: string }> = {
  "Din ve İlahiyat": { bg: "from-blue-900 to-blue-950", text: "text-sky-100", accent: "#91B5E5" },
  "Felsefe": { bg: "from-blue-900 to-blue-950", text: "text-sky-100", accent: "#8EB4E5" },
  "Tarih": { bg: "from-blue-950 to-[#19304E]", text: "text-sky-200", accent: "#84A0C4" },
  "Edebiyat": { bg: "from-[#742C3C] to-[#3B121C]", text: "text-rose-100", accent: "#84A0C4" },
  "Şiir": { bg: "from-indigo-950 to-purple-950", text: "text-indigo-100", accent: "#A5B4FC" },
  "Psikoloji": { bg: "from-cyan-950 to-blue-950", text: "text-cyan-100", accent: "#38BDF8" },
  "Sosyoloji": { bg: "from-slate-900 to-stone-900", text: "text-slate-200", accent: "#94A3B8" },
  "Eğitim ve Pedagoji": { bg: "from-[#275189] to-[#112744]", text: "text-sky-100", accent: "#C4D4EA" },
  "Matematik ve Mantık": { bg: "from-[#253C6B] to-[#101B34]", text: "text-blue-100", accent: "#BFD2F5" },
  "Fen ve Doğa Bilimleri": { bg: "from-[#214D86] to-[#10243E]", text: "text-sky-100", accent: "#C7D6EA" },
  "Biyografi ve Hatırat": { bg: "from-[#61392B] to-[#2B1710]", text: "text-sky-100", accent: "#B3C9E7" },
  "Kültür, Sanat ve Medeniyet": { bg: "from-[#5C2432] to-[#2A0E16]", text: "text-sky-100", accent: "#91B5E5" }
};

export const BookCoverImage: React.FC<BookCoverImageProps> = ({
  src,
  alt,
  title,
  author,
  category = 'Edebiyat',
  className = 'w-full h-full object-cover',
  isMultiVolume,
  volumeNumber,
  progressPercent = 0,
  isCompleted = false,
  onCoverLoadResult,
  compact = false,
  deferLoad = false
}) => {
  const [loadedSource, setLoadedSource] = useState<string>();
  const [verifiedBookCover, setVerifiedBookCover] = useState<string>();
  const [failedSource, setFailedSource] = useState<string>();
  const baseImageSource = resolveCoverImageSource(src);
  // Category stock photos must never replace a real or designed book cover.
  const isGenericCategoryImage = !!baseImageSource && baseImageSource.includes('images.unsplash.com');
  const imageSource = verifiedBookCover || (!isGenericCategoryImage ? baseImageSource : undefined);
  const isLoaded = !!imageSource && loadedSource === imageSource && failedSource !== imageSource;

  // Stock images and broken links are replaced by a title + author match, searched
  // only once the card is near the screen.
  const rootRef = useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = useState(false);
  useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') { setIsNear(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setIsNear(true); observer.disconnect(); }
    }, { rootMargin: '200px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const needsLookup = !baseImageSource || isGenericCategoryImage || failedSource === baseImageSource;
  useEffect(() => {
    let cancelled = false;
    setVerifiedBookCover(undefined);
    if (!isNear || !needsLookup || !title.trim()) return;
    void lookupCatalogCover(title, author || '', category).then(url => {
      if (!cancelled && url) setVerifiedBookCover(url);
    }).catch(() => {
      // Keep the built-in cover fallback if external catalogues are unavailable.
    });
    return () => { cancelled = true; };
  }, [isNear, needsLookup, title, author, category]);

  const colors = CATEGORY_COLORS[category] || CATEGORY_COLORS["Edebiyat"];

  // Keep a designed, title-bearing cover visible until a verified real cover loads.
  // This also guarantees a useful cover when external catalogue APIs are unavailable.
  const showPlaceholder = !isLoaded;
  const placeholderContent = showPlaceholder && compact ? (
    <div aria-hidden="true" className={`dk-cover-art flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br p-0.5 ${colors.bg}`}>
      <span className="line-clamp-4 text-center text-[9px] font-bold leading-tight text-white">{title}</span>
    </div>
  ) : showPlaceholder ? (
    <div role="img" aria-label={title + " — kapak görseli yüklenemedi; kitap bilgileri gösteriliyor"} style={{ background: category === "Din ve İlahiyat" ? "linear-gradient(145deg,#23508C,#172A43)" : category === "Felsefe" ? "linear-gradient(145deg,#275FA8,#11253F)" : category === "Tarih" ? "linear-gradient(145deg,#274A78,#101B29)" : category === "Şiir" ? "linear-gradient(145deg,#37306E,#17142F)" : "linear-gradient(145deg,#742C3C,#27121B)" }} className={`dk-cover-art w-full h-full p-3 flex flex-col justify-between relative overflow-hidden book-spine-effect select-none shadow-md ${className}`}>
      {/* Subtle Background Pattern */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white/10 to-transparent pointer-events-none" />
      
      {/* Top Header Label */}
      <div className="relative z-10 flex justify-between items-start">
        <span className="text-[10px] font-bold tracking-widest uppercase opacity-80 truncate max-w-[80%]" style={{ color: colors.accent }}>
          {category}
        </span>
        {isMultiVolume && (
          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-black/40 text-white border border-white/20">
            Cilt {volumeNumber || 1}
          </span>
        )}
      </div>

      {/* Center Title & Author */}
      <div className="relative z-10 my-auto text-center px-1">
        <h4 className="font-serif-title font-bold text-sm sm:text-base leading-snug text-white line-clamp-4 mb-2 drop-shadow-sm">
          {title}
        </h4>
        {author && (
          <p className="text-[11px] sm:text-xs font-semibold opacity-95 line-clamp-2" style={{ color: colors.accent }}>
            {author}
          </p>
        )}
      </div>

      {/* Bottom Emblem */}
      <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-1.5 text-[10px] opacity-60 text-white">
        <span>ESER KAPAĞI</span>
        <span className="font-bold">✦</span>
      </div>
    </div>
  ) : null;

  return (
    <div ref={rootRef} className="relative w-full h-full overflow-hidden rounded-xl">
      {placeholderContent}
      {imageSource && failedSource !== imageSource && (
        <img key={imageSource} src={imageSource} alt={isLoaded ? alt || title : ''}
          aria-hidden={!isLoaded}
          onError={() => {
            setFailedSource(imageSource);
            onCoverLoadResult?.(false);
          }}
          onLoad={({ currentTarget }) => {
            if (!isValidCoverDimensions(currentTarget.naturalWidth, currentTarget.naturalHeight)) {
              setFailedSource(imageSource);
            } else {
              setLoadedSource(imageSource);
            }
            onCoverLoadResult?.(isValidCoverDimensions(currentTarget.naturalWidth, currentTarget.naturalHeight));
          }}
          className={`absolute inset-0 ${className} ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
          loading={deferLoad ? "lazy" : "eager"}
          decoding={deferLoad ? "async" : "auto"}
          referrerPolicy="no-referrer"
        />
      )}

      {/* 3D Realistic Spine Lighting & Bevel Overlay */}
      <div className="absolute top-0 bottom-0 left-0 w-3 bg-gradient-to-r from-black/30 via-white/20 to-transparent pointer-events-none z-20" />
      <div className="absolute top-0 bottom-0 right-0 w-2 bg-gradient-to-l from-black/25 to-transparent pointer-events-none z-20" />
      <div className="absolute inset-0 ring-1 ring-inset ring-white/15 rounded-[inherit] pointer-events-none z-20" />

      {/* Graceful Fill-Level Watermark Overlay */}
      {progressPercent > 0 && !isCompleted && (
        <div 
          className="absolute inset-x-0 bottom-0 pointer-events-none transition-all duration-700 ease-out z-10" 
          style={{ height: `${Math.max(12, progressPercent)}%` }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-[#742C3C]/45 via-[#742C3C]/15 to-transparent backdrop-blur-[0.5px]" />
          <div className="absolute bottom-0 inset-x-0 h-1 bg-gradient-to-r from-sky-400 via-[#84A0C4] to-sky-500 shadow-sm" />
        </div>
      )}

      {/* Multi-volume badge */}
      {isMultiVolume && (
        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/80 text-[#84A0C4] text-[10px] font-extrabold rounded backdrop-blur-sm border border-white/10 z-20">
          Cilt {volumeNumber || 1}
        </span>
      )}
    </div>
  );
};
