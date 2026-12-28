import React, { useEffect, useState } from 'react';
import { isValidCoverDimensions, resolveCoverImageSource } from '../lib/coverImageSource';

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
  "Din ve İlahiyat": { bg: "from-emerald-900 to-teal-950", text: "text-emerald-100", accent: "#D4AF37" },
  "Felsefe": { bg: "from-amber-900 to-yellow-950", text: "text-amber-100", accent: "#F59E0B" },
  "Tarih": { bg: "from-amber-950 to-[#4A2616]", text: "text-amber-200", accent: "#B79A63" },
  "Edebiyat": { bg: "from-[#742C3C] to-[#3B121C]", text: "text-rose-100", accent: "#B79A63" },
  "Şiir": { bg: "from-indigo-950 to-purple-950", text: "text-indigo-100", accent: "#A5B4FC" },
  "Psikoloji": { bg: "from-cyan-950 to-blue-950", text: "text-cyan-100", accent: "#38BDF8" },
  "Sosyoloji": { bg: "from-slate-900 to-stone-900", text: "text-slate-200", accent: "#94A3B8" },
  "Eğitim ve Pedagoji": { bg: "from-[#1A5B47] to-[#0B2C22]", text: "text-emerald-100", accent: "#A7DFC5" },
  "Matematik ve Mantık": { bg: "from-[#253C6B] to-[#101B34]", text: "text-blue-100", accent: "#BFD2F5" },
  "Fen ve Doğa Bilimleri": { bg: "from-[#17545E] to-[#09272D]", text: "text-teal-100", accent: "#A8DFDE" },
  "Biyografi ve Hatırat": { bg: "from-[#61392B] to-[#2B1710]", text: "text-amber-100", accent: "#E4C1A3" },
  "Kültür, Sanat ve Medeniyet": { bg: "from-[#5C2432] to-[#2A0E16]", text: "text-amber-100", accent: "#D4AF37" }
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
  const imageSource = verifiedBookCover || baseImageSource;
  const isLoaded = !!imageSource && loadedSource === imageSource && failedSource !== imageSource;

  // Replace generic category stock photos with a title/author-matched book cover.
  // Existing user-uploaded or custom cover URLs are never overwritten.
  useEffect(() => {
    let cancelled = false;
    setVerifiedBookCover(undefined);
    if (!baseImageSource || !baseImageSource.includes('images.unsplash.com') || !title.trim()) return;
    const findCover = async () => {
      try {
        const query = encodeURIComponent((title + ' ' + (author || '')).trim());
        const response = await fetch('https://www.googleapis.com/books/v1/volumes?q=' + query + '&maxResults=8');
        if (response.ok) {
          const data = await response.json();
          const items = Array.isArray(data.items) ? data.items : [];
          const norm = (value: string) => value.toLocaleLowerCase('tr').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/ı/g, 'i').replace(/[^a-z0-9 ]/g, ' ').replace(/\\s+/g, ' ').trim();
          const wantedTitle = norm(title);
          const wantedAuthor = norm(author || '');
          const match = items.find((item: any) => {
            const info = item.volumeInfo || {};
            const foundTitle = norm(info.title || '');
            const foundAuthors = norm((info.authors || []).join(' '));
            return foundTitle && (foundTitle.includes(wantedTitle) || wantedTitle.includes(foundTitle)) &&
              (!wantedAuthor || foundAuthors.includes(wantedAuthor) || wantedAuthor.split(' ').some((part: string) => part.length > 3 && foundAuthors.includes(part)));
          });
          const links = match?.volumeInfo?.imageLinks;
          const cover = links?.extraLarge || links?.large || links?.medium || links?.thumbnail || links?.smallThumbnail;
          if (cover && !cancelled) { setVerifiedBookCover(cover.replace(/^http:/, 'https:').replace('&edge=curl', '')); return; }
        }
      } catch { /* Try Open Library next. */ }
      try {
        const query = 'title=' + encodeURIComponent(title) + '&author=' + encodeURIComponent(author || '') + '&limit=8';
        const response = await fetch('https://openlibrary.org/search.json?' + query);
        if (!response.ok) return;
        const data = await response.json();
        const docs = Array.isArray(data.docs) ? data.docs : [];
        const wantedTitle = title.toLocaleLowerCase('tr').trim();
        const match = docs.find((doc: any) => doc.cover_i && (doc.title || '').toLocaleLowerCase('tr').includes(wantedTitle));
        if (match?.cover_i && !cancelled) setVerifiedBookCover('https://covers.openlibrary.org/b/id/' + match.cover_i + '-L.jpg?default=false');
      } catch { /* Keep the existing image fallback. */ }
    };
    void findCover();
    return () => { cancelled = true; };
  }, [baseImageSource, title, author]);

  const colors = CATEGORY_COLORS[category] || CATEGORY_COLORS["Edebiyat"];

  const showPlaceholder = !isLoaded;
  const placeholderContent = showPlaceholder && compact ? (
    <div aria-hidden="true" className={`h-full w-full bg-gradient-to-br ${colors.bg}`} />
  ) : showPlaceholder ? (
    <div role="img" aria-label={title + " — kapak görseli yüklenemedi; kitap bilgileri gösteriliyor"} style={{ background: category === "Din ve İlahiyat" ? "linear-gradient(145deg,#075B49,#102E2B)" : category === "Felsefe" ? "linear-gradient(145deg,#87531A,#34200D)" : category === "Tarih" ? "linear-gradient(145deg,#68401F,#26170E)" : category === "Şiir" ? "linear-gradient(145deg,#37306E,#17142F)" : "linear-gradient(145deg,#742C3C,#27121B)" }} className={`w-full h-full p-3 flex flex-col justify-between relative overflow-hidden book-spine-effect select-none shadow-md ${className}`}>
      {/* Subtle Background Pattern */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white/10 to-transparent pointer-events-none" />
      
      {/* Top Header Label */}
      <div className="relative z-10 flex justify-between items-start">
        <span className="text-[9px] font-bold tracking-widest uppercase opacity-80 truncate max-w-[80%]" style={{ color: colors.accent }}>
          {category}
        </span>
        {isMultiVolume && (
          <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-black/40 text-white border border-white/20">
            Cilt {volumeNumber || 1}
          </span>
        )}
      </div>

      {/* Center Title & Author */}
      <div className="relative z-10 my-auto text-center px-1">
        <h4 className="font-serif-title font-bold text-xs leading-tight text-white line-clamp-3 mb-1 drop-shadow-sm">
          {title}
        </h4>
        {author && (
          <p className="text-[10px] font-medium opacity-85 line-clamp-1" style={{ color: colors.accent }}>
            {author}
          </p>
        )}
      </div>

      {/* Bottom Emblem */}
      <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-1.5 text-[8px] opacity-60 text-white">
        <span>KAPAK BEKLENİYOR</span>
        <span className="font-bold">✦</span>
      </div>
    </div>
  ) : null;

  return (
    <div className="relative w-full h-full overflow-hidden rounded-xl">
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
      <div className="absolute inset-0 ring-1 ring-inset ring-white/15 rounded-xl pointer-events-none z-20" />

      {/* Graceful Fill-Level Watermark Overlay */}
      {progressPercent > 0 && !isCompleted && (
        <div 
          className="absolute inset-x-0 bottom-0 pointer-events-none transition-all duration-700 ease-out z-10" 
          style={{ height: `${Math.max(12, progressPercent)}%` }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-[#742C3C]/45 via-[#742C3C]/15 to-transparent backdrop-blur-[0.5px]" />
          <div className="absolute bottom-0 inset-x-0 h-1 bg-gradient-to-r from-amber-400 via-[#B79A63] to-emerald-500 shadow-sm" />
        </div>
      )}

      {/* Multi-volume badge */}
      {isMultiVolume && (
        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/80 text-[#B79A63] text-[9px] font-extrabold rounded backdrop-blur-sm border border-white/10 z-20">
          Cilt {volumeNumber || 1}
        </span>
      )}
    </div>
  );
};
