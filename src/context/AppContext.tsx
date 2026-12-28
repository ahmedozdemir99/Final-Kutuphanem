import { ownerApiFetch } from '../lib/ownerApiFetch';
import { isTemporaryBookCover } from '../lib/temporaryBookCovers';
import { isBookMissingCover } from '../lib/coverFetcher';
import { MANUAL_CLOUD_BACKUP_LIMIT_MESSAGE, measureManualCloudBackup } from '../lib/manualCloudBackup';
import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, getDocFromServer, setDoc, deleteDoc } from 'firebase/firestore';
import { BookReview, BookStatus, MainTab, Quotation, ReadingSession, UserBook, UserProfile, VocabularyItem, QuranProgress, AppNotification, Badge } from '../types';
import { DEFAULT_USER_BOOKS, DEFAULT_BOOK_COVERS, MAIN_CATEGORIES, inferCategoryForBook } from '../data/catalogData';
import { PERMANENT_BOOKS } from '../data/permanentBooks';
import { auth, db, loginWithGoogle, handleFirestoreError, OperationType, ensureFirestoreNetwork, writeFirestoreUserSnapshotRest, readFirestoreUserSnapshotRest } from '../lib/firebase';
import { commitPortableRestore, readPortableMedia, type PortableMediaRecord } from '../lib/indexedDb';
import { getPhonePdfFile, listPhonePdfBookIds } from '../lib/phonePdfFolder';
import { hasLocalMedia, makePortableBackup, makePortableBackupParts, normalizeCatalogForExport, portableSourceIds, type PortableBackupPart, type PreparedBackup } from '../lib/portableBackup';
import { saveBookFileToIDB, saveCoverToIDB, saveAppDataToIDB, getAppDataFromIDB, deleteBookDataFromIDB, requestPersistentStorage } from '../lib/indexedDb';
import { canDecodeLocalCover, coverPriority, mergeMediaIds, portableFileUrl, readLocalBookFile, restoreLocalBookMedia } from '../lib/bookMedia';
import { validateBackupJSON, ValidationResult } from '../lib/jsonValidator';
import { AVAILABLE_BADGES } from '../data/badgeData';
import { compressImageDataUrl } from '../utils/imageUtils';

interface AppContextType {
  activeTab: MainTab;
  setActiveTab: (tab: MainTab) => void;
  exploreSubTab: 'curriculum' | 'quran' | 'catalog' | 'poets';
  setExploreSubTab: (tab: 'curriculum' | 'quran' | 'catalog' | 'poets') => void;
  userBooks: UserBook[];
  setUserBooks: React.Dispatch<React.SetStateAction<UserBook[]>>;
  readingSessions: ReadingSession[];
  reviews: BookReview[];
  quotations: Quotation[];
  vocabulary: VocabularyItem[];
  userProfile: UserProfile;
  setUserProfile: React.Dispatch<React.SetStateAction<UserProfile>>;
  activeBookForReader: UserBook | null;
  setActiveBookForReader: (book: UserBook | null) => void;
  selectedBookForDetail: UserBook | null;
  setSelectedBookForDetail: (book: UserBook | null) => void;
  cloudSyncStatus: 'synced' | 'syncing' | 'offline' | 'error';
  cloudSyncProgress: number;
  cloudSyncStage: string;
  lastCloudSyncAt: string | null;
  
  // Theme & Global Modals
  notifications: AppNotification[];
  addNotification: (notif: Omit<AppNotification, 'id' | 'createdAt' | 'isRead' | 'time'>) => void;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  deleteNotification: (id: string) => void;
  clearAllNotifications: () => void;
  theme: 'light' | 'dark';

  toggleTheme: () => void;
  isAddBookModalOpen: boolean;
  setIsAddBookModalOpen: (open: boolean) => void;
  isAddQuoteModalOpen: boolean;
  setIsAddQuoteModalOpen: (open: boolean) => void;
  isAddReviewModalOpen: boolean;
  setIsAddReviewModalOpen: (open: boolean) => void;
  isAddPoemModalOpen: boolean;
  setIsAddPoemModalOpen: (open: boolean) => void;

  // Quran Module State & Handlers
  quranProgress: QuranProgress;
  updateQuranProgress: (patch: Partial<QuranProgress>) => void;
  bookmarkAyah: (surahNumber: number, ayahNumber: number) => void;
  toggleFavoriteAyah: (fav: { surahNumber: number; ayahNumber: number; textArabic: string; translationTurkish: string; createdAt: string }) => void;
  saveAyahNote: (surahNumber: number, ayahNumber: number, noteText: string) => void;

  // Book Handlers & Cover Manager
  addBookToLibrary: (bookData: Omit<UserBook, 'id' | 'createdAt' | 'updatedAt'> | (Partial<UserBook> & { title: string; author: string; category: string })) => UserBook;
  updateBookProgress: (bookId: string, newPage: number) => void;
  updateBookStatus: (bookId: string, status: UserBook['status']) => void;
  deleteBookFromLibrary: (bookId: string) => void;
  removedBooks: UserBook[];
  restoreBookToLibrary: (bookId: string) => void;
  permanentlyDeleteRemovedBook: (bookId: string) => Promise<void>;
  logReadingSession: (bookId: string, pagesRead: number) => void;
  attachBookFile: (bookId: string, fileBlob: File) => Promise<string>;
  updateBookCover: (bookId: string, newCoverUrl: string, source?: string, confidence?: number, missingOnly?: boolean | 'temporary-or-missing' | 'waiting') => Promise<boolean>;
  updateBookTags: (bookId: string, tags: string[]) => void;

  // Archive Handlers
  addReview: (review: Omit<BookReview, 'id' | 'createdAt' | 'updatedAt'>) => void;
  deleteReview: (id: string) => void;
  addQuotation: (quoteText: string, pageNum?: number, note?: string, bookId?: string, bookTitle?: string, author?: string) => void;
  deleteQuotation: (id: string) => void;
  addVocabularyItem: (word: string, meaning: string, example?: string, sourceBook?: string) => void;
  toggleVocabularyLearned: (id: string) => void;
  deleteVocabularyItem: (id: string) => void;

  // Backup & Data Sync
  exportUserDataJSON: () => string;
  exportPortableBackup: () => Promise<{ blob: Blob; missingFiles: number; missingCovers: number; missingPersonalCovers: number; mediaCounts: { files: number; covers: number } }>;
  exportPortableBackupParts: (onProgress?: (completed: number, total: number) => void) => AsyncGenerator<PortableBackupPart>;
  restorePortableBackup: (backup: PreparedBackup) => Promise<{booksAdded: number; filesAdded: number; coversAdded: number; mediaKept: number}>;
  importUserDataJSON: (jsonString: string, onProgress?: (progress: number) => void) => Promise<{ success: boolean; validation?: ValidationResult; message: string }>;
  syncAllDataToCloud: (onProgress?: (progress: number) => void, forceSync?: boolean) => Promise<{ success: boolean; message: string }>;
  backupMetadataToCloud: () => Promise<{ success: boolean; message: string }>;
  restoreFromCloud: (uidOverride?: string) => Promise<{ success: boolean; message: string; restoredBooks?: number }>;
  storagePersisted: boolean;
  deduplicateBooks: () => number;
  verifyDataIntegrity: () => { totalBooks: number; totalSessions: number; totalQuotes: number; totalWords: number; integrityOk: boolean };
  newBadgeNotification: Badge | null;
  setNewBadgeNotification: React.Dispatch<React.SetStateAction<Badge | null>>;
  clearBadgeNotification: () => void;
}

export const normalizeBookKey = (str: string) => {
  return (str || '')
    .toLowerCase()
    .replace(/[ıİ]/g, 'i')
    .replace(/[ğĞ]/g, 'g')
    .replace(/[üÜ]/g, 'u')
    .replace(/[şŞ]/g, 's')
    .replace(/[öÖ]/g, 'o')
    .replace(/[çÇ]/g, 'c')
    .replace(/['"’‘`´.,:;!?\-_()[\]{}\\/|#*~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
};

const bookMergeKey = (book: UserBook) =>
  `${normalizeBookKey(book.title)}___${normalizeBookKey(book.author)}${book.isMultiVolume ? `_cilt${book.volumeNumber || 1}` : ''}`;

// The owner explicitly removed this one entry from the built-in catalog.
const removedCatalogBookId = 'bk-mto-0095';
const removedCatalogBook = PERMANENT_BOOKS.find(book => book.id === removedCatalogBookId);
const removedCatalogKey = removedCatalogBook ? bookMergeKey(removedCatalogBook) : undefined;
const deletedBookStorageKey = 'dk_deleted_book_ids';

function readDeletedBookIds(): Set<string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(deletedBookStorageKey) || '[]');
    return new Set(Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);
  } catch { return new Set(); }
}

const isRemovedFromLibrary = (book: UserBook, deletedIds: ReadonlySet<string>) =>
  book.id === removedCatalogBookId || deletedIds.has(book.id) ||
  (!!removedCatalogKey && bookMergeKey(book) === removedCatalogKey);

const filteredLibraryBooks = (books: UserBook[], deletedIds = readDeletedBookIds()) =>
  books.filter(book => book && !isRemovedFromLibrary(book, deletedIds));

export const mergePermanentBooksWithExisting = (existingBooks: UserBook[]): UserBook[] => {
  const deletedIds = readDeletedBookIds();
  const map = new Map<string, UserBook>();

  // 1. Seed with permanent 504 books
  filteredLibraryBooks(PERMANENT_BOOKS, deletedIds).forEach(pb => {
    const key = bookMergeKey(pb);
    map.set(key, { ...pb });
  });

  // 2. Overlay existing books (preserving user's custom progress, notes, ratings, covers, pdfs)
  filteredLibraryBooks(existingBooks, deletedIds).forEach(eb => {
    const key = bookMergeKey(eb);
    if (!map.has(key)) {
      map.set(key, { ...eb });
    } else {
      const target = map.get(key)!;
      target.localMediaIds = mergeMediaIds(target, eb);
      if ((eb.currentPage || 0) > (target.currentPage || 0)) {
        target.currentPage = eb.currentPage;
      }
      if (eb.totalPages && eb.totalPages > target.totalPages) {
        target.totalPages = eb.totalPages;
      }
      if (eb.status && eb.status !== 'want_to_read') {
        target.status = eb.status;
      }
      if (eb.userRating) target.userRating = eb.userRating;
      if (eb.userNotes) {
        if (!target.userNotes) target.userNotes = eb.userNotes;
        else if (!target.userNotes.includes(eb.userNotes)) {
          target.userNotes = `${target.userNotes}\n${eb.userNotes}`;
        }
      }
      if (eb.fileStorageUrl && !target.fileStorageUrl) {
        target.fileStorageUrl = eb.fileStorageUrl;
        target.fileName = eb.fileName;
        target.fileType = eb.fileType;
      }
      if (coverPriority(eb.coverUrl) > coverPriority(target.coverUrl) ||
          (coverPriority(eb.coverUrl) > 1 && eb.coverSource === 'user')) {
        target.coverUrl = eb.coverUrl;
        target.coverSource = eb.coverSource;
        target.coverMatchScore = eb.coverMatchScore;
      }
      if (Array.isArray(eb.tags) && eb.tags.length > 0) {
        target.tags = Array.from(new Set([...(target.tags || []), ...eb.tags]));
      }
    }
  });

  return Array.from(map.values());
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTab, setActiveTab] = useState<MainTab>(() => {
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (tabParam && ['today', 'library', 'explore', 'archive', 'stats', 'chat', 'profile'].includes(tabParam)) {
        return tabParam as MainTab;
      }
    }
    return 'today';
  });

  const [exploreSubTab, setExploreSubTab] = useState<'curriculum' | 'quran' | 'catalog' | 'poets'>(() => {
    if (typeof window !== 'undefined') {
      const subParam = new URLSearchParams(window.location.search).get('sub');
      if (subParam && ['curriculum', 'quran', 'catalog', 'poets'].includes(subParam)) {
        return subParam as 'curriculum' | 'quran' | 'catalog' | 'poets';
      }
    }
    return 'curriculum';
  });

  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'synced' | 'syncing' | 'offline' | 'error'>('offline');
  const [cloudSyncProgress, setCloudSyncProgress] = useState<number>(0);
  const [cloudSyncStage, setCloudSyncStage] = useState<string>('');
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem('dk_last_sync_iso');
    } catch {
      return null;
    }
  });
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const isHydratedRef = useRef<boolean>(false);
  const pendingCloudRestoreUidRef = useRef<string | null>(null);
  const [storagePersisted, setStoragePersisted] = useState<boolean>(false);
  const hasCheckedCloudRestoreRef = useRef<string | null>(null);

  // IndexedDB is the primary snapshot. localStorage is a compact fallback and
  // its small quota must not prevent the IndexedDB snapshot from being saved.
  const safeLocalStorageSet = (key: string, value: any) => {
    const isBooks = key === 'dk_user_books' && Array.isArray(value);
    const persistentValue = isBooks
      ? value.map((book: UserBook) => book && typeof book === 'object'
        ? { ...book, fileStorageUrl: portableFileUrl(book.fileStorageUrl) } : book)
      : value;
    void saveAppDataToIDB(key, persistentValue);

    const compactBooks = (shorten: boolean) => persistentValue.map((book: UserBook) => {
      if (!book || typeof book !== 'object') return book;
      const { fileData, ...copy } = book;
      if (copy.coverUrl?.startsWith('data:')) {
        copy.coverUrl = '';
        copy.coverSource ||= 'embedded';
      }
      if (shorten && copy.description) copy.description = copy.description.slice(0, 200);
      return copy;
    });
    try {
      localStorage.setItem(key, JSON.stringify(isBooks ? compactBooks(false) : persistentValue));
    } catch {
      if (isBooks) {
        try { localStorage.setItem(key, JSON.stringify(compactBooks(true))); } catch {}
      }
    }
  };

  // Load state from localStorage on init with safe error fallback and 504 permanent books guarantee
  const [userBooks, setUserBooks] = useState<UserBook[]>(() => {
    try {
      const saved = localStorage.getItem('dk_user_books');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length >= PERMANENT_BOOKS.length) {
          return filteredLibraryBooks(parsed);
        }
        if (Array.isArray(parsed) && parsed.length > 0) {
          return mergePermanentBooksWithExisting(parsed);
        }
      }
      return filteredLibraryBooks(PERMANENT_BOOKS);
    } catch {
      return filteredLibraryBooks(PERMANENT_BOOKS);
    }
  });
  const [removedBooks, setRemovedBooks] = useState<UserBook[]>([]);
  const userBooksRef = useRef<UserBook[]>(userBooks);
  useEffect(() => {
    userBooksRef.current = userBooks;
  }, [userBooks]);

  const mergeRecordsById = <T extends { id: string }>(current: T[], incoming: T[]): T[] => {
    const known = new Set(current.map(item => item.id));
    return [...current, ...incoming.filter(item => item && typeof item.id === 'string' && !known.has(item.id))];
  };

  const [readingSessions, setReadingSessions] = useState<ReadingSession[]>(() => {
    try {
      const saved = localStorage.getItem('dk_reading_sessions');
      if (saved) return JSON.parse(saved);
    } catch {}
    const todayStr = new Date().toISOString().split('T')[0];
    return [
      {
        id: 'rs-1',
        bookId: 'ub-1',
        bookTitle: 'Saatleri Ayarlama Enstitüsü',
        date: todayStr,
        pagesRead: 15,
        isMultiVolume: false,
        createdAt: new Date().toISOString()
      },
      {
        id: 'rs-2',
        bookId: 'ub-2',
        bookTitle: "İhyâu 'Ulûmi'd-Dîn (1. Cilt)",
        date: todayStr,
        pagesRead: 18,
        isMultiVolume: true,
        createdAt: new Date().toISOString()
      }
    ];
  });

  const [reviews, setReviews] = useState<BookReview[]>(() => {
    try {
      const saved = localStorage.getItem('dk_reviews');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: 'rev-1',
        bookId: 'ub-3',
        bookTitle: 'Bu Ülke',
        author: 'Cemil Meriç',
        rating: 5,
        content: "Cemil Meriç'in kaleme aldığı 'Bu Ülke', Türk aydınının kimlik arayışını ve fikir çilelerini tarafsızca ortaya koyan eşsiz bir klasiktir.",
        createdAt: '2026-09-21T12:00:00.000Z',
        updatedAt: '2026-09-21T12:00:00.000Z'
      }
    ];
  });

  const [quotations, setQuotations] = useState<Quotation[]>(() => {
    try {
      const saved = localStorage.getItem('dk_quotations');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: 'q-1',
        bookId: 'ub-3',
        bookTitle: 'Bu Ülke',
        author: 'Cemil Meriç',
        pageNumber: 42,
        quoteText: 'Kamus, bir milletin namusudur.',
        userNote: 'Dil bilinci ve kültür muhafazası üzerine kilit söz.',
        tags: ['Dil', 'Kültür'],
        createdAt: '2026-09-10T14:00:00.000Z'
      },
      {
        id: 'q-2',
        bookId: 'ub-1',
        bookTitle: 'Saatleri Ayarlama Enstitüsü',
        author: 'Ahmet Hamdi Tanpınar',
        pageNumber: 115,
        quoteText: 'Saat, zamanın kendisi değil, onun ölçüsüdür.',
        userNote: 'Zaman idraki üzerine mükemmel bir cümle.',
        tags: ['Zaman', 'Felsefe'],
        createdAt: '2026-10-20T09:30:00.000Z'
      }
    ];
  });

  const [vocabulary, setVocabulary] = useState<VocabularyItem[]>(() => {
    try {
      const saved = localStorage.getItem('dk_vocabulary');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: 'v-1',
        word: 'Tefekkür',
        meaning: 'Belli bir mesele üzerinde derinlemesine düşünme, zihni yorma.',
        sourceBookTitle: "İhyâu 'Ulûmi'd-Dîn",
        exampleSentence: 'Gazâli, ilmin meyvesinin tefekkür olduğunu belirtir.',
        isLearned: true,
        createdAt: '2026-10-02T10:00:00.000Z'
      },
      {
        id: 'v-2',
        word: 'Hars',
        meaning: 'Kültür, bir cemiyetin sahip olduğu manevi değerlerin bütünü.',
        sourceBookTitle: 'Kültür ve Medeniyet',
        exampleSentence: 'Ziya Gökalp gars ile medeniyeti ayrıştırır.',
        isLearned: false,
        createdAt: '2026-10-18T16:20:00.000Z'
      }
    ];
  });

  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem('dk_user_profile');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      displayName: 'Kütüphane Okuru',
      email: 'okur@dijitalkutuphanem.com',
      dailyTargetPages: 40,
      singleVolumeTargetPages: 20,
      multiVolumeTargetPages: 20,
      autoBackupEnabled: true,
      theme: 'light',
      joinedDate: '2026-01-01',
      reminderEnabled: false,
      reminderTimes: [],
      reminderSound: false,
      badges: []
    };
  });

  // Notifications State & Logic
  const DEFAULT_INITIAL_NOTIFICATIONS: AppNotification[] = [
    {
      id: 'notif-1',
      title: '📖 Günlük Okuma Hatırlatıcı',
      message: 'Bugünkü 40 sayfa okuma hedefinize henüz ulaşmadınız. Kütüphanenizdeki kitaba devam edin.',
      time: 'Bugün 08:30',
      isRead: false,
      type: 'reminder',
      linkTab: 'library',
      createdAt: new Date().toISOString()
    },
    {
      id: 'notif-2',
      title: '🌙 Kur\'an-ı Kerim Hatim İlerlemesi',
      message: '14. Hizb okuma aşamasındasınız. Bugünkü cüz/sayfa hedefinizi tamamlamak için Kur\'an bölümünü açın.',
      time: 'Bugün 14:00',
      isRead: false,
      type: 'milestone',
      linkTab: 'explore',
      createdAt: new Date().toISOString()
    },
    {
      id: 'notif-3',
      title: '✨ Günün Hikmetli Sözü',
      message: 'Bediüzzaman Said Nursi: "Güzel gören güzel düşünür, güzel düşünen hayatından lezzet alır."',
      time: 'Dün 21:00',
      isRead: false,
      type: 'wisdom',
      linkTab: 'today',
      createdAt: new Date(Date.now() - 86400000).toISOString()
    },
    {
      id: 'notif-4',
      title: '🚀 Sistem Güncellemesi',
      message: 'Google Görseller kapak arama 🔍 ve canlı bildirim kutusu aktif edildi!',
      time: '2 gün önce',
      isRead: true,
      type: 'system',
      linkTab: 'today',
      createdAt: new Date(Date.now() - 172800000).toISOString()
    }
  ];

  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    try {
      const saved = localStorage.getItem('dk_notifications');
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_INITIAL_NOTIFICATIONS;
  });

  useEffect(() => {
    if (isHydrated) {
      safeLocalStorageSet('dk_notifications', notifications);
    }
  }, [notifications, isHydrated]);

  const addNotification = (notif: Omit<AppNotification, 'id' | 'createdAt' | 'isRead' | 'time'>) => {
    const newNotif: AppNotification = {
      ...notif,
      id: 'notif-' + Date.now(),
      isRead: false,
      time: 'Az önce',
      createdAt: new Date().toISOString()
    };
    setNotifications(prev => [newNotif, ...prev]);
  };

  const markNotificationAsRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
  };

  const markAllNotificationsAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
  };

  const deleteNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  // Global Modals State

  const [isAddBookModalOpen, setIsAddBookModalOpen] = useState<boolean>(false);
  const [isAddQuoteModalOpen, setIsAddQuoteModalOpen] = useState<boolean>(false);
  const [isAddReviewModalOpen, setIsAddReviewModalOpen] = useState<boolean>(false);
  const [isAddPoemModalOpen, setIsAddPoemModalOpen] = useState<boolean>(false);

  // Theme Sync & Handler
  const theme: 'light' | 'dark' = userProfile.theme === 'dark' ? 'dark' : 'light';
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    if (nextTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    setUserProfile(prev => ({ ...prev, theme: nextTheme }));
  };

  // Quran Progress State
  const [quranProgress, setQuranProgress] = useState<QuranProgress>(() => {
    try {
      const saved = localStorage.getItem('dk_quran_progress');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      lastReadSurah: 1,
      lastReadAyah: 1,
      lastReadPage: 1,
      completedJuzs: [1, 2],
      pagesReadToday: 5,
      versesReadToday: 20,
      completedHatimCount: 1,
      dailyHizbGoal: 1,
      dailyPageGoal: 20,
      readingCalendar: { [new Date().toISOString().split('T')[0]]: 5 },
      bookmarkedAyahs: [{ surahNumber: 1, ayahNumber: 1, createdAt: new Date().toISOString() }],
      favoriteAyahs: [],
      ayahNotes: {}
    };
  });

  const [activeBookForReader, setActiveBookForReaderState] = useState<UserBook | null>(null);
  const [selectedBookForDetail, setSelectedBookForDetail] = useState<UserBook | null>(null);

  const setActiveBookForReader = async (book: UserBook | null) => {
    if (!book) {
      setActiveBookForReaderState(null);
      return;
    }
    // Always fetch the latest book object from userBooks to get the most recent progress
    const latestBook = userBooks.find(b => b.id === book.id) || book;
    
    // Check if there is an exact last page saved in localStorage
    let savedPage = latestBook.currentPage || 1;
    try {
      const localSaved = localStorage.getItem(`dk_last_page_${latestBook.id}`);
      if (localSaved) {
        const parsed = parseInt(localSaved, 10);
        if (!isNaN(parsed) && parsed > 0) {
          savedPage = parsed;
        }
      }
    } catch {}

    const bookWithPage: UserBook = {
      ...latestBook,
      currentPage: Math.max(1, savedPage),
      totalPages: Math.max(latestBook.totalPages || 1, savedPage)
    };
    
    try {
      const idbFile = await readLocalBookFile(latestBook);
      if (idbFile) {
        const updated: UserBook = {
          ...bookWithPage,
          fileStorageUrl: idbFile.objectUrl,
          fileName: idbFile.fileName,
          fileType: idbFile.fileType
        };
        setActiveBookForReaderState(updated);
        setUserBooks(prev => prev.map(b => b.id === latestBook.id ? updated : b));
      } else {
        setActiveBookForReaderState(bookWithPage);
      }
    } catch {
      setActiveBookForReaderState(bookWithPage);
    }
  };
  
  // Persistence Guard: Only save to storage after initial hydration is complete
  useEffect(() => {
    if (!isHydrated) return;
    safeLocalStorageSet('dk_user_books', userBooks);
  }, [userBooks, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    safeLocalStorageSet('dk_removed_books', removedBooks);
  }, [removedBooks, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    safeLocalStorageSet('dk_reading_sessions', readingSessions);
  }, [readingSessions, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    safeLocalStorageSet('dk_reviews', reviews);
  }, [reviews, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    safeLocalStorageSet('dk_quotations', quotations);
  }, [quotations, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    safeLocalStorageSet('dk_vocabulary', vocabulary);
  }, [vocabulary, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    safeLocalStorageSet('dk_user_profile', userProfile);
  }, [userProfile, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    safeLocalStorageSet('dk_quran_progress', quranProgress);
  }, [quranProgress, isHydrated]);

  // Restore IndexedDB file, backup data & cover references on mount + request persistent storage
  useEffect(() => {
    async function loadAllData() {
      try {
        requestPersistentStorage().then(persisted => {
          setStoragePersisted(persisted);
        }).catch(() => {});

        const [
          savedBooks, 
          savedSessions, 
          savedReviews, 
          savedQuotes, 
          savedVocab, 
          savedQuran,
          savedNotifs,
          savedProfile,
          savedRemovedBooks
        ] = await Promise.all([
          getAppDataFromIDB('dk_user_books'),
          getAppDataFromIDB('dk_reading_sessions'),
          getAppDataFromIDB('dk_reviews'),
          getAppDataFromIDB('dk_quotations'),
          getAppDataFromIDB('dk_vocabulary'),
          getAppDataFromIDB('dk_quran_progress'),
          getAppDataFromIDB('dk_notifications'),
          getAppDataFromIDB('dk_user_profile'),
          getAppDataFromIDB('dk_removed_books')
        ]);

        let localBooks: UserBook[] = [];
        try {
          const rawLs = localStorage.getItem('dk_user_books');
          if (rawLs) {
            const parsedLs = JSON.parse(rawLs);
            if (Array.isArray(parsedLs)) localBooks = parsedLs;
          }
        } catch {}

        const idbBooks = Array.isArray(savedBooks) ? savedBooks : [];
        const combinedSources = [...idbBooks, ...localBooks];
        const baseBooksToEnrich = mergePermanentBooksWithExisting(combinedSources);

        const enriched = await Promise.all(baseBooksToEnrich.map(async book => {
          const restored = await restoreLocalBookMedia(book);
          return { ...restored, coverUrl: restored.coverUrl || DEFAULT_BOOK_COVERS[book.category] || DEFAULT_BOOK_COVERS['Edebiyat'] };
        }));
        setUserBooks(enriched);
        userBooksRef.current = enriched;
        const removedRaw = Array.isArray(savedRemovedBooks) ? savedRemovedBooks as UserBook[] : [];
        const restoredRemoved = await Promise.all(removedRaw.map(book => restoreLocalBookMedia(book)));
        setRemovedBooks(restoredRemoved);
        safeLocalStorageSet('dk_user_books', enriched);
        if (Array.isArray(savedSessions)) setReadingSessions(savedSessions);
        if (Array.isArray(savedReviews)) setReviews(savedReviews);
        if (Array.isArray(savedQuotes)) setQuotations(savedQuotes);
        if (Array.isArray(savedVocab)) setVocabulary(savedVocab);
        if (savedQuran && typeof savedQuran === 'object') setQuranProgress(savedQuran);
        if (Array.isArray(savedNotifs)) setNotifications(savedNotifs);
        if (savedProfile && typeof savedProfile === 'object') {
          setUserProfile(prev => ({ ...prev, ...savedProfile }));
        }

        // Mark as hydrated so future state changes trigger saves and deferred auto cloud restore can run safely
        isHydratedRef.current = true;
        setIsHydrated(true);
      } catch (err) {
        console.warn('Persistence hydration warning:', err);
        isHydratedRef.current = true;
        setIsHydrated(true); // Proceed anyway to avoid locking the app
      }
    }
    loadAllData();
  }, []);

  useEffect(() => {
    if (!isHydrated || !pendingCloudRestoreUidRef.current) return;
    const uid = pendingCloudRestoreUidRef.current;
    pendingCloudRestoreUidRef.current = null;
    restoreFromCloud(uid).catch(() => {});
  }, [isHydrated]);

  const [newBadgeNotification, setNewBadgeNotification] = useState<Badge | null>(null);

  useEffect(() => {
    if (!isHydrated) return;

    const completedBooks = userBooks.filter(b => b.status === 'completed').length;
    const totalPages = readingSessions.reduce((sum, s) => sum + s.pagesRead, 0);

    const earnedBadges = AVAILABLE_BADGES
      .filter(badge => {
        if (badge.requirementType === 'completedBooks') return completedBooks >= badge.requirement;
        if (badge.requirementType === 'totalPages') return totalPages >= badge.requirement;
        return false;
      });
      
    const earnedBadgeIds = earnedBadges.map(b => b.id);
    const prevBadgeIds = userProfile.badges || [];

    // Check for newly earned badges
    const newlyEarned = earnedBadges.find(b => !prevBadgeIds.includes(b.id));
    if (newlyEarned) {
        setNewBadgeNotification(newlyEarned);
        setTimeout(() => setNewBadgeNotification(null), 6000);
    }

    // Only update if badges actually changed to avoid infinite loop
    if (JSON.stringify(earnedBadgeIds.sort()) !== JSON.stringify(prevBadgeIds.sort())) {
      setUserProfile(prev => ({ ...prev, badges: earnedBadgeIds }));
    }
  }, [userBooks, readingSessions, isHydrated]);

  // Hydration has already merged records without deleting their local media.


  // Firebase Auth listener: track real Google accounts cleanly and auto-restore cloud snapshot ONLY when local storage was wiped or on Google login
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (user) {
        setCloudSyncStatus('synced');
        setUserProfile(prev => ({
          ...prev,
          uid: user.uid,
          displayName: user.displayName || prev.displayName,
          email: user.email || prev.email,
          photoURL: user.photoURL || prev.photoURL
        }));

        // If user signed in with a real Google account (not ephemeral anonymous) and we haven't checked cloud restore in this session
        if (!user.isAnonymous && hasCheckedCloudRestoreRef.current !== user.uid) {
          hasCheckedCloudRestoreRef.current = user.uid;
          // Single-read check ONLY when local user has no restored backup yet or freshly signed in
          const hasLocalRestore = !!localStorage.getItem('dk_last_backup_restore_at') || !!localStorage.getItem('dk_last_sync_time');
          if (!hasLocalRestore) {
            if (isHydratedRef.current) {
              restoreFromCloud(user.uid).catch(() => {});
            } else {
              pendingCloudRestoreUidRef.current = user.uid;
            }
          }
        }
      } else {
        setCloudSyncStatus('offline');
      }
    });

    return () => unsubscribeAuth();
  }, []);

  // Periodic background auto-sync to Cloud and IndexedDB every 30 seconds + on visibilitychange/unload
  // Periodic auto-sync removed to drastically reduce Firestore read/write quota usage.
  // Sync now is strictly manual via UI trigger.

  // Helper function to sanitize any object for Firestore (removes undefined fields)
  const cleanForFirestore = (obj: any): any => {
    if (obj === null || obj === undefined) return null;
    if (typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) {
      return obj.filter(item => item !== undefined).map(cleanForFirestore);
    }
    const clean: Record<string, any> = {};
    for (const [key, val] of Object.entries(obj)) {
      if (val !== undefined) {
        clean[key] = cleanForFirestore(val);
      }
    }
    return clean;
  };

  // Helper for resilient Firestore writes with quota limit handling
  const safeFirestoreSet = async (docRef: any, data: any) => {
    if (!auth.currentUser) return;
    try {
      const sanitized = cleanForFirestore(data);
      await setDoc(docRef, sanitized);
    } catch (err: any) {
      if (err?.code === 'resource-exhausted') {
        console.warn("Firestore kota limiti aşıldı; veriler yerel hafızada güvendedir.");
        setCloudSyncStatus('offline');
      } else {
        console.warn("Firestore yazma uyarısı:", err?.message || err);
      }
    }
  };

  const safeFirestoreDelete = async (docRef: any) => {
    if (!auth.currentUser) return;
    try {
      await deleteDoc(docRef);
    } catch (err: any) {
      if (err?.code === 'resource-exhausted') {
        console.warn("Firestore kota limiti aşıldı.");
        setCloudSyncStatus('offline');
      } else {
        console.warn("Firestore silme uyarısı:", err?.message || err);
      }
    }
  };

  // Quran Handlers
  const updateQuranProgress = (patch: Partial<QuranProgress>) => {
    setQuranProgress(prev => {
      return { ...prev, ...patch };
    });
  };

  const bookmarkAyah = (surahNumber: number, ayahNumber: number) => {
    setQuranProgress(prev => {
      const bookmarked = prev.bookmarkedAyahs || [];
      const exists = bookmarked.some(b => b.surahNumber === surahNumber && b.ayahNumber === ayahNumber);
      const updated = exists 
        ? bookmarked.filter(b => !(b.surahNumber === surahNumber && b.ayahNumber === ayahNumber))
        : [...bookmarked, { surahNumber, ayahNumber, createdAt: new Date().toISOString() }];

      const newProg = { ...prev, bookmarkedAyahs: updated };
      return newProg;
    });
  };

  const toggleFavoriteAyah = (fav: { surahNumber: number; ayahNumber: number; textArabic: string; translationTurkish: string; createdAt: string }) => {
    setQuranProgress(prev => {
      const favs = prev.favoriteAyahs || [];
      const exists = favs.some(f => f.surahNumber === fav.surahNumber && f.ayahNumber === fav.ayahNumber);
      const updated = exists 
        ? favs.filter(f => !(f.surahNumber === fav.surahNumber && f.ayahNumber === fav.ayahNumber))
        : [fav, ...favs];

      const newProg = { ...prev, favoriteAyahs: updated };
      return newProg;
    });
  };

  const saveAyahNote = (surahNumber: number, ayahNumber: number, noteText: string) => {
    setQuranProgress(prev => {
      const key = `${surahNumber}_${ayahNumber}`;
      const updatedNotes = { ...(prev.ayahNotes || {}), [key]: noteText };
      const newProg = { ...prev, ayahNotes: updatedNotes };
      return newProg;
    });
  };

  const saveBookToFirestore = async (book: UserBook) => {
    // Firestore writes are now deferred to throttled background sync
  };

  const updateBookCover = async (bookId: string, newCoverUrl: string, source: string = 'user', confidence: number = 100, missingOnly: boolean | 'temporary-or-missing' | 'waiting' = false) => {
    const canWrite = () => userBooksRef.current.some(book => book.id === bookId && (
      !missingOnly ||
      isBookMissingCover(book) ||
      (missingOnly === 'temporary-or-missing' && isTemporaryBookCover(book.coverUrl)) ||
      (missingOnly === 'waiting' && (isTemporaryBookCover(book.coverUrl) || !book.coverUrl?.startsWith('data:image/')))
    ));
    if (!canWrite()) return false;
    let finalCoverUrl = newCoverUrl;
    if (newCoverUrl && typeof newCoverUrl === 'string' && newCoverUrl.startsWith('data:image')) {
      try {
        finalCoverUrl = await compressImageDataUrl(newCoverUrl, 600, 900, 0.75);
      } catch (err) {
        console.warn('Cover compression fallback:', err);
      }
    }

    if (!canWrite()) return false;
    if (coverPriority(finalCoverUrl) > 0) {
      try {
        await saveCoverToIDB(bookId, finalCoverUrl);
      } catch (err) {
        console.warn('Kapak kaydedilemedi:', err);
        return false;
      }
    }

    setUserBooks(prev => prev.map(b => {
      if (b.id === bookId) {
        const updated: UserBook = {
          ...b,
          coverUrl: finalCoverUrl,
          coverSource: source as any,
          coverMatchScore: confidence,
          updatedAt: new Date().toISOString()
        };
        saveBookToFirestore(updated);
        return updated;
      }
      return b;
    }));
    return true;
  };

  const attachBookFile = async (bookId: string, fileBlob: File): Promise<string> => {
    if (!/\.(?:pdf|epub)$/i.test(fileBlob.name) || fileBlob.size === 0) {
      throw new Error('Boş olmayan bir PDF veya EPUB seçin.');
    }
    void requestPersistentStorage().then(setStoragePersisted);
    const fileType = /\.epub$/i.test(fileBlob.name) ? 'epub' : 'pdf';
    if (fileType === 'pdf' && !(await fileBlob.slice(0, 1024).text()).includes('%PDF-')) {
      throw new Error('Bu dosya geçerli bir PDF değil. Varsa eski bağlantı korunuyor.');
    }
    const objectUrl = await saveBookFileToIDB(bookId, fileBlob, fileBlob.name, fileType);
    
    setUserBooks(prev => prev.map(b => {
      if (b.id === bookId) {
        const updatedBook = {
          ...b,
          fileStorageUrl: objectUrl,
          fileName: fileBlob.name,
          fileType: fileType as 'pdf' | 'epub',
          updatedAt: new Date().toISOString()
        };
        saveBookToFirestore(updatedBook);
        return updatedBook;
      }
      return b;
    }));

    return objectUrl;
  };

  const updateBookTags = (bookId: string, tags: string[]) => {
    const now = new Date().toISOString();
    setUserBooks(prev => prev.map(b => {
      if (b.id === bookId) {
        const updated = { ...b, tags, updatedAt: now };
        saveBookToFirestore(updated);
        return updated;
      }
      return b;
    }));
  };

  const addBookToLibrary = (bookData: Omit<UserBook, 'id' | 'createdAt' | 'updatedAt'> | (Partial<UserBook> & { title: string; author: string; category: string })): UserBook => {
    const now = new Date().toISOString();
    let resultBook: UserBook;
    if ('id' in bookData && bookData.id) {
      const deletedIds = readDeletedBookIds();
      if (deletedIds.delete(bookData.id)) {
        try { localStorage.setItem(deletedBookStorageKey, JSON.stringify([...deletedIds])); } catch {}
      }
    }

    setUserBooks(prev => {
      // Robust check for existing book by ID or case-insensitive title and author match
      const incomingKey = bookMergeKey({
        ...bookData,
        id: ('id' in bookData && bookData.id) ? bookData.id : 'incoming-book'
      } as UserBook);
      const existingIndex = prev.findIndex(b =>
        (('id' in bookData && bookData.id && b.id === bookData.id)) ||
        bookMergeKey(b) === incomingKey
      );

      if (existingIndex !== -1) {
        // Book exists: Update its createdAt to 'now' so it moves to top of 'recent' list, and merge any new metadata
        const existingBook = prev[existingIndex];
        resultBook = {
          ...existingBook,
          ...bookData,
          id: existingBook.id,
          currentPage: Math.max(existingBook.currentPage || 0, bookData.currentPage || 0),
          totalPages: Math.max(existingBook.totalPages || 0, bookData.totalPages || 0),
          status: existingBook.status,
          coverUrl: (bookData.coverUrl && coverPriority(bookData.coverUrl) > coverPriority(existingBook.coverUrl))
            ? bookData.coverUrl : existingBook.coverUrl,
          fileStorageUrl: existingBook.fileStorageUrl || bookData.fileStorageUrl,
          fileName: existingBook.fileName || bookData.fileName,
          fileType: existingBook.fileType || bookData.fileType,
          localMediaIds: mergeMediaIds(existingBook, bookData as UserBook),
          userNotes: [existingBook.userNotes, bookData.userNotes].filter(Boolean).filter((value, index, all) => all.indexOf(value) === index).join('\\n') || undefined,
          tags: Array.from(new Set([...(existingBook.tags || []), ...(bookData.tags || [])])),
          updatedAt: now,
          createdAt: existingBook.createdAt
        };
        
        const rest = prev.filter((_, i) => i !== existingIndex);
        const newList = [resultBook, ...rest];
        
        // Background sync to Firestore
        saveBookToFirestore(resultBook);
        return newList;
      } else {
        // Brand new book
        const bookId = ('id' in bookData && bookData.id) ? bookData.id : `ub-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        resultBook = {
          publisher: 'Klasik Yayınları',
          totalPages: 280,
          currentPage: 0,
          coverUrl: DEFAULT_BOOK_COVERS[bookData.category] || DEFAULT_BOOK_COVERS['Edebiyat'],
          description: '',
          status: 'reading',
          ...bookData,
          id: bookId,
          userId: auth.currentUser?.uid,
          createdAt: now,
          updatedAt: now
        };
        
        const newList = [resultBook, ...prev];
        saveBookToFirestore(resultBook);
        if (resultBook.coverUrl && resultBook.coverUrl.trim() !== '') {
          saveCoverToIDB(resultBook.id, resultBook.coverUrl).catch(() => {});
        }
        return newList;
      }
    });

    // In React state batching, construct the return object cleanly
    const existingInState = userBooks.find(b => 
      (('id' in bookData && bookData.id && b.id === bookData.id)) ||
      (b.title.trim().toLowerCase() === bookData.title.trim().toLowerCase() && 
       b.author.trim().toLowerCase() === bookData.author.trim().toLowerCase())
    );

    if (existingInState) {
      return {
        ...existingInState,
        ...bookData,
        updatedAt: now,
        createdAt: now
      };
    }

    return {
      publisher: 'Klasik Yayınları',
      totalPages: 280,
      currentPage: 0,
      coverUrl: DEFAULT_BOOK_COVERS[bookData.category] || DEFAULT_BOOK_COVERS['Edebiyat'],
      description: '',
      status: 'reading',
      ...bookData,
      id: ('id' in bookData && bookData.id) ? bookData.id : `ub-${Date.now()}`,
      userId: auth.currentUser?.uid,
      createdAt: now,
      updatedAt: now
    };
  };

  const updateBookProgress = (bookId: string, newPage: number) => {
    const now = new Date().toISOString();
    const todayStr = now.split('T')[0];
    const validPage = Math.max(1, Math.floor(newPage));

    try {
      localStorage.setItem(`dk_last_page_${bookId}`, String(validPage));
    } catch {}

    const targetBook = userBooks.find(b => b.id === bookId);
    let pagesDiff = 0;
    let updatedBookToSave: UserBook | null = null;

    setUserBooks(prev => {
      return prev.map(b => {
        if (b.id === bookId) {
          pagesDiff = Math.max(0, validPage - b.currentPage);
          const finalTotal = Math.max(b.totalPages || 1, validPage);
          const updatedStatus = validPage >= finalTotal ? 'completed' : b.status === 'want_to_read' ? 'reading' : b.status;

          const updatedBook: UserBook = {
            ...b,
            currentPage: validPage,
            totalPages: finalTotal,
            status: updatedStatus,
            endDate: updatedStatus === 'completed' && !b.endDate ? todayStr : b.endDate,
            updatedAt: now
          };
          updatedBookToSave = updatedBook;
          return updatedBook;
        }
        return b;
      });
    });

    // Also keep activeBookForReader state synchronized
    setActiveBookForReaderState(current => {
      if (current && current.id === bookId) {
        return {
          ...current,
          currentPage: validPage,
          totalPages: Math.max(current.totalPages || 1, validPage)
        };
      }
      return current;
    });

    if (updatedBookToSave) {
      saveBookToFirestore(updatedBookToSave);
    }
    if (pagesDiff > 0 && targetBook) {
      logReadingSession(bookId, pagesDiff);
    }
  };

  const updateBookStatus = (bookId: string, status: UserBook['status']) => {
    const now = new Date().toISOString();
    setUserBooks(prev => prev.map(b => {
      if (b.id === bookId) {
        const updated = { ...b, status, updatedAt: now };
        saveBookToFirestore(updated);
        return updated;
      }
      return b;
    }));
  };

  const clearBadgeNotification = () => setNewBadgeNotification(null);

  const mergeAndDeduplicateBooksList = (list1: UserBook[], list2?: UserBook[]): UserBook[] => {
    const combined = filteredLibraryBooks([...(list1 || []), ...(list2 || [])]);
    const seen = new Map<string, UserBook>();

    const normalizeKey = (str?: string) => {
      if (!str) return '';
      return str
        .toLowerCase()
        .replace(/[ıİI]/g, 'i')
        .replace(/[ğĞ]/g, 'g')
        .replace(/[üÜ]/g, 'u')
        .replace(/[şŞ]/g, 's')
        .replace(/[öÖ]/g, 'o')
        .replace(/[çÇ]/g, 'c')
        .replace(/['"’‘`´.,:;!?\-_()\[\]{}\\/|#*~]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    };

    for (const book of combined) {
      if (!book || !book.title) continue;
      const titleKey = normalizeKey(book.title);
      if (!titleKey) continue;
      const authorKey = normalizeKey(book.author);
      const vol = book.isMultiVolume ? `_cilt${book.volumeNumber || 1}` : '';
      const key = `${titleKey}___${authorKey}${vol}`;

      if (!seen.has(key)) {
        seen.set(key, { ...book });
      } else {
        const existing = seen.get(key)!;

        const bookCoverScore = (book.coverUrl && !book.coverUrl.includes('placeholder')) 
          ? (book.coverUrl.startsWith('data:') ? 70 : 50) : 0;
        const existCoverScore = (existing.coverUrl && !existing.coverUrl.includes('placeholder')) 
          ? (existing.coverUrl.startsWith('data:') ? 70 : 50) : 0;

        const bookScore = (book.currentPage || 0) * 10 + (book.fileStorageUrl ? 100 : 0) + (book.userNotes ? 25 : 0) + bookCoverScore;
        const existScore = (existing.currentPage || 0) * 10 + (existing.fileStorageUrl ? 100 : 0) + (existing.userNotes ? 25 : 0) + existCoverScore;

        const winner = bookScore > existScore ? { ...book } : { ...existing };
        const loser = bookScore > existScore ? existing : book;
        winner.localMediaIds = mergeMediaIds(winner, loser);

        // Merge page progress & metadata seamlessly
        winner.currentPage = Math.max(winner.currentPage || 0, loser.currentPage || 0);
        winner.totalPages = Math.max(winner.totalPages || 0, loser.totalPages || 0, winner.currentPage);

        // Respect status derived from latest updatedAt timestamp or explicit page completion
        const winnerTime = new Date(winner.updatedAt || 0).getTime();
        const loserTime = new Date(loser.updatedAt || 0).getTime();
        if (loserTime > winnerTime && loser.status) {
          winner.status = loser.status;
          winner.updatedAt = loser.updatedAt;
        }

        if (winner.currentPage >= winner.totalPages && winner.totalPages > 0) {
          winner.status = 'completed';
        }

        if (!winner.coverUrl || winner.coverUrl.includes('placeholder') || winner.coverUrl.trim() === '') {
          winner.coverUrl = loser.coverUrl;
        } else if (loser.coverUrl && loser.coverUrl.startsWith('data:') && !winner.coverUrl.startsWith('data:')) {
          winner.coverUrl = loser.coverUrl;
        }

        if (!winner.fileStorageUrl && loser.fileStorageUrl) {
          winner.fileStorageUrl = loser.fileStorageUrl;
          winner.fileName = loser.fileName;
          winner.fileType = loser.fileType;
        }

        if (loser.userNotes && !winner.userNotes?.includes(loser.userNotes)) {
          winner.userNotes = winner.userNotes ? `${winner.userNotes}\n${loser.userNotes}` : loser.userNotes;
        }

        if (loser.userRating && !winner.userRating) {
          winner.userRating = loser.userRating;
        }

        winner.tags = Array.from(new Set([...(winner.tags || []), ...(loser.tags || [])]));

        seen.set(key, winner);
      }
    }

    return Array.from(seen.values());
  };

  const deduplicateBooks = (): number => {
    let removedCount = 0;

    const normalizeKey = (str: string) => {
      return (str || '')
        .toLowerCase()
        .replace(/[ıİ]/g, 'i')
        .replace(/[ğĞ]/g, 'g')
        .replace(/[üÜ]/g, 'u')
        .replace(/[şŞ]/g, 's')
        .replace(/[öÖ]/g, 'o')
        .replace(/[çÇ]/g, 'c')
        .replace(/['"’‘`´.,:;!?\-_()\[\]{}\\/|#*~]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    };

    setUserBooks(prev => {
      const seen = new Map<string, UserBook>();

      for (const book of prev) {
        const titleKey = normalizeKey(book.title);
        if (!titleKey) continue;
        const authorKey = normalizeKey(book.author);
        const vol = book.isMultiVolume ? `_cilt${book.volumeNumber || 1}` : '';
        const key = `${titleKey}___${authorKey}${vol}`;

        if (!seen.has(key)) {
          seen.set(key, book);
        } else {
          removedCount++;
          const existing = seen.get(key)!;

          const bookCoverScore = (book.coverUrl && !book.coverUrl.includes('placeholder')) 
            ? (book.coverUrl.startsWith('data:') ? 70 : 50) 
            : 0;
          const existCoverScore = (existing.coverUrl && !existing.coverUrl.includes('placeholder')) 
            ? (existing.coverUrl.startsWith('data:') ? 70 : 50) 
            : 0;

          const bookScore = (book.currentPage || 0) * 10 + (book.fileStorageUrl ? 100 : 0) + (book.userNotes ? 25 : 0) + bookCoverScore;
          const existScore = (existing.currentPage || 0) * 10 + (existing.fileStorageUrl ? 100 : 0) + (existing.userNotes ? 25 : 0) + existCoverScore;

          const winner = bookScore > existScore ? { ...book } : { ...existing };
          const loser = bookScore > existScore ? existing : book;
          winner.localMediaIds = mergeMediaIds(winner, loser);

          // Merge valuable data from loser into winner
          winner.currentPage = Math.max(winner.currentPage || 0, loser.currentPage || 0);
          winner.totalPages = Math.max(winner.totalPages || 0, loser.totalPages || 0);
          if (!winner.coverUrl || winner.coverUrl.includes('placeholder') || winner.coverUrl.trim() === '') {
            winner.coverUrl = loser.coverUrl;
          } else if (loser.coverUrl && loser.coverUrl.startsWith('data:') && !winner.coverUrl.startsWith('data:')) {
            winner.coverUrl = loser.coverUrl;
          }
          if (!winner.fileStorageUrl && loser.fileStorageUrl) {
            winner.fileStorageUrl = loser.fileStorageUrl;
            winner.fileName = loser.fileName;
            winner.fileType = loser.fileType;
          }
          if (loser.userNotes && !winner.userNotes?.includes(loser.userNotes)) {
            winner.userNotes = winner.userNotes ? `${winner.userNotes}\n${loser.userNotes}` : loser.userNotes;
          }
          const winnerTime = new Date(winner.updatedAt || 0).getTime();
          const loserTime = new Date(loser.updatedAt || 0).getTime();
          if (loserTime > winnerTime && loser.status) {
            winner.status = loser.status;
            winner.updatedAt = loser.updatedAt;
          }
          if (winner.currentPage >= winner.totalPages && winner.totalPages > 0) {
            winner.status = 'completed';
          }
          if (loser.userRating && !winner.userRating) {
            winner.userRating = loser.userRating;
          }
          winner.tags = Array.from(new Set([...(winner.tags || []), ...(loser.tags || [])]));

          seen.set(key, winner);
        }
      }

      const deduplicated = Array.from(seen.values());
      return deduplicated;
    });

    return removedCount;
  };

  const deleteBookFromLibrary = async (bookId: string) => {
    const book = userBooksRef.current.find(item => item.id === bookId);
    if (!book) return;
    const deletedIds = readDeletedBookIds();
    deletedIds.add(bookId);
    try { localStorage.setItem(deletedBookStorageKey, JSON.stringify([...deletedIds])); } catch {}
    const removedAt = new Date().toISOString();
    setRemovedBooks(prev => [{ ...book, removedAt }, ...prev.filter(item => item.id !== bookId)]);
    setUserBooks(prev => prev.filter(item => item.id !== bookId));
    setActiveBookForReaderState(current => current?.id === bookId ? null : current);
    // Keep IndexedDB files, covers and last reading position for recovery.
    if (auth.currentUser) {
      await safeFirestoreDelete(doc(db, 'userBooks', bookId));
      await safeFirestoreSet(doc(db, 'removedBooks', bookId), { ...book, removedAt });
    }
  };

  const restoreBookToLibrary = (bookId: string) => {
    const book = removedBooks.find(item => item.id === bookId);
    if (!book) return;

    // Restore into an existing matching record instead of creating a second copy.
    const existing = userBooksRef.current.find(item => bookMergeKey(item) === bookMergeKey(book));
    const { removedAt: _removedAt, ...removedRecord } = book;
    const restoredBook: UserBook = existing ? {
      ...removedRecord,
      ...existing,
      id: existing.id,
      status: existing.status,
      currentPage: Math.max(existing.currentPage || 0, book.currentPage || 0),
      totalPages: Math.max(existing.totalPages || 0, book.totalPages || 0),
      coverUrl: coverPriority(book.coverUrl) > coverPriority(existing.coverUrl) ? book.coverUrl : existing.coverUrl,
      fileStorageUrl: existing.fileStorageUrl || book.fileStorageUrl,
      fileName: existing.fileName || book.fileName,
      fileType: existing.fileType || book.fileType,
      localMediaIds: mergeMediaIds(existing, book),
      userNotes: [existing.userNotes, book.userNotes].filter(Boolean).filter((value, index, all) => all.indexOf(value) === index).join('\\n') || undefined,
      tags: Array.from(new Set([...(existing.tags || []), ...(book.tags || [])])),
      updatedAt: new Date().toISOString()
    } : removedRecord;

    const deletedIds = readDeletedBookIds();
    deletedIds.delete(bookId);
    if (existing) deletedIds.delete(existing.id);
    try { localStorage.setItem(deletedBookStorageKey, JSON.stringify([...deletedIds])); } catch {}

    setUserBooks(prev => {
      const matchIndex = prev.findIndex(item => item.id === restoredBook.id || bookMergeKey(item) === bookMergeKey(restoredBook));
      if (matchIndex < 0) return [restoredBook, ...prev];
      const next = [...prev];
      next[matchIndex] = restoredBook;
      return next;
    });
    setRemovedBooks(prev => prev.filter(item => item.id !== bookId));

    if (auth.currentUser) {
      void safeFirestoreSet(doc(db, 'userBooks', restoredBook.id), restoredBook);
      void safeFirestoreDelete(doc(db, 'removedBooks', bookId));
      if (existing && existing.id !== bookId) {
        void safeFirestoreDelete(doc(db, 'userBooks', bookId));
      }
    }
  };

  const permanentlyDeleteRemovedBook = async (bookId: string) => {
    const book = removedBooks.find(item => item.id === bookId);
    if (!book) return;
    setRemovedBooks(prev => prev.filter(item => item.id !== bookId));
    try {
      localStorage.removeItem(`dk_last_page_${bookId}`);
      await deleteBookDataFromIDB(bookId);
      for (const mediaId of book.localMediaIds || []) await deleteBookDataFromIDB(mediaId);
    } catch (error) {
      console.warn('Permanent removed-book cleanup warning:', error);
    }
    if (auth.currentUser) await safeFirestoreDelete(doc(db, 'removedBooks', bookId));
  };

  const logReadingSession = async (bookId: string, pagesRead: number) => {
    const targetBook = userBooks.find(b => b.id === bookId);
    if (!targetBook) return;

    const todayStr = new Date().toISOString().split('T')[0];
    const newSession: ReadingSession = {
      id: `rs-${Date.now()}`,
      userId: auth.currentUser?.uid,
      bookId,
      bookTitle: targetBook.title,
      date: todayStr,
      pagesRead,
      isMultiVolume: !!targetBook.isMultiVolume,
      createdAt: new Date().toISOString()
    };

    setReadingSessions(prev => [newSession, ...prev]);

    if (auth.currentUser) {
      await safeFirestoreSet(doc(db, 'readingSessions', newSession.id), newSession);
    }
  };

  const addReview = async (reviewData: Omit<BookReview, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newReview: BookReview = {
      ...reviewData,
      id: `rev-${Date.now()}`,
      userId: auth.currentUser?.uid,
      createdAt: now,
      updatedAt: now
    };
    setReviews(prev => [newReview, ...prev]);

    if (auth.currentUser) {
      await safeFirestoreSet(doc(db, 'reviews', newReview.id), newReview);
    }
  };

  const deleteReview = async (id: string) => {
    setReviews(prev => prev.filter(r => r.id !== id));
    if (auth.currentUser) {
      await safeFirestoreDelete(doc(db, 'reviews', id));
    }
  };

  const addQuotation = async (
    quoteText: string, 
    pageNum?: number, 
    note?: string, 
    bookId?: string, 
    bookTitle?: string, 
    authorName?: string
  ) => {
    const defaultBook = activeBookForReader || userBooks.find(b => b.status === 'reading') || userBooks[0];
    const newQuote: Quotation = {
      id: `q-${Date.now()}`,
      userId: auth.currentUser?.uid,
      bookId: bookId || defaultBook?.id || 'general',
      bookTitle: bookTitle || defaultBook?.title || 'Genel Okuma',
      author: authorName || defaultBook?.author || 'Bilinmiyor',
      pageNumber: pageNum,
      quoteText,
      userNote: note,
      createdAt: new Date().toISOString()
    };
    setQuotations(prev => [newQuote, ...prev]);

    if (auth.currentUser) {
      await safeFirestoreSet(doc(db, 'quotations', newQuote.id), newQuote);
    }
  };

  const deleteQuotation = async (id: string) => {
    setQuotations(prev => prev.filter(q => q.id !== id));
    if (auth.currentUser) {
      await safeFirestoreDelete(doc(db, 'quotations', id));
    }
  };

  const addVocabularyItem = async (word: string, meaning: string, example?: string, sourceBook?: string) => {
    const newWord: VocabularyItem = {
      id: `v-${Date.now()}`,
      userId: auth.currentUser?.uid,
      word,
      meaning,
      exampleSentence: example,
      sourceBookTitle: sourceBook,
      isLearned: false,
      createdAt: new Date().toISOString()
    };
    setVocabulary(prev => [newWord, ...prev]);

    if (auth.currentUser) {
      await safeFirestoreSet(doc(db, 'vocabulary', newWord.id), newWord);
    }
  };

  const toggleVocabularyLearned = async (id: string) => {
    let updatedWord: VocabularyItem | null = null;
    setVocabulary(prev => prev.map(v => {
      if (v.id === id) {
        updatedWord = { ...v, isLearned: !v.isLearned };
        return updatedWord;
      }
      return v;
    }));
    if (auth.currentUser && updatedWord) {
      await safeFirestoreSet(doc(db, 'vocabulary', id), updatedWord);
    }
  };

  const deleteVocabularyItem = async (id: string) => {
    setVocabulary(prev => prev.filter(v => v.id !== id));
    if (auth.currentUser) {
      await safeFirestoreDelete(doc(db, 'vocabulary', id));
    }
  };

  const portableRestoreRunning = useRef(false);

  const exportPortableBackup = async () => {
    if (!isHydrated) throw new Error('Kitaplık hazırlanıyor. Biraz sonra tekrar deneyin.');
    const normalized = normalizeCatalogForExport({ books: userBooks.slice(), sessions: readingSessions, reviews, quotes: quotations, words: vocabulary });
    const books = normalized.books;
    const media = await readPortableMedia(portableSourceIds(books));
    const missingFiles = books.filter(book => (book.fileType === 'pdf' || book.fileType === 'epub') &&
      !/^https:\/\//i.test(book.fileStorageUrl || '') && !hasLocalMedia(book, media).file).length;
    let missingCovers = 0;
    let mediaCounts = { files: 0, covers: 0 };
    let missingPersonalCovers = books.filter(book => book.coverSource === 'user' &&
      !/^https:\/\//i.test(book.coverUrl || '') && !hasLocalMedia(book, media).cover).length;
    const blob = await makePortableBackup(normalized, media, book => {
      missingCovers++;
      if (book.coverSource === 'user' && hasLocalMedia(book, media).cover) missingPersonalCovers++;
    }, counts => { mediaCounts = counts; });
    return { blob, missingFiles, missingCovers, missingPersonalCovers, mediaCounts };
  };

  const exportPortableBackupParts = async function* (onProgress?: (completed: number, total: number) => void) {
    if (!isHydrated) throw new Error('Kitaplık hazırlanıyor. Biraz sonra tekrar deneyin.');
    const catalog = {
      // Kaldırılanlar da PDF ve kapaklarıyla yedeğe girer; removedAt alanı ayırır.
      books: [...userBooks, ...removedBooks],
      sessions: readingSessions.slice(),
      reviews: reviews.slice(),
      quotes: quotations.slice(),
      words: vocabulary.slice(),
      extras: {
        userProfile,
        quranProgress,
        deletedBookIds: [...readDeletedBookIds()]
      }
    };
    yield* makePortableBackupParts(
      catalog,
      readPortableMedia,
      undefined,
      {
        ids: await listPhonePdfBookIds(),
        read: getPhonePdfFile,
      },
      (url, signal) => ownerApiFetch('/api/backup-cover?url=' + encodeURIComponent(url), { signal }),
      onProgress
    );
  };

  const restorePortableBackup = async (backup: PreparedBackup) => {
    if (!isHydrated || portableRestoreRunning.current || cloudSyncStatus === 'syncing') {
      throw new Error('Kitaplık şu anda başka bir işlem yapıyor. Biraz sonra tekrar deneyin.');
    }
    portableRestoreRunning.current = true;
    try {
      // Reserve both current and legacy media IDs. A foreign archive cannot
      // claim somebody else's file merely by using the same book ID.
      const mediaIds = new Set(portableSourceIds([...userBooks, ...removedBooks]));
      const media = await readPortableMedia([...mediaIds]);
      const nextBooks = userBooks.map(book => ({ ...book }));
      const byBook = new Map<string, UserBook>();
      for (const book of nextBooks) if (!byBook.has(bookMergeKey(book))) byBook.set(bookMergeKey(book), book);
      const destinationBySource = new Map<string, string>();
      const toStore: PortableMediaRecord[] = [];
      const stats = { booksAdded: 0, filesAdded: 0, coversAdded: 0, mediaKept: 0 };
      for (const backupBook of filteredLibraryBooks(backup.catalog.books.filter(book => !book.removedAt))) {
        const key = bookMergeKey(backupBook);
        let target = byBook.get(key);
        if (!target) {
          let id = backupBook.id;
          if (mediaIds.has(id)) id = 'import-' + crypto.randomUUID();
          mediaIds.add(id);
          target = { ...backupBook, id };
          byBook.set(key, target);
          nextBooks.push(target);
          stats.booksAdded++;
        } else {
          if (backupBook.currentPage > target.currentPage) {
            target.currentPage = backupBook.currentPage;
            target.totalPages = Math.max(target.totalPages, backupBook.totalPages);
            if (target.status === 'want_to_read') target.status = backupBook.status;
          }
          if (backupBook.status === 'completed' && target.status !== 'completed') {
            target.status = 'completed';
          }
          if (!target.userNotes && backupBook.userNotes) target.userNotes = backupBook.userNotes;
          if (!target.userRating && backupBook.userRating) target.userRating = backupBook.userRating;
          if (!target.fileStorageUrl && backupBook.fileStorageUrl) {
            target.fileStorageUrl = backupBook.fileStorageUrl;
            target.fileName = backupBook.fileName;
            target.fileType = backupBook.fileType;
          }
          if (
            (isBookMissingCover(target) || isTemporaryBookCover(target.coverUrl)) &&
            backupBook.coverUrl &&
            !isBookMissingCover(backupBook) &&
            !isTemporaryBookCover(backupBook.coverUrl) &&
            !backup.media.get(backupBook.id)?.cover
          ) {
            target.coverUrl = backupBook.coverUrl;
            target.coverSource = backupBook.coverSource;
            target.coverMatchScore = backupBook.coverMatchScore;
          }
        }
        destinationBySource.set(backupBook.id, target.id);
        const before = hasLocalMedia(target, media);
        const item = backup.media.get(backupBook.id);
        const added: PortableMediaRecord = { bookId: target.id };
        if (item?.file) {
          if (before.file) stats.mediaKept++;
          else { added.file = item.file; stats.filesAdded++; }
        }
        if (item?.cover) {
          const localIds = portableSourceIds([target]);
          const candidates = [...new Set([
            target.coverUrl?.startsWith('data:image/') && !isTemporaryBookCover(target.coverUrl) ? target.coverUrl : undefined,
            ...localIds.flatMap(id => {
              const local = media.get(id);
              return [
                local?.cover && !isTemporaryBookCover(local.cover) ? local.cover : undefined,
                local?.coverBlob
              ];
            })
          ].filter((value): value is string | Blob => !!value &&
            (typeof value !== 'string' || value.startsWith('data:image/'))))];
          const usable = (await Promise.all(candidates.map(canDecodeLocalCover))).some(Boolean);
          const current = media.get(target.id);
          if (usable) stats.mediaKept++;
          else if (await canDecodeLocalCover(item.cover)) {
            added.cover = item.cover;
            added.replaceBrokenCover = current?.cover?.startsWith('data:image/') ? current.cover : undefined;
            target.coverUrl = item.cover;
            target.coverSource = backupBook.coverSource === 'user' ? 'user' : 'embedded';
            stats.coversAdded++;
          }
        }
        if (added.file || added.cover) {
          media.set(target.id, { ...media.get(target.id), ...added });
          toStore.push(added);
        }
      }
      const nextRemoved = [...removedBooks];
      const knownIds = new Set([...nextBooks, ...nextRemoved].map(book => book.id));
      const activeKeys = new Set(nextBooks.map(bookMergeKey));
      const deletedIds = readDeletedBookIds();
      for (const book of backup.catalog.books) {
        if (!book.removedAt || knownIds.has(book.id) || activeKeys.has(bookMergeKey(book))) continue;
        knownIds.add(book.id);
        nextRemoved.push(book);
        deletedIds.add(book.id);
        const item = backup.media.get(book.id);
        if (item) toStore.push(item);
      }

      const mergeRows = <T extends { id: string; bookId?: string }>(current: T[], incoming: T[]) => {
        const known = new Set(current.map(row => row.id));
        return [...current, ...incoming.filter(row => !known.has(row.id)).map(row => ({
          ...row, ...(row.bookId && destinationBySource.has(row.bookId) ? { bookId: destinationBySource.get(row.bookId) } : {})
        }))] as T[];
      };
      const nextSessions = mergeRows(readingSessions, backup.catalog.sessions);
      const nextReviews = mergeRows(reviews, backup.catalog.reviews);
      const nextQuotes = mergeRows(quotations, backup.catalog.quotes);
      const nextWords = mergeRows(vocabulary, backup.catalog.words);

      const extraQuran = backup.extras?.quranProgress;
      const mergedQuran: QuranProgress | undefined = extraQuran ? {
        ...quranProgress,
        ...extraQuran,
        completedJuzs: Array.from(new Set([...(quranProgress.completedJuzs || []), ...(extraQuran.completedJuzs || [])])).sort((a, b) => a - b),
        readingCalendar: { ...(quranProgress.readingCalendar || {}), ...(extraQuran.readingCalendar || {}) },
        ayahNotes: { ...(quranProgress.ayahNotes || {}), ...(extraQuran.ayahNotes || {}) },
        completedHatimCount: Math.max(quranProgress.completedHatimCount || 0, extraQuran.completedHatimCount || 0)
      } : undefined;
      const extraProfile = backup.extras?.userProfile;
      const mergedProfile: UserProfile | undefined = extraProfile ? {
        ...userProfile,
        ...extraProfile,
        badges: Array.from(new Set([...(userProfile.badges || []), ...(extraProfile.badges || [])]))
      } : undefined;

      const extraSnapshots: Record<string, unknown> = {};
      if (mergedQuran) extraSnapshots.dk_quran_progress = mergedQuran;
      if (mergedProfile) extraSnapshots.dk_user_profile = mergedProfile;

      await commitPortableRestore({}, {
        dk_user_books: nextBooks.map(book => ({ ...book, fileStorageUrl: portableFileUrl(book.fileStorageUrl) })),
        dk_removed_books: nextRemoved, dk_reading_sessions: nextSessions, dk_reviews: nextReviews, dk_quotations: nextQuotes, dk_vocabulary: nextWords,
        ...extraSnapshots
      }, toStore);
      const hydrated = await Promise.all(nextBooks.map(restoreLocalBookMedia));
      const next = hydrated.map(book => ({ ...book, coverUrl: book.coverUrl || DEFAULT_BOOK_COVERS[book.category] || DEFAULT_BOOK_COVERS['Edebiyat'] }));
      setUserBooks(next);
      userBooksRef.current = next;
      setRemovedBooks(nextRemoved);
      try { localStorage.setItem(deletedBookStorageKey, JSON.stringify([...deletedIds])); } catch {}
      setReadingSessions(nextSessions);
      setReviews(nextReviews);
      setQuotations(nextQuotes);
      setVocabulary(nextWords);
      if (mergedQuran) {
        setQuranProgress(mergedQuran);
        safeLocalStorageSet('dk_quran_progress', mergedQuran);
      }
      if (mergedProfile) {
        setUserProfile(mergedProfile);
        safeLocalStorageSet('dk_user_profile', mergedProfile);
      }
      safeLocalStorageSet('dk_user_books', next);
      safeLocalStorageSet('dk_reading_sessions', nextSessions);
      safeLocalStorageSet('dk_reviews', nextReviews);
      safeLocalStorageSet('dk_quotations', nextQuotes);
      safeLocalStorageSet('dk_vocabulary', nextWords);
      try { localStorage.setItem('dk_last_backup_restore_at', new Date().toISOString()); } catch {}
      return stats;
    } finally {
      portableRestoreRunning.current = false;
    }
  };

  // Export User Data
  const exportUserDataJSON = () => {
    const backupData = {
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      userProfile,
      userBooks: userBooks.map(book => ({ ...book, fileStorageUrl: portableFileUrl(book.fileStorageUrl) })),
      readingSessions,
      reviews,
      quotations,
      vocabulary,
      quranProgress
    };
    return JSON.stringify(backupData, null, 2);
  };

  // Restore User Data with Validation
  const importUserDataJSON = async (jsonString: string, onProgress?: (progress: number) => void) => {
    onProgress?.(10);
    const validation = validateBackupJSON(jsonString);

    if (!validation.isValid) {
      return {
        success: false,
        validation,
        message: `Yedek Dosyası Doğrulama Hatası: ${validation.errors.join(' ')}`
      };
    }

    try {
      const data = JSON.parse(jsonString);
      onProgress?.(30);

      let bookCount = 0;
      const incomingRaw = Array.isArray(data) ? data : (Array.isArray(data.userBooks) ? data.userBooks : null);

      let importedBooksForSync: UserBook[] = userBooks;
      if (incomingRaw && incomingRaw.length > 0) {
        let idCounter = Date.now();
        const normalizedBooks = incomingRaw.map((b: any, index: number) => {
          const rawCat = b.category || '';
          let matchedCat = MAIN_CATEGORIES.find(c => c.toLowerCase() === rawCat.toLowerCase());
          if (!matchedCat) {
            matchedCat = inferCategoryForBook(b.title, b.subCategory, b.author);
          }
          const rawStatus = (b.status || '').toLowerCase();
          let validStatus: BookStatus = 'want_to_read';
          if (['reading', 'okunuyor'].includes(rawStatus)) validStatus = 'reading';
          else if (['completed', 'okundu', 'bitti'].includes(rawStatus)) validStatus = 'completed';
          else if (['paused', 'durduruldu'].includes(rawStatus)) validStatus = 'paused';
          else if (['want_to_read', 'okunacak'].includes(rawStatus)) validStatus = 'want_to_read';
          else if (Number(b.currentPage) > 0 && Number(b.currentPage) >= Number(b.totalPages || b.pageCount)) validStatus = 'completed';
          else if (Number(b.currentPage) > 0) validStatus = 'reading';

          const totalPages = Number(b.totalPages || b.pageCount) || 200;
          const currentPage = Number(b.currentPage) || 0;
          const finalTags = Array.isArray(b.tags) && b.tags.length > 0 ? b.tags : [matchedCat, b.subCategory].filter(Boolean);
          const cover = b.coverUrl || DEFAULT_BOOK_COVERS[matchedCat] || DEFAULT_BOOK_COVERS["Edebiyat"];

          return {
            id: b.id || `imp-bk-${idCounter++}-${index}`,
            title: (b.title || '').trim(),
            author: (b.author || 'Bilinmiyor').trim(),
            category: matchedCat,
            subCategory: b.subCategory || matchedCat || 'Genel',
            tags: Array.from(new Set(finalTags)),
            publisher: b.publisher || '',
            publishYear: b.publishYear || (b.publishedDate ? String(b.publishedDate).slice(0, 4) : ''),
            isbn: b.isbn || '',
            totalPages,
            currentPage,
            coverUrl: cover,
            coverSource: cover.startsWith('data:') ? 'embedded' : (cover ? 'open_library' : 'missing'),
            description: b.description || '',
            status: validStatus,
            isMultiVolume: b.isMultiVolume || (b.title || '').includes('Cilt') || (b.title || '').includes('Takım'),
            seriesTitle: b.seriesTitle || '',
            volumeNumber: Number(b.volumeNumber) || 1,
            totalVolumes: Number(b.totalVolumes) || 1,
            userRating: Number(b.userRating || b.rating) || 0,
            userNotes: b.userNotes || b.notes || '',
            fileStorageUrl: portableFileUrl(b.fileStorageUrl || b.pdfUrl),
            fileName: b.fileName || b.pdfName || '',
            fileType: b.fileType === 'epub' ? 'epub' : (b.fileStorageUrl || b.pdfUrl || b.fileName || b.pdfName) ? 'pdf' : undefined,
            localMediaIds: Array.isArray(b.localMediaIds) ? b.localMediaIds.filter((id: unknown) => typeof id === 'string') : [],
            createdAt: b.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString()
          } as UserBook;
        });

        bookCount = normalizedBooks.length;

        // Merge with existing books preserving user progress without mutating state in place
        const permanentMap = new Map<string, UserBook>();
        userBooks.forEach(eb => {
          const k = bookMergeKey(eb);
          permanentMap.set(k, { ...eb });
        });
        normalizedBooks.forEach((nb: UserBook) => {
          const k = bookMergeKey(nb);
          if (!permanentMap.has(k)) {
            permanentMap.set(k, nb);
          } else {
            const target = { ...permanentMap.get(k)! };
            target.localMediaIds = mergeMediaIds(target, nb);
            if (nb.currentPage > target.currentPage) target.currentPage = nb.currentPage;
            if (nb.totalPages > target.totalPages) target.totalPages = nb.totalPages;
            if (nb.status && nb.status !== 'want_to_read') target.status = nb.status;
            if (nb.userRating && !target.userRating) target.userRating = nb.userRating;
            if (nb.userNotes) {
              if (!target.userNotes) target.userNotes = nb.userNotes;
              else if (!target.userNotes.includes(nb.userNotes)) target.userNotes += `\n${nb.userNotes}`;
            }
            if (nb.fileStorageUrl && !target.fileStorageUrl) {
              target.fileStorageUrl = nb.fileStorageUrl;
              target.fileName = nb.fileName;
              target.fileType = nb.fileType;
            }
            if (nb.coverUrl && !isBookMissingCover(nb) && !isTemporaryBookCover(nb.coverUrl)) {
              if (isBookMissingCover(target) || isTemporaryBookCover(target.coverUrl) || nb.coverUrl.startsWith('data:')) {
                target.coverUrl = nb.coverUrl;
                target.coverSource = nb.coverSource;
                target.coverMatchScore = nb.coverMatchScore;
              }
            }
            target.tags = Array.from(new Set([...(target.tags || []), ...(nb.tags || [])]));
            permanentMap.set(k, target);
          }
        });

        const mergedBooks = await Promise.all(mergeAndDeduplicateBooksList(Array.from(permanentMap.values())).map(restoreLocalBookMedia));
        importedBooksForSync = mergedBooks;
        setUserBooks(mergedBooks);
        safeLocalStorageSet('dk_user_books', mergedBooks);
      }

      onProgress?.(60);

      const importedProfile = (data.userProfile && typeof data.userProfile === 'object') ? { ...userProfile, ...data.userProfile } : userProfile;
      if (data.userProfile && typeof data.userProfile === 'object') {
        setUserProfile(importedProfile);
        safeLocalStorageSet('dk_user_profile', importedProfile);
      }
      const importedSessions = Array.isArray(data.readingSessions) ? mergeRecordsById(readingSessions, data.readingSessions) : readingSessions;
      if (Array.isArray(data.readingSessions)) {
        setReadingSessions(importedSessions);
        safeLocalStorageSet('dk_reading_sessions', importedSessions);
      }
      const importedReviews = Array.isArray(data.reviews) ? mergeRecordsById(reviews, data.reviews) : reviews;
      if (Array.isArray(data.reviews)) {
        setReviews(importedReviews);
        safeLocalStorageSet('dk_reviews', importedReviews);
      }
      const importedQuotations = Array.isArray(data.quotations) ? mergeRecordsById(quotations, data.quotations) : quotations;
      if (Array.isArray(data.quotations)) {
        setQuotations(importedQuotations);
        safeLocalStorageSet('dk_quotations', importedQuotations);
      }
      const importedVocabulary = Array.isArray(data.vocabulary) ? mergeRecordsById(vocabulary, data.vocabulary) : vocabulary;
      if (Array.isArray(data.vocabulary)) {
        setVocabulary(importedVocabulary);
        safeLocalStorageSet('dk_vocabulary', importedVocabulary);
      }
      const importedQuran = (data.quranProgress && typeof data.quranProgress === 'object')
        ? {
            ...quranProgress,
            ...data.quranProgress,
            completedJuzs: Array.from(new Set([...(quranProgress.completedJuzs || []), ...(data.quranProgress.completedJuzs || [])])).sort((a, b) => a - b),
            readingCalendar: { ...(quranProgress.readingCalendar || {}), ...(data.quranProgress.readingCalendar || {}) },
            ayahNotes: { ...(quranProgress.ayahNotes || {}), ...(data.quranProgress.ayahNotes || {}) },
            completedHatimCount: Math.max(quranProgress.completedHatimCount || 0, data.quranProgress.completedHatimCount || 0)
          }
        : quranProgress;
      if (data.quranProgress && typeof data.quranProgress === 'object') {
        setQuranProgress(importedQuran);
        safeLocalStorageSet('dk_quran_progress', importedQuran);
      }

      try {
        localStorage.setItem('dk_last_backup_restore_at', new Date().toISOString());
      } catch {}

      onProgress?.(90);

      // Immediately push single-document cloud snapshot with freshly imported state if signed in with Google
      if (auth.currentUser && !auth.currentUser.isAnonymous) {
        syncAllDataToCloud(undefined, true, {
          userBooks: importedBooksForSync,
          readingSessions: importedSessions,
          reviews: importedReviews,
          quotations: importedQuotations,
          vocabulary: importedVocabulary,
          quranProgress: importedQuran,
          userProfile: importedProfile
        }).catch(e => console.warn("Background sync warning:", e));
      }

      onProgress?.(100);

      return { 
        success: true, 
        validation,
        message: `✅ Yedek doğrulaması başarılı! ${bookCount} eser, kapaklar, Kur'an ilerlemesi ve tüm arşiv kalıcı hafızaya aktarıldı.` 
      };
    } catch (err) {
      return { 
        success: false, 
        message: `Ayrıştırma hatası: ${err instanceof Error ? err.message : 'Bilinmeyen dosya biçimi'}`
      };
    }
  };

  const isSyncingRef = React.useRef(false);
  const syncStartedAtRef = React.useRef<number>(0);

  const getUtf8ByteSize = (text: string): number => {
    try {
      return new TextEncoder().encode(text).length;
    } catch {
      return text.length * 2;
    }
  };

  // Extract compact snapshot containing only user progress/custom books + sessions/quotes/reviews/vocab/quran so the entire cloud backup fits in ONE Firestore write!
  const buildCompactCloudSnapshot = (
    uid: string,
    override?: {
      userBooks?: UserBook[];
      readingSessions?: ReadingSession[];
      reviews?: BookReview[];
      quotations?: Quotation[];
      vocabulary?: VocabularyItem[];
      quranProgress?: QuranProgress;
      userProfile?: UserProfile;
    },
    preserveMetadata = false
  ) => {
    const srcBooks = override?.userBooks ?? userBooks;
    const srcSessions = override?.readingSessions ?? readingSessions;
    const srcReviews = override?.reviews ?? reviews;
    const srcQuotes = override?.quotations ?? quotations;
    const srcVocab = override?.vocabulary ?? vocabulary;
    const srcQuran = override?.quranProgress ?? quranProgress;
    const srcProfile = override?.userProfile ?? userProfile;

    const permanentDefaults = new Map<string, UserBook>();
    PERMANENT_BOOKS.forEach(pb => {
      permanentDefaults.set(bookMergeKey(pb), pb);
    });

    const modifiedOrCustomBooks = mergeAndDeduplicateBooksList(srcBooks)
      .filter(b => {
        const key = bookMergeKey(b);
        const def = permanentDefaults.get(key);
        if (!def) return true; // user-added or imported custom book
        return (
          (b.currentPage || 0) > 0 ||
          b.status !== def.status ||
          (b.userRating || 0) > 0 ||
          !!b.userNotes ||
          (b.coverUrl && !b.coverUrl.startsWith('data:') && b.coverUrl !== def.coverUrl) ||
          (Array.isArray(b.tags) && b.tags.length > (def.tags?.length || 0))
        );
      })
      .map(b => {
        const copy: any = { ...b, userId: uid };
        delete copy.fileData;
        delete copy.fileStorageUrl;
        delete copy.localMediaIds;
        // Strip raw base64 covers to guarantee snapshot stays well under Firestore 1MB limit
        if (typeof copy.coverUrl === 'string' && copy.coverUrl.startsWith('data:')) {
          copy.coverUrl = '';
        }
        if (!preserveMetadata && typeof copy.description === 'string' && copy.description.length > 260) {
          copy.description = copy.description.slice(0, 260);
        }
        return copy;
      });

    return {
      uid,
      email: auth.currentUser?.email || srcProfile.email || 'okur@dijitalkutuphanem.com',
      displayName: auth.currentUser?.displayName || srcProfile.displayName || 'Okur',
      photoURL: auth.currentUser?.photoURL || srcProfile.photoURL || '',
      snapshotVersion: '2.0',
      updatedAt: new Date().toISOString(),
      userProfile: cleanForFirestore(srcProfile),
      quranProgress: cleanForFirestore(srcQuran),
      readingSessions: cleanForFirestore(preserveMetadata ? srcSessions : srcSessions.slice(0, 400)),
      reviews: cleanForFirestore(srcReviews),
      quotations: cleanForFirestore(srcQuotes),
      vocabulary: cleanForFirestore(srcVocab),
      customBooks: cleanForFirestore(modifiedOrCustomBooks),
      deletedBookIds: cleanForFirestore([...readDeletedBookIds()])
    };
  };

  const syncAllDataToCloud = async (
    onProgress?: (progress: number) => void,
    forceSync: boolean = false,
    overrideData?: {
      userBooks?: UserBook[];
      readingSessions?: ReadingSession[];
      reviews?: BookReview[];
      quotations?: Quotation[];
      vocabulary?: VocabularyItem[];
      quranProgress?: QuranProgress;
      userProfile?: UserProfile;
    },
    options?: { rejectOversize: true }
  ): Promise<{ success: boolean; message: string }> => {
    const nowCheck = Date.now();
    // Stale lock guard: if a previous sync got stuck for >22s, allow recovery cleanly
    if (isSyncingRef.current && (nowCheck - syncStartedAtRef.current) < 22000) {
      return {
        success: true,
        message: `Senkronizasyon şu an devam ediyor (%${cloudSyncProgress}).`
      };
    }
    isSyncingRef.current = true;
    syncStartedAtRef.current = nowCheck;

    const updateProgress = (pct: number, stage: string) => {
      const clamped = Math.max(0, Math.min(100, Math.round(pct)));
      setCloudSyncProgress(clamped);
      setCloudSyncStage(stage);
      onProgress?.(clamped);
    };

    let activeUser = auth.currentUser;
    if (!activeUser || activeUser.isAnonymous) {
      try {
        activeUser = await loginWithGoogle();
      } catch {
        // continue
      }
    }

    if (!activeUser || !auth.currentUser || auth.currentUser.isAnonymous) {
      isSyncingRef.current = false;
      syncStartedAtRef.current = 0;
      setCloudSyncStatus('offline');
      updateProgress(0, '');
      return {
        success: false,
        message: '⚠️ Kalıcı bulut eşitlemesi için Google hesabınızla giriş yapın. Yerel verileriniz cihazda kaydedildi.'
      };
    }

    const uid = auth.currentUser.uid;
    const lastSyncStr = localStorage.getItem('dk_last_sync_time');
    const nowMs = Date.now();
    if (!forceSync && lastSyncStr && (nowMs - parseInt(lastSyncStr, 10) < 1000 * 60 * 5)) {
      isSyncingRef.current = false;
      syncStartedAtRef.current = 0;
      setCloudSyncStatus('synced');
      updateProgress(100, 'Bulut yedeği güncel');
      return { success: true, message: '✅ Bulut yedeğiniz zaten güncel.' };
    }

    setCloudSyncStatus('syncing');
    updateProgress(10, 'Bulut bağlantısı doğrulanıyor...');

    let progressTicker: ReturnType<typeof setInterval> | null = null;

    try {
      const manualSnapshot = options?.rejectOversize ? buildCompactCloudSnapshot(uid, overrideData, true) : null;
      const manualSize = manualSnapshot ? measureManualCloudBackup(manualSnapshot) : null;
      if (manualSize && !manualSize.fits) {
        setCloudSyncStatus('error');
        updateProgress(0, 'Bulut yedeği boyut sınırını aştı');
        return { success: false, message: MANUAL_CLOUD_BACKUP_LIMIT_MESSAGE };
      }

      // Ensure Firestore network wasn't disabled by an earlier quota error
      await ensureFirestoreNetwork();
      updateProgress(28, 'Kütüphane ve arşiv paketleniyor...');

      const snapshot = manualSnapshot ?? buildCompactCloudSnapshot(uid, overrideData);
      let byteSize = manualSize?.byteSize ?? getUtf8ByteSize(JSON.stringify(snapshot));

      // Progressive compaction to strictly respect Firestore's 1 MiB document ceiling
      if (!manualSnapshot && byteSize > 850000 && Array.isArray(snapshot.customBooks)) {
        snapshot.customBooks = snapshot.customBooks.map((b: any) => ({ ...b, description: '' }));
        byteSize = getUtf8ByteSize(JSON.stringify(snapshot));
      }
      if (!manualSnapshot && byteSize > 850000 && Array.isArray(snapshot.readingSessions)) {
        snapshot.readingSessions = snapshot.readingSessions.slice(0, 200);
        byteSize = getUtf8ByteSize(JSON.stringify(snapshot));
      }
      if (!manualSnapshot && byteSize > 850000 && Array.isArray(snapshot.customBooks)) {
        snapshot.customBooks = snapshot.customBooks.map((b: any) => ({ ...b, coverUrl: '' }));
        byteSize = getUtf8ByteSize(JSON.stringify(snapshot));
      }

      const payloadKB = Math.max(1, Math.round(byteSize / 1024));
      let livePct = 52;
      updateProgress(livePct, `Firestore buluta aktarılıyor (${payloadKB} KB)...`);

      progressTicker = setInterval(() => {
        if (livePct < 92) {
          livePct = Math.min(92, livePct + 5);
          setCloudSyncProgress(livePct);
          onProgress?.(livePct);
        }
      }, 450);

      // Primary: Firestore SDK write with 5s timeout; Fallback: direct Firestore REST API PATCH
      let wroteViaRest = false;
      try {
        await Promise.race([
          setDoc(doc(db, 'users', uid), snapshot, { merge: true }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('SDK_TIMEOUT')), 5000)
          )
        ]);
      } catch (sdkErr: any) {
        const sdkMsg = String(sdkErr?.message || '');
        if (sdkErr?.code === 'resource-exhausted' || sdkMsg.includes('Quota limit exceeded')) {
          throw sdkErr;
        }
        updateProgress(Math.max(livePct, 75), 'Doğrudan bulut API ile aktarılıyor...');
        const idToken = await auth.currentUser.getIdToken(true);
        const restRes = await writeFirestoreUserSnapshotRest(uid, idToken, snapshot);
        if (!restRes.ok) {
          if (restRes.status === 429 || restRes.code === 'RESOURCE_EXHAUSTED' || String(restRes.message).includes('Quota')) {
            const quotaErr: any = new Error('Quota limit exceeded');
            quotaErr.code = 'resource-exhausted';
            throw quotaErr;
          }
          if (restRes.code === 'TIMEOUT') {
            throw new Error('SYNC_TIMEOUT');
          }
          throw new Error(restRes.message || `HTTP ${restRes.status}`);
        }
        wroteViaRest = true;
      }

      if (progressTicker) {
        clearInterval(progressTicker);
        progressTicker = null;
      }

      const completedIso = new Date().toISOString();
      try {
        localStorage.setItem('dk_last_sync_time', String(Date.now()));
        localStorage.setItem('dk_last_sync_iso', completedIso);
      } catch {}
      setLastCloudSyncAt(completedIso);

      updateProgress(100, `Tamamlandı (${payloadKB} KB)`);
      setCloudSyncStatus('synced');
      return {
        success: true,
        message: `✅ Bulut eşitlemesi tamamlandı (${payloadKB} KB${wroteViaRest ? ' · Doğrudan API' : ''}: ${snapshot.customBooks.length} kitap kaydı, ${snapshot.quotations.length} alıntı, ${snapshot.readingSessions.length} oturum).`
      };
    } catch (err: any) {
      if (progressTicker) {
        clearInterval(progressTicker);
        progressTicker = null;
      }
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      const errMsg = String(err?.message || '');
      if (err?.code === 'resource-exhausted' || errMsg.includes('Quota limit exceeded')) {
        setCloudSyncStatus('offline');
        updateProgress(0, 'Günlük bulut kotası doldu');
        return { success: false, message: '⚠️ Günlük Firestore kotası doldu. Verileriniz cihazınızda güvenle korunuyor; yarın tekrar deneyebilirsiniz.' };
      }
      if (errMsg === 'SYNC_TIMEOUT') {
        setCloudSyncStatus('error');
        updateProgress(0, 'Bağlantı zaman aşımı');
        return {
          success: false,
          message: '⚠️ Bulut sunucusu yanıt vermedi (internet bağlantınız yavaş veya çevrimdışı olabilir). Verileriniz cihazınızda güvenle kaydedildi.'
        };
      }
      setCloudSyncStatus('error');
      updateProgress(0, 'Aktarım hatası');
      return {
        success: false,
        message: `⚠️ Bulut eşitlemesi tamamlanamadı (${errMsg || 'bağlantı hatası'}), yerel veriler güvende.`
      };
    } finally {
      if (progressTicker) {
        clearInterval(progressTicker);
      }
      isSyncingRef.current = false;
      syncStartedAtRef.current = 0;
    }
  };

  const restoreFromCloud = async (uidOverride?: string): Promise<{ success: boolean; message: string; restoredBooks?: number }> => {
    const uid = uidOverride || auth.currentUser?.uid;
    if (!uid || (auth.currentUser?.isAnonymous && !uidOverride)) {
      return { success: false, message: '⚠️ Buluttan geri yüklemek için Google hesabınızla giriş yapın.' };
    }

    setCloudSyncStatus('syncing');
    setCloudSyncProgress(20);
    setCloudSyncStage('Bulut bağlantısı açılıyor...');

    try {
      await ensureFirestoreNetwork();
      setCloudSyncProgress(55);
      setCloudSyncStage('Bulut yedeği indiriliyor...');

      const docRef = doc(db, 'users', uid);
      let data: any = null;
      let exists = false;

      try {
        const snap = await Promise.race([
          getDocFromServer(docRef),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('SDK_READ_TIMEOUT')), 5000)
          )
        ]);
        exists = snap.exists();
        if (exists) data = snap.data();
      } catch (serverErr: any) {
        const errText = String(serverErr?.message || '');
        if (serverErr?.code === 'resource-exhausted' || errText.includes('Quota limit exceeded')) {
          throw serverErr;
        }
        // Fallback to direct Firestore REST GET
        if (auth.currentUser) {
          setCloudSyncProgress(70);
          setCloudSyncStage('Doğrudan bulut API ile okunuyor...');
          const idToken = await auth.currentUser.getIdToken();
          const restRead = await readFirestoreUserSnapshotRest(uid, idToken);
          if (!restRead.ok) {
            if (restRead.status === 429 || restRead.code === 'RESOURCE_EXHAUSTED') {
              const quotaErr: any = new Error('Quota limit exceeded');
              quotaErr.code = 'resource-exhausted';
              throw quotaErr;
            }
            if (restRead.code === 'TIMEOUT') {
              throw new Error('RESTORE_TIMEOUT');
            }
            throw new Error(restRead.message || `HTTP ${restRead.status}`);
          }
          exists = restRead.exists;
          data = restRead.data;
        } else {
          const snap = await Promise.race([
            getDoc(docRef),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('RESTORE_TIMEOUT')), 6000)
            )
          ]);
          exists = snap.exists();
          if (exists) data = snap.data();
        }
      }

      if (!exists) {
        setCloudSyncStatus('synced');
        setCloudSyncProgress(100);
        setCloudSyncStage('');
        return { success: false, message: 'Bu Google hesabında henüz bulut yedeği bulunamadı. Önce "Buluta Şimdi Senkronize Et"e basın.' };
      }

      if (!data || !data.snapshotVersion) {
        setCloudSyncStatus('synced');
        setCloudSyncProgress(100);
        setCloudSyncStage('');
        return { success: false, message: 'Bulut kaydı bulundu ancak henüz tam kütüphane yedeği yüklenmemiş.' };
      }

      setCloudSyncProgress(85);
      setCloudSyncStage('Kütüphane birleştiriliyor...');

      if (Array.isArray(data.deletedBookIds)) {
        const mergedDeleted = readDeletedBookIds();
        data.deletedBookIds.forEach((did: unknown) => {
          if (typeof did === 'string' && did) mergedDeleted.add(did);
        });
        try { localStorage.setItem(deletedBookStorageKey, JSON.stringify([...mergedDeleted])); } catch {}
      }

      let restoredCount = 0;
      if (Array.isArray(data.customBooks)) {
        const merged = await Promise.all(mergeAndDeduplicateBooksList(userBooksRef.current, data.customBooks).map(restoreLocalBookMedia));
        setUserBooks(merged);
        userBooksRef.current = merged;
        safeLocalStorageSet('dk_user_books', merged);
        restoredCount = data.customBooks.length;
      }

      if (Array.isArray(data.readingSessions)) {
        setReadingSessions(prev => {
          const next = mergeRecordsById(prev, data.readingSessions);
          safeLocalStorageSet('dk_reading_sessions', next);
          return next;
        });
      }
      if (Array.isArray(data.reviews)) {
        setReviews(prev => {
          const next = mergeRecordsById(prev, data.reviews);
          safeLocalStorageSet('dk_reviews', next);
          return next;
        });
      }
      if (Array.isArray(data.quotations)) {
        setQuotations(prev => {
          const next = mergeRecordsById(prev, data.quotations);
          safeLocalStorageSet('dk_quotations', next);
          return next;
        });
      }
      if (Array.isArray(data.vocabulary)) {
        setVocabulary(prev => {
          const next = mergeRecordsById(prev, data.vocabulary);
          safeLocalStorageSet('dk_vocabulary', next);
          return next;
        });
      }
      if (data.quranProgress && typeof data.quranProgress === 'object') {
        setQuranProgress(prev => {
          const next: QuranProgress = {
            ...prev,
            ...data.quranProgress,
            completedJuzs: Array.from(new Set([...(prev.completedJuzs || []), ...(data.quranProgress.completedJuzs || [])])).sort((a, b) => a - b),
            readingCalendar: { ...(prev.readingCalendar || {}), ...(data.quranProgress.readingCalendar || {}) },
            ayahNotes: { ...(prev.ayahNotes || {}), ...(data.quranProgress.ayahNotes || {}) },
            completedHatimCount: Math.max(prev.completedHatimCount || 0, data.quranProgress.completedHatimCount || 0)
          };
          safeLocalStorageSet('dk_quran_progress', next);
          return next;
        });
      }
      if (data.userProfile && typeof data.userProfile === 'object') {
        setUserProfile(prev => {
          const mergedProf = {
            ...prev,
            ...data.userProfile,
            badges: Array.from(new Set([...(prev.badges || []), ...(data.userProfile.badges || [])]))
          };
          safeLocalStorageSet('dk_user_profile', mergedProf);
          return mergedProf;
        });
      }

      const syncIso = typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString();
      try {
        localStorage.setItem('dk_last_backup_restore_at', new Date().toISOString());
        localStorage.setItem('dk_last_sync_iso', syncIso);
      } catch {}
      setLastCloudSyncAt(syncIso);
      setCloudSyncStatus('synced');
      setCloudSyncProgress(100);
      setCloudSyncStage('Buluttan geri yüklendi');
      return {
        success: true,
        restoredBooks: restoredCount,
        message: `✅ Bulut yedeğiniz başarıyla geri yüklendi (${restoredCount} özel/ilerlemeli kitap ve tüm arşiv).`
      };
    } catch (err: any) {
      handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      const errMsg = String(err?.message || '');
      if (err?.code === 'resource-exhausted' || errMsg.includes('Quota limit exceeded')) {
        setCloudSyncStatus('offline');
      } else {
        setCloudSyncStatus('error');
      }
      setCloudSyncProgress(0);
      setCloudSyncStage('');
      return {
        success: false,
        message: errMsg === 'RESTORE_TIMEOUT'
          ? '⚠️ Bulut sunucusu 12 saniye içinde yanıt vermedi. İnternet bağlantınızı kontrol edip tekrar deneyin.'
          : `⚠️ Buluttan geri yükleme başarısız: ${errMsg || 'Bağlantı/kota hatası'}`
      };
    }
  };


  const verifyDataIntegrity = () => {
    return {
      totalBooks: userBooks.length,
      totalSessions: readingSessions.length,
      totalQuotes: quotations.length,
      totalWords: vocabulary.length,
      integrityOk: userBooks.length > 0 && Array.isArray(readingSessions)
    };
  };

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        exploreSubTab,
        setExploreSubTab,
        userBooks,
        setUserBooks,
        readingSessions,
        reviews,
        quotations,
        vocabulary,
        userProfile,
        setUserProfile,
        activeBookForReader,
        setActiveBookForReader,
        selectedBookForDetail,
        setSelectedBookForDetail,
        cloudSyncStatus,
        cloudSyncProgress,
        cloudSyncStage,
        lastCloudSyncAt,
        notifications,
        addNotification,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        deleteNotification,
        clearAllNotifications,
        theme,

        toggleTheme,
        isAddBookModalOpen,
        setIsAddBookModalOpen,
        isAddQuoteModalOpen,
        setIsAddQuoteModalOpen,
        isAddReviewModalOpen,
        setIsAddReviewModalOpen,
        isAddPoemModalOpen,
        setIsAddPoemModalOpen,
        quranProgress,
        updateQuranProgress,
        bookmarkAyah,
        toggleFavoriteAyah,
        saveAyahNote,
        addBookToLibrary,
        updateBookProgress,
        updateBookStatus,
        deleteBookFromLibrary,
        removedBooks,
        restoreBookToLibrary,
        permanentlyDeleteRemovedBook,
        logReadingSession,
        attachBookFile,
        updateBookCover,
        updateBookTags,
        addReview,
        deleteReview,
        addQuotation,
        deleteQuotation,
        addVocabularyItem,
        toggleVocabularyLearned,
        deleteVocabularyItem,
        exportUserDataJSON,
        exportPortableBackup,
        exportPortableBackupParts,
        restorePortableBackup,
        importUserDataJSON,
        syncAllDataToCloud,
        backupMetadataToCloud: () => syncAllDataToCloud(undefined, true, undefined, { rejectOversize: true }),
        restoreFromCloud,
        storagePersisted,
        verifyDataIntegrity,
        newBadgeNotification,
        setNewBadgeNotification,
        clearBadgeNotification,
        deduplicateBooks
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
