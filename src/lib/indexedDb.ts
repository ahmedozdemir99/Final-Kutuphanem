const DB_NAME = 'DijitalKutuphanemFilesDB';
const FILES_STORE = 'bookFiles';
const COVERS_STORE = 'bookCovers';
const DB_VERSION = 3;

let database: Promise<IDBDatabase> | undefined;
function openDB(): Promise<IDBDatabase> {
  if (database) return database;
  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
      const db = request.result;
      if (!db.objectStoreNames.contains(FILES_STORE)) {
        db.createObjectStore(FILES_STORE);
      }
      if (!db.objectStoreNames.contains(COVERS_STORE)) {
        db.createObjectStore(COVERS_STORE);
      }
      if (!db.objectStoreNames.contains('dataBackup')) {
        db.createObjectStore('dataBackup');
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      const reset = () => { if (database === opening) database = undefined; };
      db.onclose = reset;
      db.onversionchange = () => { db.close(); reset(); };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  });
  database = opening;
  opening.catch(() => { if (database === opening) database = undefined; });
  return opening;
}

function writeRecord(db: IDBDatabase, store: string, key: string, data: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error('Yerel kayıt işlemi tamamlanmadı.'));
    tx.objectStore(store).put(data, key);
  });
}

export async function saveBookFileToIDB(bookId: string, fileBlob: Blob | File, fileName: string, fileType: 'pdf' | 'epub'): Promise<string> {
  const db = await openDB();
  await writeRecord(db, FILES_STORE, bookId, { bookId, blob: fileBlob, fileName, fileType, updatedAt: new Date().toISOString() });
  return URL.createObjectURL(fileBlob);
}

export async function getBookFileFromIDB(bookId: string): Promise<{ objectUrl: string; fileName: string; fileType: 'pdf' | 'epub' } | null> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const transaction = db.transaction(FILES_STORE, 'readonly');
      const store = transaction.objectStore(FILES_STORE);
      const req = store.get(bookId);
      req.onsuccess = () => {
        if (req.result && req.result.blob) {
          const objectUrl = URL.createObjectURL(req.result.blob);
          resolve({
            objectUrl,
            fileName: req.result.fileName,
            fileType: req.result.fileType
          });
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch (err) {
    console.error("IndexedDB Get File Error:", err);
    return null;
  }
}

export async function saveCoverToIDB(bookId: string, coverData: string | Blob): Promise<string> {
  const data = typeof coverData === 'string' ? coverData : await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(coverData);
  });
  const db = await openDB();
  await writeRecord(db, COVERS_STORE, bookId, { bookId, data, updatedAt: new Date().toISOString() });
  return data;
}

export async function getCoverFromIDB(bookId: string): Promise<string | null> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const transaction = db.transaction(COVERS_STORE, 'readonly');
      const store = transaction.objectStore(COVERS_STORE);
      const req = store.get(bookId);
      req.onsuccess = async () => {
        if (req.result && req.result.data) {
          if (typeof req.result.data === 'string') {
            resolve(req.result.data);
          } else if (req.result.data instanceof Blob) {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(req.result.data);
          } else {
            resolve(null);
          }
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch (err) {
    console.error("IndexedDB Get Cover Error:", err);
    return null;
  }
}

export async function saveAppDataToIDB(key: string, data: any): Promise<void> {
  try {
    const db = await openDB();
    await writeRecord(db, 'dataBackup', key, data);
  } catch (err) {
    console.error("IndexedDB Save App Data Error:", err);
  }
}

export async function getAppDataFromIDB(key: string): Promise<any | null> {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const transaction = db.transaction('dataBackup', 'readonly');
      const store = transaction.objectStore('dataBackup');
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch (err) {
    console.error("IndexedDB Get App Data Error:", err);
    return null;
  }
}

export async function deleteBookFileFromIDB(bookId: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(FILES_STORE, 'readwrite');
      tx.objectStore(FILES_STORE).delete(bookId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn("IndexedDB Delete Book File Error:", err);
  }
}

export async function deleteCoverFromIDB(bookId: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(COVERS_STORE, 'readwrite');
      tx.objectStore(COVERS_STORE).delete(bookId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn("IndexedDB Delete Cover Error:", err);
  }
}

export async function deleteBookDataFromIDB(bookId: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([FILES_STORE, COVERS_STORE], 'readwrite');
      tx.objectStore(FILES_STORE).delete(bookId);
      tx.objectStore(COVERS_STORE).delete(bookId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn("IndexedDB Delete Book Data Error:", err);
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage) {
      if (typeof navigator.storage.persisted === 'function') {
        const already = await navigator.storage.persisted();
        if (already) return true;
      }
      if (typeof navigator.storage.persist === 'function') {
        return await navigator.storage.persist();
      }
    }
  } catch (err) {
    console.warn('Persistent storage request warning:', err);
  }
  return false;
}


export interface PortableMediaRecord {
  bookId: string;
  file?: { blob: Blob; fileName: string; fileType: 'pdf' | 'epub' };
  cover?: string;
  coverBlob?: Blob;
}

// Reads raw attachments without converting them into temporary object URLs.
export async function readPortableMedia(ids: string[]): Promise<Map<string, PortableMediaRecord>> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([FILES_STORE, COVERS_STORE], 'readonly');
    const files = tx.objectStore(FILES_STORE);
    const covers = tx.objectStore(COVERS_STORE);
    const media = new Map<string, PortableMediaRecord>();
    tx.onabort = () => reject(tx.error ?? new Error('Kitap dosyaları okunamadı.'));
    tx.oncomplete = () => resolve(media);
    for (const bookId of new Set(ids)) {
      const file = files.get(bookId);
      const cover = covers.get(bookId);
      const item: PortableMediaRecord = { bookId };
      media.set(bookId, item);
      file.onsuccess = () => {
        const value = file.result;
        if (value?.blob instanceof Blob && value.blob.size > 0 &&
            typeof value.fileName === 'string' && ['pdf', 'epub'].includes(value.fileType)) {
          item.file = { blob: value.blob, fileName: value.fileName, fileType: value.fileType };
        }
      };
      cover.onsuccess = () => {
        const value = cover.result?.data;
        if (typeof value === 'string') item.cover = value;
        else if (value instanceof Blob) item.coverBlob = value;
      };
    }
  });
}

// New files + metadata commit together. An existing file is never overwritten,
// including if another tab wrote it after the restore was previewed.
export async function commitPortableRestore(
  expected: Record<string, unknown>,
  snapshots: Record<string, unknown>,
  media: PortableMediaRecord[]
): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([FILES_STORE, COVERS_STORE, 'dataBackup'], 'readwrite');
    const data = tx.objectStore('dataBackup');
    const files = tx.objectStore(FILES_STORE);
    const covers = tx.objectStore(COVERS_STORE);
    let failure: Error | undefined;
    tx.onabort = () => reject(failure ?? tx.error ?? new Error('Cihaz yedeği kaydedilemedi.'));
    tx.oncomplete = () => resolve();
    let pending = Object.keys(expected).length;
    for (const [key, previous] of Object.entries(expected)) {
      const check = data.get(key);
      check.onsuccess = () => {
        if (JSON.stringify(check.result ?? null) !== JSON.stringify(previous)) {
          failure = new Error('Kitaplık değişti. Tekrar deneyin.');
          tx.abort();
          return;
        }
        if (--pending > 0) return;
        try {
          for (const [key, value] of Object.entries(snapshots)) data.put(value, key);
          const updatedAt = new Date().toISOString();
          for (const item of media) {
            if (item.file) files.add({ bookId: item.bookId, ...item.file, updatedAt }, item.bookId);
            if (item.cover) {
              const coverCheck = covers.get(item.bookId);
              coverCheck.onsuccess = () => {
                const existing = coverCheck.result?.data;
                if (existing instanceof Blob || (typeof existing === 'string' && existing.startsWith('data:image/'))) {
                  failure = new Error('Kitap kapağı değişti. Tekrar deneyin.');
                  tx.abort();
                  return;
                }
                covers.put({ bookId: item.bookId, data: item.cover, updatedAt }, item.bookId);
              };
            }
          }
        } catch {
          tx.abort();
        }
      };
    }
  });
}
