import JSZip from 'jszip';
import type { UserBook, BookReview, Quotation, ReadingSession, VocabularyItem, UserProfile, QuranProgress } from '../types';
import type { PortableMediaRecord } from './indexedDb';
import { isBookMissingCover } from './coverFetcher';
import { resolveCoverImageSource } from './coverImageSource';

export const PORTABLE_LIMITS = { archive: 192 * 1024 * 1024, file: 96 * 1024 * 1024, cover: 8 * 1024 * 1024, manifest: 16 * 1024 * 1024, entries: 12000 };
const manifestPath = 'kutuphanem.json';
const dataImage = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/;
const safeUrl = (value: unknown) => typeof value === 'string' && value.length <= 4000 && /^https:\/\/[^\s]+$/i.test(value) ? value : '';
const str = (value: unknown, max = 4000): value is string => typeof value === 'string' && value.length <= max;
const id = (value: unknown): value is string => str(value, 180) && value.length > 0 && !/[\u0000-\u001f]/.test(value);
const count = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10000000;
const obj = (value: unknown): value is Record<string, any> => value !== null && typeof value === 'object' && !Array.isArray(value);
const bad = () => new Error('Bu dosya geçerli bir Kütüphanem ZIP yedeği değil veya boyut sınırını aşıyor.');
const tooLarge = () => new Error('ZIP, 192 MB sınırını aşıyor. Özgün dosyaları ayrıca kopyalayın.');
const subkeyList = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 100 && v.every(s => str(s, 500));
const fileExt = (format: string) => format === 'image/png' ? 'png' : format === 'image/jpeg' ? 'jpg' : format === 'image/gif' ? 'gif' : 'webp';

export interface PortableExtras {
  userProfile?: Partial<UserProfile>;
  quranProgress?: Partial<QuranProgress>;
  deletedBookIds?: string[];
}

export interface PortableCatalog {
  books: UserBook[];
  sessions: ReadingSession[];
  reviews: BookReview[];
  quotes: Quotation[];
  words: VocabularyItem[];
  extras?: PortableExtras;
}
interface FileEntry { path: string; name: string; type: 'pdf' | 'epub'; }
interface CoverEntry { path: string; mime: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'; }
interface BookAssets { id: string; file?: FileEntry; cover?: CoverEntry; }
export interface PreparedBackup { catalog: PortableCatalog; media: Map<string, PortableMediaRecord>; extras?: PortableExtras; }

function cleanBook(raw: unknown): UserBook {
  if (!obj(raw) || !id(raw.id) || !str(raw.title) || !raw.title.trim() || !str(raw.author) || !str(raw.category) ||
      !count(raw.totalPages) || !count(raw.currentPage) || !str(raw.createdAt, 100) || !str(raw.updatedAt, 100) ||
      !['reading', 'completed', 'paused', 'want_to_read'].includes(raw.status)) throw bad();
  const book: UserBook = { id: raw.id, title: raw.title, author: raw.author, category: raw.category, totalPages: raw.totalPages,
    currentPage: raw.currentPage, status: raw.status, coverUrl: safeUrl(raw.coverUrl), createdAt: raw.createdAt, updatedAt: raw.updatedAt };
  // Do not serialize account identifiers, temporary URLs, raw fileData or old
  // IndexedDB aliases. Binary assets are keyed independently within the ZIP.
  const bookStrings = ['subCategory', 'publisher', 'publishYear', 'isbn', 'volumeInfo', 'seriesTitle', 'startDate', 'endDate', 'description', 'userNotes'] as const;
  for (const key of bookStrings) if (str(raw[key], 250000)) book[key] = raw[key];
  for (const key of ['volumeNumber', 'totalVolumes', 'userRating', 'coverMatchScore'] as const) if (count(raw[key])) book[key] = raw[key];
  if (typeof raw.isMultiVolume === 'boolean') book.isMultiVolume = raw.isMultiVolume;
  if (subkeyList(raw.tags)) book.tags = raw.tags;
  if (['embedded', 'user', 'google_books', 'open_library', 'publisher', 'missing'].includes(raw.coverSource)) book.coverSource = raw.coverSource;
  if (str(raw.removedAt, 100)) book.removedAt = raw.removedAt;
  const remoteFile = safeUrl(raw.fileStorageUrl);
  if (remoteFile) {
    book.fileStorageUrl = remoteFile;
    if (['pdf', 'epub', 'text'].includes(raw.fileType)) book.fileType = raw.fileType;
    if (str(raw.fileName, 300)) book.fileName = raw.fileName;
  }
  return book;
}

function cleanCatalog(raw: unknown): PortableCatalog {
  if (!obj(raw)) throw bad();
  const list = (v: unknown): Record<string, any>[] => {
    if (!Array.isArray(v) || v.length > PORTABLE_LIMITS.entries || !v.every(x=>obj(x)&&id(x.id))) throw bad();
    if (new Set(v.map(x => x.id)).size !== v.length) throw bad();
    return v;
  };
  const catalog: PortableCatalog = {
    books: list(raw.books).map(cleanBook),
    sessions: list(raw.sessions).map(v => {
      if (!id(v.bookId) || !str(v.bookTitle) || !str(v.date, 100) || !count(v.pagesRead) || !str(v.createdAt, 100)) throw bad();
      return { id:v.id, bookId:v.bookId, bookTitle:v.bookTitle, date:v.date, pagesRead:v.pagesRead, createdAt:v.createdAt, isMultiVolume:v.isMultiVolume===true };
    }),
    reviews: list(raw.reviews).map(v => {
      if (!id(v.bookId)||!str(v.bookTitle)||!str(v.author)||!count(v.rating)||!str(v.content,250000)||!str(v.createdAt,100)||!str(v.updatedAt,100)) throw bad();
      return { id:v.id, bookId:v.bookId, bookTitle:v.bookTitle, author:v.author, rating:v.rating, content:v.content, createdAt:v.createdAt, updatedAt:v.updatedAt };
    }),
    quotes: list(raw.quotes).map(v => {
      if (!str(v.bookId,180)||!str(v.bookTitle)||!str(v.author)||!str(v.quoteText,250000)||!str(v.createdAt,100)) throw bad();
      return { id:v.id, bookId:v.bookId, bookTitle:v.bookTitle, author:v.author, quoteText:v.quoteText, createdAt:v.createdAt,
        ...(count(v.pageNumber)?{pageNumber:v.pageNumber}:{}), ...(str(v.userNote,250000)?{userNote:v.userNote}:{}), ...(subkeyList(v.tags)?{tags:v.tags}:{}) };
    }),
    words: list(raw.words).map(v => {
      if (!str(v.word)||!str(v.meaning,250000)||!str(v.createdAt,100)) throw bad();
      return { id:v.id, word:v.word, meaning:v.meaning, createdAt:v.createdAt, isLearned:v.isLearned===true,
        ...(str(v.sourceBookTitle)?{sourceBookTitle:v.sourceBookTitle}:{}), ...(str(v.exampleSentence)?{exampleSentence:v.exampleSentence}:{}) };
    })
  };
  return catalog;
}

function cleanExtras(raw: unknown): PortableExtras | undefined {
  if (!obj(raw)) return undefined;
  const extras: PortableExtras = {};
  if (obj(raw.userProfile)) {
    const p = raw.userProfile;
    const profile: Partial<UserProfile> = {};
    if (str(p.displayName, 200)) profile.displayName = p.displayName;
    if (count(p.dailyTargetPages)) profile.dailyTargetPages = p.dailyTargetPages;
    if (count(p.singleVolumeTargetPages)) profile.singleVolumeTargetPages = p.singleVolumeTargetPages;
    if (count(p.multiVolumeTargetPages)) profile.multiVolumeTargetPages = p.multiVolumeTargetPages;
    if (typeof p.autoBackupEnabled === 'boolean') profile.autoBackupEnabled = p.autoBackupEnabled;
    if (p.theme === 'light' || p.theme === 'dark' || p.theme === 'system') profile.theme = p.theme;
    if (str(p.joinedDate, 100)) profile.joinedDate = p.joinedDate;
    if (typeof p.reminderEnabled === 'boolean') profile.reminderEnabled = p.reminderEnabled;
    if (subkeyList(p.reminderTimes)) profile.reminderTimes = p.reminderTimes;
    if (typeof p.reminderSound === 'boolean') profile.reminderSound = p.reminderSound;
    if (subkeyList(p.badges)) profile.badges = p.badges;
    if (Object.keys(profile).length > 0) extras.userProfile = profile;
  }
  if (obj(raw.quranProgress)) {
    const q = raw.quranProgress;
    const qp: Partial<QuranProgress> = {};
    for (const k of ['lastReadSurah', 'lastReadAyah', 'lastReadPage', 'lastMushafPdfPage', 'lastAudioPosition', 'pagesReadToday', 'versesReadToday', 'completedHatimCount', 'dailyHizbGoal', 'dailyPageGoal'] as const) {
      if (count(q[k])) qp[k] = q[k];
    }
    if (str(q.lastActiveTab, 60)) qp.lastActiveTab = q.lastActiveTab;
    if (Array.isArray(q.completedJuzs)) qp.completedJuzs = q.completedJuzs.filter((n: unknown): n is number => count(n) && n >= 1 && n <= 30).slice(0, 30);
    if (obj(q.readingCalendar)) {
      const cal: Record<string, number> = {};
      for (const [k, v] of Object.entries(q.readingCalendar).slice(0, 2000)) {
        if (str(k, 40) && count(v)) cal[k] = v;
      }
      qp.readingCalendar = cal;
    }
    if (Array.isArray(q.bookmarkedAyahs)) {
      qp.bookmarkedAyahs = q.bookmarkedAyahs.filter((b: unknown) => obj(b) && count(b.surahNumber) && count(b.ayahNumber) && str(b.createdAt, 100))
        .slice(0, 2000)
        .map((b: any) => ({ surahNumber: b.surahNumber, ayahNumber: b.ayahNumber, createdAt: b.createdAt }));
    }
    if (Array.isArray(q.favoriteAyahs)) {
      qp.favoriteAyahs = q.favoriteAyahs.filter((f: unknown) => obj(f) && count(f.surahNumber) && count(f.ayahNumber) && str(f.textArabic, 4000) && str(f.translationTurkish, 4000) && str(f.createdAt, 100))
        .slice(0, 2000)
        .map((f: any) => ({ surahNumber: f.surahNumber, ayahNumber: f.ayahNumber, textArabic: f.textArabic, translationTurkish: f.translationTurkish, createdAt: f.createdAt }));
    }
    if (obj(q.ayahNotes)) {
      const notes: Record<string, string> = {};
      for (const [k, v] of Object.entries(q.ayahNotes).slice(0, 4000)) {
        if (str(k, 40) && str(v, 10000)) notes[k] = v;
      }
      qp.ayahNotes = notes;
    }
    if (Object.keys(qp).length > 0) extras.quranProgress = qp;
  }
  if (Array.isArray(raw.deletedBookIds)) {
    const cleanedIds = raw.deletedBookIds.filter(id).slice(0, PORTABLE_LIMITS.entries);
    if (cleanedIds.length > 0) extras.deletedBookIds = cleanedIds;
  }
  return Object.keys(extras).length > 0 ? extras : undefined;
}

function pngOrImage(bytes: Uint8Array, mime: string): boolean {
  const starts = (...values: number[]) => values.every((v,i)=>bytes[i]===v);
  if (mime==='image/png') return starts(137,80,78,71,13,10,26,10);
  if (mime==='image/jpeg') return starts(255,216,255);
  if (mime==='image/gif') return starts(71,73,70,56);
  return mime==='image/webp' && starts(82,73,70,70) && bytes[8]===87 && bytes[9]===69 && bytes[10]===66 && bytes[11]===80;
}

function bookFileMatches(bytes: Uint8Array, type: 'pdf' | 'epub'): boolean {
  if(type==='pdf') return /%PDF-/.test(new TextDecoder().decode(bytes.subarray(0,1024)));
  return bytes[0]===80 && bytes[1]===75 && bytes[2]===3 && bytes[3]===4;
}

const sourceIds = (book: UserBook) => [book.id,...(Array.isArray(book.localMediaIds)?book.localMediaIds.filter(id):[])];
export function portableSourceIds(books: UserBook[]): string[] {
  return [...new Set(books.flatMap(sourceIds))];
}
export function hasLocalMedia(book: UserBook, records: Map<string, PortableMediaRecord>) {
  return { file: sourceIds(book).some(key => records.get(key)?.file), cover: dataImage.test(book.coverUrl || '') ||
    sourceIds(book).some(key => Boolean(records.get(key)?.coverBlob) || dataImage.test(records.get(key)?.cover || '')) };
}
export async function makePortableBackup(catalog: PortableCatalog, rawMedia: Map<string, PortableMediaRecord>, onMissingCover?: (book: UserBook) => void, onWritten?: (media: { files: number; covers: number }) => void): Promise<Blob> {
  const zip = new JSZip();
  const assets: BookAssets[] = [];
  let bytes=0;
  const meta = cleanCatalog(catalog);
  for (const [index, book] of catalog.books.entries()) {
    const keys=sourceIds(book);
    const file=keys.map(key=>rawMedia.get(key)?.file).find(v=>v);
    const data=[...keys.map(key=>rawMedia.get(key)?.cover),book.coverUrl].find(v=>typeof v==='string' && dataImage.test(v));
    const entry: BookAssets={id:book.id};
    if (file) {
      if (file.blob.size > PORTABLE_LIMITS.file) throw new Error('Bir e-kitap 96 MB sınırını aşıyor. Özgün dosyayı ayrıca kopyalayın.');
      const path='files/'+index+'.'+file.fileType;
      entry.file={path,name:str(file.fileName,300)&&file.fileName?file.fileName:'e-kitap.'+file.fileType,type:file.fileType};
      bytes+=file.blob.size;
      if (bytes>PORTABLE_LIMITS.archive) throw tooLarge();
      const buffer=await file.blob.arrayBuffer();
      if(!bookFileMatches(new Uint8Array(buffer),file.fileType)) throw new Error('Bir e-kitabın biçimi tanınamadı; özgün dosyayı ayrıca saklayın.');
      zip.file(path,buffer);
    }
    const cover=data?.match(dataImage);
    const storedBlob=keys.map(key=>rawMedia.get(key)?.coverBlob).find(Boolean);
    if (cover || storedBlob) {
      if (cover && cover[2].length > Math.ceil(PORTABLE_LIMITS.cover/3)*4 || storedBlob && storedBlob.size > PORTABLE_LIMITS.cover) throw new Error('Bir kapak 8 MB sınırını aşıyor.');
      const mime=(cover ? cover[1] : storedBlob!.type) as CoverEntry['mime'];
      let raw: Uint8Array<ArrayBuffer> | undefined;
      try { raw=cover ? Uint8Array.from(atob(cover[2]), c=>c.charCodeAt(0)) : new Uint8Array(await storedBlob!.arrayBuffer()); }
      catch { /* Some bundled legacy cover strings were already incomplete. */ }
      if (!raw || !pngOrImage(raw,mime)) {
        onMissingCover?.(book);
        if (entry.file) assets.push(entry);
        continue;
      }
      const path='covers/'+index+'.'+fileExt(mime);
      entry.cover={path,mime};
      bytes+=raw.byteLength;
      if (bytes>PORTABLE_LIMITS.archive) throw tooLarge();
      zip.file(path,raw);
    }
    if (entry.file || entry.cover) assets.push(entry);
  }
  const cleanedExtras = cleanExtras(catalog.extras);
  const manifestObj: Record<string, unknown> = { format: 'dijital-kutuphanem-portable', version: 1, catalog: meta, assets };
  if (cleanedExtras) manifestObj.extras = cleanedExtras;
  const manifest=JSON.stringify(manifestObj);
  const size=new TextEncoder().encode(manifest).byteLength;
  if (size>PORTABLE_LIMITS.manifest) throw new Error('Kitaplık kayıtları 16 MB sınırını aşıyor. ZIP oluşturulmadı.');
  if (bytes+size>PORTABLE_LIMITS.archive) throw tooLarge();
  zip.file(manifestPath,manifest);
  const blob=await zip.generateAsync({type:'blob',compression:'STORE'});
  if (blob.size>PORTABLE_LIMITS.archive) throw tooLarge();
  onWritten?.({ files: assets.filter(a => a.file).length, covers: assets.filter(a => a.cover).length });
  return blob;
}

// Accept only the non-compressed ZIPs exported by this tool. Validate the
// central directory before letting JSZip allocate/read entry data.
function safeDirectory(buffer: ArrayBuffer): Map<string, number> {
  const v=new DataView(buffer);
  const e=v.byteLength-22;
  if (e<0 || v.getUint32(e,true)!==0x06054b50 || v.getUint32(e+4,true)!==0 || v.getUint16(e+20,true)!==0) throw bad();
  const entries=v.getUint16(e+10,true), start=v.getUint32(e+16,true);
  if (!entries||entries>PORTABLE_LIMITS.entries||entries!==v.getUint16(e+8,true)||start+v.getUint32(e+12,true)!==e) throw bad();
  const map=new Map<string, number>();
  const decode=new TextDecoder('utf-8',{fatal:true});
  let pos=start, sum=0;
  const regions:[number,number][]=[];
  for(let i=0;i<entries;i++){
    if(pos+46>e||v.getUint32(pos,true)!==0x02014b50||v.getUint16(pos+8,true)&0x9||v.getUint16(pos+10,true)!==0) throw bad();
    const packed=v.getUint32(pos+20,true), size=v.getUint32(pos+24,true), n=v.getUint16(pos+28,true);
    const extra=v.getUint16(pos+30,true), comment=v.getUint16(pos+32,true), local=v.getUint32(pos+42,true);
    if(n>120||pos+46+n+extra+comment>e||packed!==size||local+30>start) throw bad();
    const path=decode.decode(new Uint8Array(buffer,pos+46,n));
    if(map.has(path)||!(/^(?:(?:files|covers)\/)?$/.test(path)||path===manifestPath||/^files\/\d+\.(?:pdf|epub)$/.test(path)||/^covers\/\d+\.(?:png|jpg|webp|gif)$/.test(path))) throw bad();
    if(path===manifestPath&&size>PORTABLE_LIMITS.manifest||path.startsWith('files/')&&size>PORTABLE_LIMITS.file||path.startsWith('covers/')&&size>PORTABLE_LIMITS.cover) throw bad();
    if(v.getUint32(local,true)!==0x04034b50||v.getUint16(local+6,true)&0x9||v.getUint16(local+8,true)!==0||
        v.getUint32(local+18,true)!==size||v.getUint32(local+22,true)!==size||v.getUint16(local+26,true)!==n) throw bad();
    const end=local+30+n+v.getUint16(local+28,true)+size;
    if(end>start||decode.decode(new Uint8Array(buffer,local+30,n))!==path) throw bad();
    regions.push([local,end]);
    sum+=size;
    if(sum>PORTABLE_LIMITS.archive) throw bad();
    map.set(path,size);
    pos+=46+n+extra+comment;
  }
  regions.sort((a,b)=>a[0]-b[0]);
  if(pos!==e||regions[0][0]!==0||regions[regions.length-1][1]!==start||regions.some((r,i)=>i>0&&r[0]!==regions[i-1][1])) throw bad();
  return map;
}

export async function preparePortableBackup(file: Blob): Promise<PreparedBackup> {
  if(file.size>PORTABLE_LIMITS.archive) throw bad();
  const bytes=await file.arrayBuffer();
  const bounds=safeDirectory(bytes);
  const zip=await JSZip.loadAsync(bytes,{checkCRC32:true});
  const manifest=zip.file(manifestPath);
  if(!manifest) throw bad();
  let raw: unknown;
  try { raw=JSON.parse(await manifest.async('string')); } catch { throw bad(); }
  if (!obj(raw)||raw.format!=='dijital-kutuphanem-portable'||raw.version!==1||!Array.isArray(raw.assets)) throw bad();
  const catalog=cleanCatalog(raw.catalog);
  const books=new Set(catalog.books.map(b=>b.id));
  const media=new Map<string, PortableMediaRecord>();
  const used=new Set([manifestPath,'files/','covers/']);
  for(const entry of raw.assets){
    if(!obj(entry)||!books.has(entry.id)||media.has(entry.id)||(!entry.file&&!entry.cover)) throw bad();
    const result:PortableMediaRecord={bookId:entry.id};
    if(entry.file){
      const {path,name,type}=entry.file;
      if(!['pdf','epub'].includes(type)||!str(name,300)||!name||!str(path,120)||!path.startsWith('files/')||!path.endsWith('.'+type)||used.has(path)||!bounds.get(path)) throw bad();
      used.add(path);
      const rawFile=await zip.file(path)?.async('uint8array');
      if(!rawFile || !bookFileMatches(rawFile,type)) throw bad();
      result.file={blob:new Blob([new Uint8Array(rawFile)],{type:type==='pdf'?'application/pdf':'application/epub+zip'}),fileName:name,fileType:type};
    }
    if(entry.cover){
      const {path,mime}=entry.cover;
      if(!str(path,120)||!str(mime,40)||!path.startsWith('covers/')||!path.endsWith('.'+fileExt(mime))||used.has(path)||!bounds.get(path)) throw bad();
      used.add(path);
      const rawCover=await zip.file(path)?.async('base64');
      if(!rawCover||!pngOrImage(Uint8Array.from(atob(rawCover.slice(0,16)),c=>c.charCodeAt(0)),mime)) throw bad();
      result.cover='data:'+mime+';base64,'+rawCover;
    }
    media.set(entry.id,result);
  }
  if([...bounds.keys()].some(path=>!used.has(path))) throw bad();
  const extras = raw.extras !== undefined ? cleanExtras(raw.extras) : undefined;
  return extras ? {catalog,media,extras} : {catalog,media};
}

export interface PortableBackupPart {
  blob: Blob;
  missingFiles: number;
  missingLinkedPdfs: number;
  missingCovers: number;
  remoteCoversSaved: number;
  remoteCoversSkipped: number;
  last: boolean;
}

function toIsoStringSafe(value: unknown, fallbackIso: string): string {
  if (typeof value === 'string' && value.trim()) {
    return value.slice(0, 100);
  }
  if (value && typeof value === 'object') {
    const rec = value as { toDate?: () => Date; seconds?: number };
    if (typeof rec.toDate === 'function') {
      try { return rec.toDate().toISOString(); } catch {}
    }
    if (typeof rec.seconds === 'number' && Number.isFinite(rec.seconds)) {
      try { return new Date(rec.seconds * 1000).toISOString(); } catch {}
    }
  }
  return fallbackIso;
}

function toSafeCount(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(10000000, Math.floor(n));
}

function toSafeText(value: unknown, fallback: string, max = 3900): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
  return trimmed ? trimmed.slice(0, max) : fallback;
}

function toUniqueId(rawId: unknown, prefix: string, used: Set<string>, index: number): string {
  const cleaned = typeof rawId === 'string' ? rawId.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 160) : '';
  let candidate = cleaned || `${prefix}-${index + 1}`;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${(cleaned || prefix).slice(0, 140)}-${suffix++}`;
  }
  used.add(candidate);
  return candidate;
}

export function normalizeCatalogForExport(catalog: PortableCatalog): PortableCatalog {
  const nowIso = new Date().toISOString();
  const validStatuses = new Set(['reading', 'completed', 'paused', 'want_to_read']);

  const bookIds = new Set<string>();
  const books: UserBook[] = [];
  for (const [idx, raw] of (catalog.books || []).entries()) {
    if (!raw || typeof raw !== 'object') continue;
    const title = toSafeText(raw.title, '');
    if (!title) continue;
    const idVal = toUniqueId(raw.id, 'bk', bookIds, idx);
    const totalPages = Math.max(1, toSafeCount(raw.totalPages, 200));
    const currentPage = toSafeCount(raw.currentPage, 0);
    const status = validStatuses.has(raw.status) ? raw.status : (currentPage > 0 ? 'reading' : 'want_to_read');
    books.push({
      ...raw,
      id: idVal,
      title,
      author: toSafeText(raw.author, 'Bilinmiyor'),
      category: toSafeText(raw.category, 'Edebiyat'),
      totalPages,
      currentPage,
      status,
      coverUrl: typeof raw.coverUrl === 'string' ? raw.coverUrl : '',
      createdAt: toIsoStringSafe(raw.createdAt, nowIso),
      updatedAt: toIsoStringSafe(raw.updatedAt, nowIso),
      ...(Array.isArray(raw.tags)
        ? { tags: raw.tags.filter((t): t is string => typeof t === 'string' && t.length <= 500).slice(0, 100) }
        : {})
    });
  }

  const sessionIds = new Set<string>();
  const sessions: ReadingSession[] = [];
  for (const [idx, raw] of (catalog.sessions || []).entries()) {
    if (!raw || typeof raw !== 'object') continue;
    const createdAt = toIsoStringSafe(raw.createdAt, nowIso);
    sessions.push({
      id: toUniqueId(raw.id, 'rs', sessionIds, idx),
      bookId: toSafeText(raw.bookId, 'general', 160),
      bookTitle: toSafeText(raw.bookTitle, 'Okuma Oturumu'),
      date: toIsoStringSafe(raw.date, createdAt.slice(0, 10)),
      pagesRead: toSafeCount(raw.pagesRead, 0),
      createdAt,
      isMultiVolume: raw.isMultiVolume === true
    });
  }

  const reviewIds = new Set<string>();
  const reviews: BookReview[] = [];
  for (const [idx, raw] of (catalog.reviews || []).entries()) {
    if (!raw || typeof raw !== 'object') continue;
    const content = toSafeText(raw.content, '', 240000);
    if (!content) continue;
    const createdAt = toIsoStringSafe(raw.createdAt, nowIso);
    reviews.push({
      id: toUniqueId(raw.id, 'rev', reviewIds, idx),
      bookId: toSafeText(raw.bookId, 'general', 160),
      bookTitle: toSafeText(raw.bookTitle, 'Genel Eser Tahlili'),
      author: toSafeText(raw.author, 'Bilinmiyor'),
      rating: toSafeCount(raw.rating, 5),
      content,
      createdAt,
      updatedAt: toIsoStringSafe(raw.updatedAt, createdAt)
    });
  }

  const quoteIds = new Set<string>();
  const quotes: Quotation[] = [];
  for (const [idx, raw] of (catalog.quotes || []).entries()) {
    if (!raw || typeof raw !== 'object') continue;
    const quoteText = toSafeText(raw.quoteText, '', 240000);
    if (!quoteText) continue;
    const pageNumber = raw.pageNumber !== undefined && raw.pageNumber !== null ? toSafeCount(raw.pageNumber, 0) : undefined;
    const userNote = toSafeText(raw.userNote, '', 240000);
    quotes.push({
      id: toUniqueId(raw.id, 'q', quoteIds, idx),
      bookId: toSafeText(raw.bookId, 'general', 160),
      bookTitle: toSafeText(raw.bookTitle, 'Genel Okuma'),
      author: toSafeText(raw.author, 'Bilinmiyor'),
      quoteText,
      createdAt: toIsoStringSafe(raw.createdAt, nowIso),
      ...(pageNumber !== undefined ? { pageNumber } : {}),
      ...(userNote ? { userNote } : {}),
      ...(Array.isArray(raw.tags)
        ? { tags: raw.tags.filter((t): t is string => typeof t === 'string' && t.length <= 500).slice(0, 100) }
        : {})
    });
  }

  const wordIds = new Set<string>();
  const words: VocabularyItem[] = [];
  for (const [idx, raw] of (catalog.words || []).entries()) {
    if (!raw || typeof raw !== 'object') continue;
    const word = toSafeText(raw.word, '');
    const meaning = toSafeText(raw.meaning, '', 240000);
    if (!word || !meaning) continue;
    const sourceBookTitle = toSafeText(raw.sourceBookTitle, '');
    const exampleSentence = toSafeText(raw.exampleSentence, '');
    words.push({
      id: toUniqueId(raw.id, 'v', wordIds, idx),
      word,
      meaning,
      createdAt: toIsoStringSafe(raw.createdAt, nowIso),
      isLearned: raw.isLearned === true,
      ...(sourceBookTitle ? { sourceBookTitle } : {}),
      ...(exampleSentence ? { exampleSentence } : {})
    });
  }

  return {
    books: books.slice(0, PORTABLE_LIMITS.entries),
    sessions: sessions.slice(0, PORTABLE_LIMITS.entries),
    reviews: reviews.slice(0, PORTABLE_LIMITS.entries),
    quotes: quotes.slice(0, PORTABLE_LIMITS.entries),
    words: words.slice(0, PORTABLE_LIMITS.entries)
  };
}

// Build and release one archive at a time. Each part is a regular restorable
// ZIP with only its own books and linked records.
async function fetchPortableCover(url: string, fallback?: (url: string, signal: AbortSignal) => Promise<Response>): Promise<Blob | undefined> {
  if (!safeUrl(url)) return;
  const limit = 2 * 1024 * 1024;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const source = new URL(resolveCoverImageSource(url) || url);
    if (source.username || source.password || source.port) return;
    let response: Response | undefined;
    try {
      response = await fetch(source, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(2500)]), credentials: 'omit',
        referrerPolicy: 'no-referrer', redirect: 'follow', mode: 'cors' });
    } catch { /* Source is not readable from this browser. */ }
    if ((!response?.ok || !response.headers.get('content-type')?.startsWith('image/')) && fallback) {
      await response?.body?.cancel();
      response = await fallback(source.href, controller.signal);
    }
    if (!response) return;
    const mime = response.headers.get('content-type')?.split(';', 1)[0]?.trim().toLowerCase() || '';
    if (!response.ok || !/^image\/(png|jpeg|webp|gif)$/.test(mime) ||
        Number(response.headers.get('content-length')) > limit || !response.body) return;
    const reader = response.body.getReader();
    const data = new Uint8Array(limit);
    let length = 0;
    try {
      for (;;) {
        const {value, done} = await reader.read();
        if (done) break;
        if (length + value.byteLength > limit) return;
        data.set(value, length);
        length += value.byteLength;
      }
    } finally { reader.releaseLock(); }
    const raw = data.subarray(0, length);
    if (!pngOrImage(raw, mime)) return;
    const blob = new Blob([raw], {type: mime});
    // Reject tiny placeholders and image files the browser cannot decode.
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(blob);
      try { if (bitmap.width < 20 || bitmap.height < 20) return; }
      finally { bitmap.close(); }
    }
    return blob;
  } catch { return; }
  finally { clearTimeout(timer); controller.abort(); }
}

export async function* makePortableBackupParts(
  rawCatalog: PortableCatalog,
  readMedia: (ids: string[]) => Promise<Map<string, PortableMediaRecord>>,
  targetBytes = 48 * 1024 * 1024,
  localLinkedPdfs?: { ids: ReadonlySet<string>; read: (id: string) => Promise<File | null> },
  fetchRemoteCovers: boolean | ((url: string, signal: AbortSignal) => Promise<Response>) = false,
  onProgress?: (completed: number, total: number) => void,
): AsyncGenerator<PortableBackupPart> {
  const catalog = normalizeCatalogForExport(rawCatalog);
  const known = new Set(catalog.books.map(book => book.id));
  const linkedIds = (book: UserBook) => sourceIds(book).filter(key => localLinkedPdfs?.ids.has(key));
  const group = <T extends {bookId: string}>(rows: T[]) => {
    const byId = new Map<string, T[]>();
    const other: T[] = [];
    for (const row of rows) {
      if (!known.has(row.bookId)) { other.push(row); continue; }
      const items = byId.get(row.bookId) ?? [];
      items.push(row);
      byId.set(row.bookId, items);
    }
    return { byId, other };
  };
  const sessions = group(catalog.sessions), reviews = group(catalog.reviews), quotes = group(catalog.quotes);
  let part: PortableCatalog = {
    books: [],
    sessions: sessions.other,
    reviews: reviews.other,
    quotes: quotes.other,
    words: catalog.words,
    ...(rawCatalog.extras ? { extras: rawCatalog.extras } : {})
  };
  let records = new Map<string, PortableMediaRecord>();
  let size = JSON.stringify(part).length * 3;
  let count = 0;
  let remoteCoversSaved = 0, remoteCoversSkipped = 0;
  const output = async (last = false) => {
    let missingCovers = part.books.filter(b => b.coverSource === 'user' && !/^https:\/\//i.test(b.coverUrl || '') && !hasLocalMedia(b, records).cover).length;
    const missingLinkedPdfs = part.books.filter(b => linkedIds(b).length && !hasLocalMedia(b, records).file).length;
    const missingFiles = part.books.filter(b => !linkedIds(b).length && (b.fileType === 'pdf' || b.fileType === 'epub') &&
      !/^https:\/\//i.test(b.fileStorageUrl || '') && !hasLocalMedia(b, records).file).length;
    return { blob: await makePortableBackup(part, records, () => { missingCovers++; }), missingFiles, missingLinkedPdfs, missingCovers, remoteCoversSaved, remoteCoversSkipped, last };
  };
  const reset = () => {
    part = { books: [], sessions: [], reviews: [], quotes: [], words: [] };
    records = new Map();
    size = 0;
    count = 0;
    remoteCoversSaved = 0;
    remoteCoversSkipped = 0;
  };
  async function* readBooks() {
    const concurrency = fetchRemoteCovers ? 8 : 1;
    const totalBooks = catalog.books.length;
    if (totalBooks > 0) onProgress?.(0, totalBooks);
    for (let start = 0; start < totalBooks; start += concurrency) {
      const slice = catalog.books.slice(start, start + concurrency);
      const batch = await Promise.all(slice.map(async book => {
        const media = await readMedia(sourceIds(book));
        let saved = false, skipped = false;
        if (fetchRemoteCovers && !isBookMissingCover(book) && safeUrl(book.coverUrl) && !hasLocalMedia(book, media).cover) {
          const blob = await fetchPortableCover(book.coverUrl!, typeof fetchRemoteCovers === 'function' ? fetchRemoteCovers : undefined);
          if (blob) {
            media.set(book.id, { ...media.get(book.id), bookId: book.id, coverBlob: blob });
            saved = true;
          } else skipped = true;
        }
        return {book, media, saved, skipped};
      }));
      onProgress?.(Math.min(start + slice.length, totalBooks), totalBooks);
      yield* batch;
    }
  }
  for await (const {book, media, saved, skipped} of readBooks()) {
    if (localLinkedPdfs && !hasLocalMedia(book, media).file) {
      for (const key of linkedIds(book)) {
        const pdf = await localLinkedPdfs.read(key);
        if (!pdf) continue;
        media.set(book.id, { ...media.get(book.id), bookId: book.id,
          file: { blob: pdf, fileName: pdf.name, fileType: 'pdf' } });
        break;
      }
    }
    const values = [...media.values()];
    const file = values.find(x => x.file)?.file;
    const cover = [...values.map(x => x.cover), book.coverUrl].find(v => typeof v === 'string' && dataImage.test(v));
    const coverBlob = values.find(x => x.coverBlob)?.coverBlob;
    const next = { sessions: sessions.byId.get(book.id) ?? [], reviews: reviews.byId.get(book.id) ?? [], quotes: quotes.byId.get(book.id) ?? [] };
    const bytes = (file?.blob.size ?? 0) + (cover ? Math.ceil(cover.length * 0.75) : coverBlob?.size ?? 0) +
      JSON.stringify([cleanBook(book), next]).length * 3 + 500;
    if (count && (size + bytes > targetBytes || count >= 2000)) { yield await output(); reset(); }
    remoteCoversSaved += Number(saved);
    remoteCoversSkipped += Number(skipped);
    part.books.push(book);
    part.sessions = part.sessions.concat(next.sessions);
    part.reviews = part.reviews.concat(next.reviews);
    part.quotes = part.quotes.concat(next.quotes);
    for (const [key, value] of media) records.set(key, value);
    size += bytes;
    count++;
  }
  yield await output(true);
}
