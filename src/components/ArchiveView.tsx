import React, { useState } from 'react';
import { 
  Archive, FileText, Quote as QuoteIcon, BookMarked, Plus, Star, Search, 
  Trash2, RotateCw, X 
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { quotationColor } from '../lib/quotationColor';
import { useKalici } from '../useKalici';
export const ArchiveView: React.FC = () => {
  const { 
    userBooks, 
    reviews, 
    addReview, 
    deleteReview, 
    quotations, 
    addQuotation, 
    deleteQuotation, 
    vocabulary, 
    addVocabularyItem, 
    toggleVocabularyLearned, 
    deleteVocabularyItem 
  } = useApp();

  const [archiveSubTab, setArchiveSubTab] = useKalici<'reviews' | 'quotes' | 'vocabulary'>('archive', 'quotes');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals
  const [showAddReviewModal, setShowAddReviewModal] = useState<boolean>(false);
  const [showAddQuoteModal, setShowAddQuoteModal] = useState<boolean>(false);
  const [showAddWordModal, setShowAddWordModal] = useState<boolean>(false);
  const [flashcardIndex, setFlashcardIndex] = useState<number>(0);
  const [showFlashcardMeaning, setShowFlashcardMeaning] = useState<boolean>(false);
  const [showFlashcardModal, setShowFlashcardModal] = useState<boolean>(false);

  // New Review Form
  const [newReview, setNewReview] = useState({
    bookId: userBooks[0]?.id || '',
    rating: 5,
    content: ''
  });

  // New Quote Form
  const [newQuote, setNewQuote] = useState({
    bookId: userBooks[0]?.id || '',
    quoteText: '',
    pageNumber: 1,
    userNote: '',
    tags: ''
  });

  // New Word Form
  const [newWord, setNewWord] = useState({
    word: '',
    meaning: '',
    exampleSentence: '',
    sourceBookTitle: userBooks[0]?.title || ''
  });

  const handleAddReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetBook = userBooks.find(b => b.id === newReview.bookId) || userBooks[0];
    if (!targetBook || !newReview.content) return;

    addReview({
      bookId: targetBook.id,
      bookTitle: targetBook.title,
      author: targetBook.author,
      rating: newReview.rating,
      content: newReview.content
    });

    setShowAddReviewModal(false);
    setNewReview({ bookId: userBooks[0]?.id || '', rating: 5, content: '' });
  };

  const handleAddQuoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetBook = userBooks.find(b => b.id === newQuote.bookId) || userBooks[0];
    if (!newQuote.quoteText) return;

    addQuotation(
      newQuote.quoteText,
      newQuote.pageNumber,
      newQuote.userNote,
      targetBook?.id,
      targetBook?.title,
      targetBook?.author
    );

    setShowAddQuoteModal(false);
    setNewQuote({ bookId: userBooks[0]?.id || '', quoteText: '', pageNumber: 1, userNote: '', tags: '' });
  };

  const handleAddWordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWord.word || !newWord.meaning) return;

    addVocabularyItem(
      newWord.word,
      newWord.meaning,
      newWord.exampleSentence,
      newWord.sourceBookTitle
    );

    setShowAddWordModal(false);
    setNewWord({ word: '', meaning: '', exampleSentence: '', sourceBookTitle: userBooks[0]?.title || '' });
  };

  // Filtered Lists
  const filteredReviews = reviews.filter(r => 
    r.bookTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.author.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.content.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredQuotes = quotations.filter(q => 
    q.quoteText.toLowerCase().includes(searchQuery.toLowerCase()) ||
    q.bookTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
    q.author.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (q.userNote && q.userNote.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredWords = vocabulary.filter(v => 
    v.word.toLowerCase().includes(searchQuery.toLowerCase()) ||
    v.meaning.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (v.sourceBookTitle && v.sourceBookTitle.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="min-w-0 space-y-4 pb-12 sm:space-y-6">
      {/* Header Banner - Responsive Layout Fix */}
      <div className="dk-color-hero space-y-3 rounded-2xl border border-[#6C8BB2]/30 bg-[#F4F7FB] p-3 sm:space-y-4 sm:p-5 dark:border-[#84A0C4]/25 dark:bg-[#1F232C]">
        <div className="grid min-w-0 gap-3 sm:gap-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-[#496180] dark:text-[#A7BDDA] mb-1">
              <Archive className="w-4 h-4 text-current" />
              <span>Kişisel Bilgi Hazinesi</span>
            </div>
            <h1 className="font-serif-title text-[1.7rem] font-bold leading-tight tracking-[-0.035em] text-[#6B2735] dark:text-[#D2E1F4] sm:text-4xl">
              Arşiv: İnceleme, Alıntı ve Kelimeler
            </h1>
            <p className="mt-1 max-w-xl text-xs sm:text-sm text-[#586474] dark:text-[#B0BCCC]">
              Okuduğunuz eserlerden süzülen fikirler, altı çizilen ilham verici mısralar ve öğrendiğiniz yeni kelimeler.
            </p>
          </div>

          {/* Sub Navigation Segmented Control - Fixed Mobile Grid Layout */}
          <div className="grid min-w-0 grid-cols-3 items-stretch gap-1.5 rounded-xl border border-[#6C8BB2]/25 bg-white/55 p-1 sm:w-fit sm:min-w-[22rem] dark:border-[#84A0C4]/25 dark:bg-black/20">
            <button
              onClick={() => setArchiveSubTab('quotes')} data-color="rose" aria-pressed={archiveSubTab === 'quotes'}
              className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-0.5 py-1 text-center text-[11px] font-semibold leading-tight transition-colors sm:flex-row sm:gap-1.5 sm:px-3 sm:text-xs cursor-pointer"
            >
              <QuoteIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="min-w-0 tabular-nums [overflow-wrap:anywhere]">Alıntılar ({quotations.length})</span>
            </button>

            <button
              onClick={() => setArchiveSubTab('reviews')} data-color="gold" aria-pressed={archiveSubTab === 'reviews'}
              className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-0.5 py-1 text-center text-[11px] font-semibold leading-tight transition-colors sm:flex-row sm:gap-1.5 sm:px-3 sm:text-xs cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span className="min-w-0 tabular-nums [overflow-wrap:anywhere]">İnceleme ({reviews.length})</span>
            </button>

            <button
              onClick={() => setArchiveSubTab('vocabulary')} data-color="blue" aria-pressed={archiveSubTab === 'vocabulary'}
              className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg border px-0.5 py-1 text-center text-[11px] font-semibold leading-tight transition-colors sm:flex-row sm:gap-1.5 sm:px-3 sm:text-xs cursor-pointer"
            >
              <BookMarked className="w-3.5 h-3.5 shrink-0" />
              <span className="min-w-0 tabular-nums [overflow-wrap:anywhere]">Kelime ({vocabulary.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Control & Search Bar - Responsive Fix */}
      <div className="border border-[#6C8BB2]/25 bg-[#FBFCFE] dark:border-[#84A0C4]/25 dark:bg-[#1B1F28] grid min-w-0 gap-2 rounded-xl p-2 sm:grid-cols-[1fr_auto] sm:items-center sm:p-3">
        <div className="relative w-full min-w-0">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#586474] dark:text-[#B0BCCC]" />
          <input 
            type="text"
            placeholder={
              archiveSubTab === 'quotes' ? 'Alıntılarda metin veya kitap ara...' :
              archiveSubTab === 'reviews' ? 'İncelemelerde ara...' : 'Kelimelerde ara...'
            }
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="rounded-lg border border-[#742C3C]/20 bg-white/80 text-[#222631] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/30 dark:bg-black/20 dark:text-[#E2EAF5] min-h-11 w-full pl-10 pr-3 text-base sm:text-sm"
          />
        </div>

        <div className="flex min-w-0 flex-wrap gap-2">
          {archiveSubTab === 'quotes' && (
            <button
              onClick={() => setShowAddQuoteModal(true)} data-action-color="red"
              className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-[#6B2735] px-3 py-2 text-center text-xs font-semibold text-white hover:bg-[#54232C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] w-full sm:w-auto"
            >
              <Plus className="w-4 h-4 text-[#C9DBF2]" />
              <span>Yeni Alıntı Ekle</span>
            </button>
          )}

          {archiveSubTab === 'reviews' && (
            <button
              onClick={() => setShowAddReviewModal(true)} data-action-color="red"
              className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-[#6B2735] px-3 py-2 text-center text-xs font-semibold text-white hover:bg-[#54232C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] w-full sm:w-auto"
            >
              <Plus className="w-4 h-4 text-[#C9DBF2]" />
              <span>İnceleme Yaz</span>
            </button>
          )}

          {archiveSubTab === 'vocabulary' && (
            <div className="dk-action-row grid grid-cols-2 gap-2 w-full sm:w-auto">
              <button
                onClick={() => setShowFlashcardModal(true)} data-action-color="gold"
                className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-[#6C8BB2]/30 bg-[#F4F7FB] px-3 py-2 text-center text-xs font-semibold text-[#6B2735] hover:bg-[#D8E3F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/25 dark:bg-[#1F232C] dark:text-[#D2E1F4] dark:hover:bg-[#2A2F3C] w-full sm:w-auto"
              >
                <RotateCw className="w-4 h-4 shrink-0" />
                <span>Kartlarla Tekrar</span>
              </button>

              <button
                onClick={() => setShowAddWordModal(true)} data-action-color="red"
                className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-[#6B2735] px-3 py-2 text-center text-xs font-semibold text-white hover:bg-[#54232C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] w-full sm:w-auto"
              >
                <Plus className="w-4 h-4 text-[#C9DBF2] shrink-0" />
                <span>Kelime Ekle</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 1. QUOTATIONS SECTION */}
      {archiveSubTab === 'quotes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredQuotes.length === 0 ? (
            <div className="col-span-full bg-[#FBFCFE] dark:bg-[#1B1F28] rounded-3xl p-12 text-center text-[#586474] dark:text-[#B0BCCC] border border-black/5">
              <QuoteIcon className="w-12 h-12 stroke-1 mx-auto text-slate-300 dark:text-slate-700 mb-3" />
              <p className="text-sm">Henüz kaydedilmiş bir alıntı bulunmuyor.</p>
            </div>
          ) : (
            filteredQuotes.map(q => (
              <div 
                key={q.id}
                style={quotationColor(q)}
                className="dk-archive-entry dk-archive-quote bg-[#FBFCFE] dark:bg-[#1B1F28] rounded-2xl p-5 md:p-6 shadow-sm border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 flex flex-col justify-between space-y-4 hover:border-[#6C8BB2]/45 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="dk-quote-heading font-serif-title font-bold text-sm">
                        {q.bookTitle}
                      </h4>
                      <p className="text-xs text-[#586474] dark:text-[#B0BCCC]">{q.author} {q.pageNumber && `· Sayfa ${q.pageNumber}`}</p>
                    </div>

                    <button
                      onClick={() => deleteQuotation(q.id)}
                      className="p-2 rounded text-rose-800 hover:bg-rose-100 dark:text-rose-200 dark:hover:bg-rose-950 transition-colors"
                      title="Sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <blockquote className="font-serif-title text-base leading-relaxed text-[#1C2029] dark:text-[#E4EBF6] py-1">
                    "{q.quoteText}"
                  </blockquote>

                  {q.userNote && (
                    <p className="text-xs text-[#586474] dark:text-[#B0BCCC] bg-[#E7EEF6] dark:bg-[#252935] p-2.5 rounded-xl border border-[#6C8BB2]/20 dark:border-[#8CA8CC]/20">
                      <strong>Notunuz:</strong> {q.userNote}
                    </p>
                  )}
                </div>

                <div className="flex justify-between items-center pt-3 border-t border-black/5 dark:border-white/5">
                  <span className="text-[11px] tabular-nums text-[#586474] dark:text-[#B0BCCC]">
                    {new Date(q.createdAt).toLocaleDateString('tr-TR')}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. REVIEWS SECTION */}
      {archiveSubTab === 'reviews' && (
        <div className="space-y-4">
          {filteredReviews.length === 0 ? (
            <div className="bg-[#FBFCFE] dark:bg-[#1B1F28] rounded-3xl p-12 text-center text-[#586474] dark:text-[#B0BCCC] border border-black/5">
              <FileText className="w-12 h-12 stroke-1 mx-auto text-slate-300 dark:text-slate-700 mb-3" />
              <p className="text-sm">Henüz bir kitap incelemesi yazılmamış.</p>
            </div>
          ) : (
            filteredReviews.map(r => (
              <div 
                key={r.id}
                className="dk-archive-entry dk-archive-review bg-[#FBFCFE] dark:bg-[#1B1F28] rounded-2xl p-6 shadow-sm border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 space-y-3"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#84A0C4]">
                      {r.bookTitle}
                    </h3>
                    <p className="text-xs text-[#586474] dark:text-[#B0BCCC]">{r.author}</p>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-bold tabular-nums text-[#4D7BB6] dark:text-[#BAD0EC]">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span>{r.rating} / 5</span>
                  </div>
                </div>

                <p className="text-xs md:text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
                  {r.content}
                </p>

                <div className="flex justify-between items-center text-[11px] text-[#586474] dark:text-[#B0BCCC] pt-2 border-t border-black/5">
                  <span>Tarih: {new Date(r.createdAt).toLocaleDateString('tr-TR')}</span>
                  <button onClick={() => deleteReview(r.id)} className="font-semibold text-rose-800 dark:text-rose-200 hover:underline">
                    İncelemeyi Sil
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 3. VOCABULARY SECTION */}
      {archiveSubTab === 'vocabulary' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {filteredWords.length === 0 ? (
            <div className="col-span-full bg-[#FBFCFE] dark:bg-[#1B1F28] rounded-3xl p-12 text-center text-[#586474] dark:text-[#B0BCCC] border border-black/5">
              <BookMarked className="w-12 h-12 stroke-1 mx-auto text-slate-300 dark:text-slate-700 mb-3" />
              <p className="text-sm">Henüz kelime defterinize eklenmiş kelime yok.</p>
            </div>
          ) : (
            filteredWords.map(v => (
              <div 
                key={v.id}
                className="dk-archive-entry dk-archive-word bg-[#FBFCFE] dark:bg-[#1B1F28] rounded-2xl p-5 shadow-sm border border-[#6C8BB2]/25 dark:border-[#84A0C4]/25 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex justify-between items-start mb-1">
                    <h4 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#84A0C4]">
                      {v.word}
                    </h4>
                    <button
                      onClick={() => toggleVocabularyLearned(v.id)}
                      className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors ${
                        v.isLearned ? 'bg-sky-100 text-blue-900 dark:bg-blue-950 dark:text-sky-200' : 'bg-sky-100 text-blue-900 dark:bg-blue-950 dark:text-sky-200'
                      }`}
                    >
                      {v.isLearned ? 'Öğrenildi' : 'Öğrenilecek'}
                    </button>
                  </div>

                  <p className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                    {v.meaning}
                  </p>

                  {v.exampleSentence && (
                    <p className="text-xs text-[#586474] dark:text-[#B0BCCC] italic mt-2 bg-[#E2EAF5] dark:bg-[#252935] p-2 rounded-lg">
                      "{v.exampleSentence}"
                    </p>
                  )}
                </div>

                <div className="flex justify-between items-center text-[11px] text-[#586474] dark:text-[#B0BCCC] pt-2 border-t border-black/5">
                  <span>{v.sourceBookTitle || 'Genel Okuma'}</span>
                  <button onClick={() => deleteVocabularyItem(v.id)} className="font-semibold text-rose-800 dark:text-rose-200 hover:underline">
                    Sil
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* FLASHCARD REVIEW MODAL */}
      {showFlashcardModal && vocabulary.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#FBFCFE] dark:bg-[#1B1F28] rounded-3xl p-6 md:p-8 max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-xl border border-black/10">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#84A0C4]">
                Kelime Kartları ile Tekrar ({flashcardIndex + 1} / {vocabulary.length})
              </h3>
              <button onClick={() => setShowFlashcardModal(false)} className="p-1 rounded hover:bg-black/5">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Card view */}
            <div 
              onClick={() => setShowFlashcardMeaning(!showFlashcardMeaning)}
              className="bg-[#E2EAF5] dark:bg-[#252935] rounded-2xl p-8 min-h-[200px] flex flex-col items-center justify-center text-center cursor-pointer border-2 border-[#742C3C]/20 hover:border-[#742C3C] transition-all shadow-md my-4"
            >
              <span className="text-xs text-[#586474] dark:text-[#B0BCCC] mb-2">Dokunarak Anlamı Göster/Gizle</span>
              <h3 className="font-serif-title font-bold text-2xl text-[#742C3C] dark:text-[#84A0C4] mb-3">
                {vocabulary[flashcardIndex].word}
              </h3>

              {showFlashcardMeaning ? (
                <p className="text-sm text-slate-800 dark:text-slate-200 font-medium animate-in fade-in">
                  {vocabulary[flashcardIndex].meaning}
                </p>
              ) : (
                <p className="text-xs text-[#586474] dark:text-[#B0BCCC] italic">Anlamı görmek için tıklayın</p>
              )}
            </div>

            <div className="flex justify-between items-center gap-2 pt-2">
              <button
                onClick={() => {
                  setShowFlashcardMeaning(false);
                  setFlashcardIndex(prev => (prev > 0 ? prev - 1 : vocabulary.length - 1));
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-gray-200 dark:bg-gray-800"
              >
                Önceki
              </button>

              <button
                onClick={() => {
                  toggleVocabularyLearned(vocabulary[flashcardIndex].id);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 text-white"
              >
                {vocabulary[flashcardIndex].isLearned ? 'Öğrenildi' : 'Öğrenildi İşaretle'}
              </button>

              <button
                onClick={() => {
                  setShowFlashcardMeaning(false);
                  setFlashcardIndex(prev => (prev < vocabulary.length - 1 ? prev + 1 : 0));
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#742C3C] text-white"
              >
                Sonraki
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD REVIEW MODAL */}
      {showAddReviewModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#FBFCFE] dark:bg-[#1B1F28] rounded-3xl p-6 max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-xl">
            <h3 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#84A0C4] mb-4">
              Kitap İncelemesi Yaz
            </h3>
            <form onSubmit={handleAddReviewSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium mb-1">Kitap Seçin</label>
                <select
                  value={newReview.bookId}
                  onChange={e => setNewReview({ ...newReview, bookId: e.target.value })}
                  className="min-h-11 w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#742C3C]/20 bg-white/80 text-[#222631] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/30 dark:bg-black/20 dark:text-[#E2EAF5]"
                >
                  {userBooks.map(b => (
                    <option key={b.id} value={b.id}>{b.title} - {b.author}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium mb-1">Değerlendirmeniz (1 - 5 Puan)</label>
                <select
                  value={newReview.rating}
                  onChange={e => setNewReview({ ...newReview, rating: parseInt(e.target.value, 10) || 5 })}
                  className="min-h-11 w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#742C3C]/20 bg-white/80 text-[#222631] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/30 dark:bg-black/20 dark:text-[#E2EAF5] font-bold"
                >
                  <option value={5}>5 Yıldız (Mükemmel)</option>
                  <option value={4}>4 Yıldız (Çok İyi)</option>
                  <option value={3}>3 Yıldız (İyi)</option>
                  <option value={2}>2 Yıldız (Orta)</option>
                  <option value={1}>1 Yıldız (Zayıf)</option>
                </select>
              </div>

              <div>
                <label className="block font-medium mb-1">İnceleme Metni</label>
                <textarea 
                  rows={4}
                  required
                  placeholder="Eserle ilgili tahlil ve görüşleriniz..."
                  value={newReview.content}
                  onChange={e => setNewReview({ ...newReview, content: e.target.value })}
                  className="min-h-11 w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#742C3C]/20 bg-white/80 text-[#222631] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/30 dark:bg-black/20 dark:text-[#E2EAF5] focus:outline-none"
                />
              </div>

              <div className="flex gap-2">
                <button type="button" onClick={() => setShowAddReviewModal(false)} className="flex-1 inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-[#6C8BB2]/30 bg-[#F4F7FB] px-3 py-2 text-center text-xs font-semibold text-[#6B2735] hover:bg-[#D8E3F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/25 dark:bg-[#1F232C] dark:text-[#D2E1F4] dark:hover:bg-[#2A2F3C]">İptal</button>
                <button type="submit" className="flex-1 inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-[#6B2735] px-3 py-2 text-center text-xs font-semibold text-white hover:bg-[#54232C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2]">Kaydet</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD QUOTE MODAL */}
      {showAddQuoteModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#FBFCFE] dark:bg-[#1B1F28] rounded-3xl p-6 max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-xl">
            <h3 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#84A0C4] mb-4">
              Yeni Alıntı Kaydet
            </h3>
            <form onSubmit={handleAddQuoteSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium mb-1">Kaynak Kitap</label>
                <select
                  value={newQuote.bookId}
                  onChange={e => setNewQuote({ ...newQuote, bookId: e.target.value })}
                  className="min-h-11 w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#742C3C]/20 bg-white/80 text-[#222631] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/30 dark:bg-black/20 dark:text-[#E2EAF5]"
                >
                  {userBooks.map(b => (
                    <option key={b.id} value={b.id}>{b.title} - {b.author}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium mb-1">Alıntı Metni *</label>
                <textarea 
                  rows={3}
                  required
                  placeholder="Alıntıladığınız metin..."
                  value={newQuote.quoteText}
                  onChange={e => setNewQuote({ ...newQuote, quoteText: e.target.value })}
                  className="min-h-11 w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#742C3C]/20 bg-white/80 text-[#222631] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/30 dark:bg-black/20 dark:text-[#E2EAF5] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Sayfa Numarası</label>
                  <input 
                    type="number"
                    value={newQuote.pageNumber}
                    onChange={e => setNewQuote({ ...newQuote, pageNumber: parseInt(e.target.value, 10) || 1 })}
                    className="min-h-11 w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#742C3C]/20 bg-white/80 text-[#222631] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/30 dark:bg-black/20 dark:text-[#E2EAF5]"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Notunuz</label>
                  <input 
                    type="text"
                    placeholder="İsteğe bağlı not..."
                    value={newQuote.userNote}
                    onChange={e => setNewQuote({ ...newQuote, userNote: e.target.value })}
                    className="min-h-11 w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#742C3C]/20 bg-white/80 text-[#222631] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/30 dark:bg-black/20 dark:text-[#E2EAF5]"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button type="button" onClick={() => setShowAddQuoteModal(false)} className="flex-1 inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-[#6C8BB2]/30 bg-[#F4F7FB] px-3 py-2 text-center text-xs font-semibold text-[#6B2735] hover:bg-[#D8E3F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/25 dark:bg-[#1F232C] dark:text-[#D2E1F4] dark:hover:bg-[#2A2F3C]">İptal</button>
                <button type="submit" className="flex-1 inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-[#6B2735] px-3 py-2 text-center text-xs font-semibold text-white hover:bg-[#54232C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2]">Kaydet</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD WORD MODAL */}
      {showAddWordModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#FBFCFE] dark:bg-[#1B1F28] rounded-3xl p-6 max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-xl">
            <h3 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#84A0C4] mb-4">
              Kelime Defterine Ekle
            </h3>
            <form onSubmit={handleAddWordSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium mb-1">Kelime *</label>
                <input 
                  type="text"
                  required
                  placeholder="Kelime..."
                  value={newWord.word}
                  onChange={e => setNewWord({ ...newWord, word: e.target.value })}
                  className="min-h-11 w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#742C3C]/20 bg-white/80 text-[#222631] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/30 dark:bg-black/20 dark:text-[#E2EAF5] font-bold"
                />
              </div>

              <div>
                <label className="block font-medium mb-1">Anlamı / Tanımı *</label>
                <textarea 
                  rows={2}
                  required
                  placeholder="Kelimenin anlamı..."
                  value={newWord.meaning}
                  onChange={e => setNewWord({ ...newWord, meaning: e.target.value })}
                  className="min-h-11 w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#742C3C]/20 bg-white/80 text-[#222631] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/30 dark:bg-black/20 dark:text-[#E2EAF5] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-medium mb-1">Örnek Cümle</label>
                <input 
                  type="text"
                  placeholder="Kullanım örneği..."
                  value={newWord.exampleSentence}
                  onChange={e => setNewWord({ ...newWord, exampleSentence: e.target.value })}
                  className="min-h-11 w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#742C3C]/20 bg-white/80 text-[#222631] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/30 dark:bg-black/20 dark:text-[#E2EAF5]"
                />
              </div>

              <div className="flex gap-2">
                <button type="button" onClick={() => setShowAddWordModal(false)} className="flex-1 inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-[#6C8BB2]/30 bg-[#F4F7FB] px-3 py-2 text-center text-xs font-semibold text-[#6B2735] hover:bg-[#D8E3F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2] dark:border-[#84A0C4]/25 dark:bg-[#1F232C] dark:text-[#D2E1F4] dark:hover:bg-[#2A2F3C]">İptal</button>
                <button type="submit" className="flex-1 inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-[#6B2735] px-3 py-2 text-center text-xs font-semibold text-white hover:bg-[#54232C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6C8BB2]">Kaydet</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
