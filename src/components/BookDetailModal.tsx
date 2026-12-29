import React, { useState } from 'react';
import { 
  BookOpen, Search, Clock, BookCheck, BookmarkPlus, PauseCircle, Play, 
  Trash2, Edit3, FileUp, Paperclip, ChevronRight, X, AlertTriangle, Eye, Image as ImageIcon, Sparkles, CheckCircle2, Plus 
} from 'lucide-react';
import { findSameBook } from '../lib/bookIdentity';
import { isPreviewBook } from '../lib/previewBook';
import { useApp } from '../context/AppContext';
import { BookStatus, UserBook } from '../types';
import { BookCoverImage } from './BookCoverImage';
import { ChapterAnalysisModal } from './ChapterAnalysisModal';
import { quotationColor } from '../lib/quotationColor';
import { notifyAppToast } from '../lib/appToast';
import { BookFileButton } from './BookFileButton';

interface BookDetailModalProps {
  book: UserBook | null;
  onClose: () => void;
}

export const BookDetailModal: React.FC<BookDetailModalProps> = ({ book, onClose }) => {
  const { 
    userBooks,
    updateBookStatus,
    updateBookCover,
    setActiveBookForReader,
    updateBookTags,
    quotations,
    addQuotation,
    addBookToLibrary,
    deleteBookFromLibrary
  } = useApp();

  const [customCoverUrl, setCustomCoverUrl] = useState<string>('');
  const [showCoverInput, setShowCoverInput] = useState<boolean>(false);
  const [showAddQuoteForm, setShowAddQuoteForm] = useState<boolean>(false);
  const [inlineQuoteText, setInlineQuoteText] = useState<string>('');
  const [inlineQuotePage, setInlineQuotePage] = useState<string>('');
  const [inlineQuoteNote, setInlineQuoteNote] = useState<string>('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [showChapterAnalysisModal, setShowChapterAnalysisModal] = useState<boolean>(false);

  if (!book) return null;

  // Always fetch latest book object from userBooks for instant reactive preview & status updates
  const libraryBook = userBooks.find(b => b.id === book.id) || findSameBook(userBooks, book);
  const currentBook = libraryBook || book;

  // A card that is only being looked at: nothing is saved until the button is pressed.
  if (!libraryBook && isPreviewBook(book)) {
    const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, ...details } = book;
    return (
      <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
        <div onClick={e => e.stopPropagation()} className="dk-paper rounded-[1.4rem] p-5 max-w-sm w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-black/10 dark:border-white/10 text-center space-y-3">
          <div className="relative w-32 h-48 mx-auto rounded-xl overflow-hidden book-shadow">
            <BookCoverImage src={book.coverUrl} alt={book.title} title={book.title} author={book.author} category={book.category} isMultiVolume={book.isMultiVolume} volumeNumber={book.volumeNumber} />
          </div>
          <h3 className="font-serif-title font-bold text-lg">{book.title}</h3>
          <p className="text-xs">{book.author} · {book.totalPages} sayfa</p>
          {book.description && <p className="text-xs leading-relaxed">{book.description}</p>}
          <button type="button" data-action-color="red" onClick={() => addBookToLibrary({ ...details, status: 'want_to_read' })}
            className="w-full min-h-12 rounded-xl text-sm font-bold flex items-center justify-center gap-2">
            <Plus className="w-4 h-4" /> Kütüphaneme Ekle
          </button>
          <button type="button" onClick={onClose} className="w-full min-h-11 rounded-xl text-sm font-semibold bg-black/5 dark:bg-white/10">Kapat</button>
        </div>
      </div>
    );
  }

  const popularGenreTags = ['Roman', 'Felsefe', 'Tarih', 'Şiir', 'Tasavvuf', 'Deneme', 'İslam Tarihi', 'Hikaye', 'Siyaset', 'Bilim', 'Psikoloji'];

  const handleCoverImageUpload = (e: React.ChangeEvent<HTMLInputElement>, bookId: string) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const dataUrl = event.target?.result as string;
        if (dataUrl) {
          const ok = await updateBookCover(bookId, dataUrl, 'user', 100);
          if (!ok) {
            notifyAppToast('Kapak görseli kaydedilemedi. Cihaz depolama alanını kontrol edin.', 'error');
          }
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCustomCoverUrlSubmit = async (bookId: string) => {
    const trimmed = customCoverUrl.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed)) {
      notifyAppToast('Lütfen geçerli bir https:// veya http:// kapak bağlantısı girin.', 'error');
      return;
    }
    const safeHttps = trimmed.startsWith('http://') ? `https://${trimmed.slice(7)}` : trimmed;
    await updateBookCover(bookId, safeHttps, 'user', 100);
    setCustomCoverUrl('');
    setShowCoverInput(false);
  };

  const handleStatusChange = (newStatus: BookStatus) => {
    updateBookStatus(currentBook.id, newStatus);
  };

  const handleAddInlineQuoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineQuoteText.trim()) return;
    addQuotation(
      inlineQuoteText.trim(),
      inlineQuotePage ? parseInt(inlineQuotePage, 10) : undefined,
      inlineQuoteNote.trim() || undefined,
      currentBook.id,
      currentBook.title,
      currentBook.author
    );
    setInlineQuoteText('');
    setInlineQuotePage('');
    setInlineQuoteNote('');
    setShowAddQuoteForm(false);
  };

  const bookProg = Math.round((currentBook.currentPage / Math.max(1, currentBook.totalPages)) * 100);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="dk-paper dk-book-detail rounded-[1.4rem] p-4 sm:p-6 md:p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-black/10 dark:border-white/10 animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="flex justify-between items-start mb-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-[#84A0C4]">
            <span>{currentBook.category}</span>
            {currentBook.subCategory && <span>· {currentBook.subCategory}</span>}
            {currentBook.isMultiVolume && <span>· Cilt {currentBook.volumeNumber || 1}</span>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(true)}
              aria-label="Eseri kütüphaneden kaldır"
              title="Eseri kütüphaneden kaldır"
              className="grid size-11 shrink-0 place-items-center rounded-xl border border-[#742C3C]/20 bg-[#742C3C]/5 text-[#742C3C] transition-colors hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#597FB1] dark:border-[#AAC2E2]/30 dark:text-rose-200 dark:hover:bg-rose-950/40"
            >
              <Trash2 aria-hidden="true" className="size-[18px]" />
            </button>
            <button 
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
              title="Kapat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-6 mb-6">
          {/* Cover Column */}
          <div className="flex flex-col items-center gap-2 shrink-0 mx-auto md:mx-0">
            <div className="relative group w-36 h-52 rounded-xl overflow-hidden book-shadow book-spine-effect">
              <BookCoverImage 
                key={currentBook.coverUrl}
                src={currentBook.coverUrl} 
                alt={currentBook.title}
                title={currentBook.title}
                author={currentBook.author}
                category={currentBook.category}
                isMultiVolume={currentBook.isMultiVolume}
                volumeNumber={currentBook.volumeNumber}
              />
              <label className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 cursor-pointer text-white text-[11px] font-bold p-2 text-center">
                <ImageIcon className="w-6 h-6 text-[#91B5E5]" />
                <span>Resim Yükle</span>
                <input 
                  type="file"
                  accept="image/*"
                  onChange={e => handleCoverImageUpload(e, currentBook.id)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex flex-col gap-1.5 w-full pt-1">
              <a
                href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(`${currentBook.title} ${currentBook.author} kitap kapağı`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2 px-2.5 rounded-xl bg-[#742C3C] hover:bg-[#5B2331] text-white text-[11px] font-bold shadow-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                title="Google Görseller'de Kitap Kapağı Ara"
              >
                <Search className="w-3.5 h-3.5 text-[#D9E5F6] shrink-0" />
                <span>Google Görseller'de Ara</span>
              </a>

              <div className="flex items-center gap-1.5 w-full">
                <label className="flex-1 cursor-pointer py-1.5 px-2 rounded-xl bg-[#E7EEF6] dark:bg-[#1F232C] hover:bg-[#D9E2EE] dark:hover:bg-[#282E3A] text-[11px] font-semibold text-center flex items-center justify-center gap-1">
                  <ImageIcon className="w-3.5 h-3.5 text-[#4D7BB6] dark:text-[#BAD0EC]" />
                  <span>Fotoğraf Yükle</span>
                  <input 
                    type="file"
                    accept="image/*"
                    onChange={e => handleCoverImageUpload(e, currentBook.id)}
                    className="hidden"
                  />
                </label>
                <button
                  onClick={() => setShowCoverInput(!showCoverInput)}
                  className="py-1.5 px-2.5 rounded-xl bg-[#E7EEF6] dark:bg-[#1F232C] hover:bg-[#D9E2EE] dark:hover:bg-[#282E3A] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  title="URL Yapıştırarak Kapak Ekle"
                >
                  <span>URL</span>
                </button>
              </div>
            </div>

            {showCoverInput && (
              <div className="w-full space-y-1.5 pt-1">
                <input
                  type="url"
                  placeholder="Kapak URL yapıştır..."
                  value={customCoverUrl}
                  onChange={e => setCustomCoverUrl(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-[11px] rounded-lg bg-[#E7EEF6] dark:bg-[#1F232C] border border-[#6C8BB2]/25 dark:border-[#8CA8CC]/25"
                />
                <button
                  onClick={() => handleCustomCoverUrlSubmit(currentBook.id)}
                  className="w-full py-1.5 rounded-lg bg-[#742C3C] text-white text-[11px] font-bold hover:bg-[#5a222f] transition-colors cursor-pointer"
                >
                  Kapağı Güncelle
                </button>
              </div>
            )}
          </div>

          {/* Detail Info Column */}
          <div className="flex-1 space-y-3">
            <h2 className="font-serif-title font-bold text-2xl text-[#742C3C] dark:text-[#BAD0EC]">
              {currentBook.title}
            </h2>
            <p className="text-sm font-semibold text-[#2C3240] dark:text-[#D0DCED]">
              {currentBook.author}
            </p>

            <div className="flex flex-wrap gap-2 text-xs text-[#78635A] dark:text-[#9EACBE] pt-1">
              {currentBook.publisher && <span>Yayınevi: <strong>{currentBook.publisher}</strong></span>}
              {currentBook.publishYear && <span>· Yıl: <strong>{currentBook.publishYear}</strong></span>}
              {currentBook.isbn && <span>· ISBN: <strong>{currentBook.isbn}</strong></span>}
            </div>

            <p className="text-xs text-[#5E4A45] dark:text-[#B0BCCC] leading-relaxed pt-1">
              {currentBook.description || 'Bu eser için henüz açıklama girilmemiş.'}
            </p>

            {/* Genre Tag Management Section */}
            <div className="pt-2 pb-1 space-y-2 border-t border-[#6C8BB2]/20 dark:border-[#8CA8CC]/20">
              <span className="block text-[11px] font-bold text-[#78635A] dark:text-[#9EACBE] uppercase tracking-wider">
                Tür Etiketleri
              </span>
              
              <div className="flex flex-wrap gap-1.5">
                {(currentBook.tags || []).map((t, idx) => (
                  <span 
                    key={idx}
                    className="px-2.5 py-1 rounded-lg bg-[#742C3C]/10 text-[#742C3C] dark:bg-[#BAD0EC]/10 dark:text-[#BAD0EC] border border-[#742C3C]/20 dark:border-[#BAD0EC]/20 text-xs font-bold flex items-center gap-1.5"
                  >
                    <span>#{t}</span>
                    <button
                      onClick={() => {
                        const newTags = (currentBook.tags || []).filter(item => item !== t);
                        updateBookTags(currentBook.id, newTags);
                      }}
                      className="hover:text-rose-600 transition-colors cursor-pointer"
                      aria-label={`${t} etiketini kaldır`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                {(!currentBook.tags || currentBook.tags.length === 0) && (
                  <span className="text-xs text-[#78635A] dark:text-[#9EACBE] italic">Henüz etiket eklenmemiş. Aşağıdan seçebilirsiniz:</span>
                )}
              </div>

              <div className="flex flex-wrap gap-1 pt-1">
                {popularGenreTags.filter(pt => !(currentBook.tags || []).includes(pt)).map((pt, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      const newTags = [...(currentBook.tags || []), pt];
                      updateBookTags(currentBook.id, newTags);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-[#E7EEF6] dark:bg-[#1F232C] hover:bg-[#742C3C] hover:text-white text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    + #{pt}
                  </button>
                ))}
              </div>
            </div>

            {/* Progress bar */}
            <div className="pt-2">
              <div className="flex justify-between text-xs font-semibold tabular-nums mb-1">
                <span>Okuma Sayfası: {currentBook.currentPage} / {currentBook.totalPages} Sayfa</span>
                <span className="text-[#742C3C] dark:text-[#B5CDEE]">%{bookProg}</span>
              </div>
              <div className="w-full bg-[#D9E2EE] dark:bg-[#282E3A] h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-[#742C3C] via-[#9B3B48] to-[#91B5E5] h-full rounded-full" 
                  style={{ width: `${bookProg}%` }}
                />
              </div>
            </div>

            {/* Cohesive Jewel-Toned Editorial Status Selector */}
            <div className="pt-3 space-y-2">
              <span className="block text-[11px] font-bold text-[#78635A] dark:text-[#9EACBE] uppercase tracking-wider">
                Okuma Durumu
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { value: 'reading', label: 'Okuyorum', Icon: Clock, color: 'rose' },
                    { value: 'completed', label: 'Okudum', Icon: BookCheck, color: 'blue' },
                    { value: 'want_to_read', label: 'Okuyacağım', Icon: BookmarkPlus, color: 'blue' },
                    { value: 'paused', label: 'Yarıda', Icon: PauseCircle, color: 'gold' },
                  ] as const
                ).map(({ value, label, Icon, color }) => {
                  const active = currentBook.status === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      data-color={color}
                      aria-pressed={active}
                      onClick={() => handleStatusChange(value)}
                      className="px-3 py-2.5 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 border cursor-pointer"
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="whitespace-nowrap">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* AI Chapter Analysis Prominent Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowChapterAnalysisModal(true)}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#5D2140] via-[#742C3C] to-[#2A64B1] hover:brightness-110 text-white text-xs font-bold transition-all flex items-center justify-center gap-2 border border-[#91B5E5]/40 shadow-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#D9E5F6]" />
                <span>Sayfa ve Bölüm Analizi (Entelektüel Tahlil)</span>
              </button>
            </div>

            {/* Main Action Buttons Grid */}
            <div className="grid grid-cols-2 items-stretch gap-2 pt-2">
              <button
                onClick={() => {
                  setActiveBookForReader(currentBook);
                  onClose();
                }}
                data-action-color="red"
                className="w-full min-h-12 py-2 px-2 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current text-[#D9E5F6] shrink-0" />
                <span>Okuyucuda Aç</span>
              </button>

              <BookFileButton book={currentBook} />
            </div>
          </div>
        </div>

        {/* Linked Quotes Section */}
        <div className="border-t border-black/5 dark:border-white/5 pt-4 mt-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-serif-title font-bold text-base text-[#742C3C] dark:text-[#84A0C4]">
              Bu Eserle İlgili Not ve Alıntılarınız ({quotations.filter(q => q.bookId === currentBook.id || q.bookTitle === currentBook.title).length})
            </h4>
            <button
              onClick={() => setShowAddQuoteForm(!showAddQuoteForm)}
              className="px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/10 text-xs font-semibold hover:bg-[#742C3C] hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddQuoteForm ? 'Kapat' : 'Alıntı Ekle'}</span>
            </button>
          </div>

          {showAddQuoteForm && (
            <form onSubmit={handleAddInlineQuoteSubmit} className="p-4 rounded-2xl bg-[#F3F6FA] dark:bg-[#141414] border border-black/5 space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Alıntı / Metin *</label>
                <textarea
                  required
                  rows={2}
                  placeholder="Kitaptan unutulmaz bir cümle veya not yazın..."
                  value={inlineQuoteText}
                  onChange={e => setInlineQuoteText(e.target.value)}
                  className="w-full p-2.5 text-xs rounded-xl bg-white dark:bg-[#1E1E1E] border border-black/10 dark:border-white/10"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Sayfa No</label>
                  <input
                    type="number"
                    placeholder="Örn: 42"
                    value={inlineQuotePage}
                    onChange={e => setInlineQuotePage(e.target.value)}
                    className="w-full p-2 text-xs rounded-xl bg-white dark:bg-[#1E1E1E] border border-black/10 dark:border-white/10"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Kişisel Not</label>
                  <input
                    type="text"
                    placeholder="Düşünceniz..."
                    value={inlineQuoteNote}
                    onChange={e => setInlineQuoteNote(e.target.value)}
                    className="w-full p-2 text-xs rounded-xl bg-white dark:bg-[#1E1E1E] border border-black/10 dark:border-white/10"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddQuoteForm(false)}
                  className="px-3 py-1.5 text-xs rounded-xl font-semibold bg-gray-200 dark:bg-gray-800 cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs rounded-xl font-bold bg-[#742C3C] text-white shadow-sm cursor-pointer"
                >
                  Alıntıyı Kaydet
                </button>
              </div>
            </form>
          )}

          {quotations.filter(q => q.bookId === currentBook.id || q.bookTitle === currentBook.title).length === 0 ? (
            <p className="text-xs text-slate-500 italic">Henüz bu kitaba ait bir alıntı kaydedilmemiş.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {quotations.filter(q => q.bookId === currentBook.id || q.bookTitle === currentBook.title).map(q => (
                <div key={q.id} style={quotationColor(q)} className="dk-archive-entry dk-archive-quote dk-detail-quote p-3.5 rounded-xl text-xs border border-[#6C8BB2]/25 dark:border-[#8CA8CC]/25 space-y-1.5">
                  <p className="font-serif-title text-[#1C2029] dark:text-[#E4EBF6] leading-relaxed">
                    "{q.quoteText}"
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-[#78635A] dark:text-[#9EACBE] pt-0.5">
                    {q.pageNumber ? <span className="tabular-nums">Sayfa {q.pageNumber}</span> : <span />}
                    {q.userNote && <span className="dk-quote-heading font-semibold">{q.userNote}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Delete Confirmation Modal inside Detail Modal */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-60 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
            <div className="bg-[#F7F8FB] dark:bg-[#1C1C1C] rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-rose-500/20 text-center space-y-4 animate-in zoom-in-95 duration-150">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-rose-500/15 to-rose-700/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center mx-auto shadow-xs">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-serif-title font-bold text-lg text-slate-900 dark:text-slate-100">
                  Eseri Kütüphaneden Kaldır
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  <span className="font-semibold text-slate-900 dark:text-slate-200">"{currentBook.title}"</span> adlı eser Kaldırılanlar bölümüne taşınacak; PDF ve kapağı saklanacaktır.
                </p>
              </div>
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  Vazgeç
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteBookFromLibrary(currentBook.id);
                    setShowDeleteConfirm(false);
                    onClose();
                  }}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white shadow-md shadow-rose-900/20 transition-all cursor-pointer active:scale-95"
                >
                  Evet, Sil
                </button>
              </div>
            </div>
          </div>
        )}

        {/* AI Chapter & Progress Analysis Modal */}
        <ChapterAnalysisModal
          book={currentBook}
          isOpen={showChapterAnalysisModal}
          onClose={() => setShowChapterAnalysisModal(false)}
        />

      </div>
    </div>
  );
};
