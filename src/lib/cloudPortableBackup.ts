import { Bytes, doc, getDocFromServer, runTransaction, type DocumentData, type Firestore } from 'firebase/firestore';

export const CLOUD_ARCHIVE_MIB = 128;
export const CLOUD_ARCHIVE_MAX = CLOUD_ARCHIVE_MIB * 1024 * 1024;
export const CLOUD_CHUNK_BYTES = 256 * 1024;
const MAX_CHUNKS = CLOUD_ARCHIVE_MAX / CLOUD_CHUNK_BYTES;
const BATCH = 10;
const LEASE_MS = 10 * 60 * 1000;

type Slot = { id: string; chunks: number };
type MediaSummary = { files: number; covers: number };
type Manifest = Slot & { size: number; sha256: string; createdAt: number; media?: MediaSummary };
type Pending = Slot & { until: number };
type Index = { v: 1; active: Manifest | null; pending: Pending | null; garbage: Slot | null };

export interface ArchiveStore {
  readIndex(): Promise<unknown>;
  transact(update: (value: unknown) => Index, chunks?: { id: string; start: number; bytes: Uint8Array[] }): Promise<void>;
  readChunk(id: string, index: number): Promise<Uint8Array | null>;
  deleteChunks(id: string, start: number, end: number): Promise<void>;
}

const empty = (): Index => ({ v: 1, active: null, pending: null, garbage: null });
const invalid = () => new Error('Bulut yedeğinin bilgileri geçersiz. Cihazdaki kitaplık değiştirilmedi.');
const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const positive = (x: unknown, max: number): x is number => typeof x === 'number' && Number.isSafeInteger(x) && x > 0 && x <= max;
const slot = (x: unknown): x is Slot & Record<string, unknown> =>
  record(x) && typeof x.id === 'string' && /^archive_[a-f0-9-]{36}$/.test(x.id) && positive(x.chunks, MAX_CHUNKS);
const mediaSummary = (x: unknown): x is MediaSummary => record(x) &&
  [x.files, x.covers].every(v => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= 12000);
const manifest = (x: unknown): x is Manifest =>
  record(x) && slot(x) && positive(x.size, CLOUD_ARCHIVE_MAX) && x.chunks === Math.ceil(x.size / CLOUD_CHUNK_BYTES)
  && typeof x.sha256 === 'string' && /^[a-f0-9]{64}$/.test(x.sha256) && positive(x.createdAt, Number.MAX_SAFE_INTEGER)
  && (x.media === undefined || mediaSummary(x.media));
const pending = (x: unknown): x is Pending => record(x) && slot(x) && positive(x.until, Number.MAX_SAFE_INTEGER);
function decode(x: unknown): Index {
  if (x === undefined) return empty();
  if (!record(x) || x.v !== 1 || !(x.active === null || manifest(x.active))
    || !(x.pending === null || pending(x.pending)) || !(x.garbage === null || slot(x.garbage))) throw invalid();
  const ids = [x.active?.id, x.pending?.id, x.garbage?.id].filter(Boolean);
  if (new Set(ids).size !== ids.length || (x.pending && x.garbage)) throw invalid();
  return { v: 1, active: x.active, pending: x.pending, garbage: x.garbage };
}

async function digest(data: ArrayBuffer) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(n => n.toString(16).padStart(2, '0')).join('');
}

export function firebaseArchiveStore(db: Firestore, uid: string): ArchiveStore {
  const index = doc(db, 'users', uid, 'portableMedia', 'current');
  const chunk = (id: string, n: number) => doc(db, 'users', uid, 'portableMedia', id, 'chunks', String(n));
  return {
    readIndex: async () => (await getDocFromServer(index)).data(),
    transact: async (update, group) => {
      await runTransaction(db, async tx => {
        const next = update((await tx.get(index)).data());
        tx.set(index, next as DocumentData);
        group?.bytes.forEach((data, offset) => tx.set(chunk(group.id, group.start + offset), { data: Bytes.fromUint8Array(data) }));
      });
    },
    readChunk: async (id, n) => {
      const value: unknown = (await getDocFromServer(chunk(id, n))).data()?.data;
      return value instanceof Bytes ? value.toUint8Array() : null;
    },
    deleteChunks: async (id, start, end) => {
      await runTransaction(db, async tx => {
        const state = decode((await tx.get(index)).data());
        if (state.garbage?.id !== id) return;
        for (let i = start; i < end; i++) tx.delete(chunk(id, i));
      });
    }
  };
}

async function cleanGarbage(store: ArchiveStore, item: Slot) {
  // An ID is globally unique and never reused, so a concurrent clean can only delete the same unreachable chunks.
  for (let i = 0; i < item.chunks; i += BATCH) {
    await store.deleteChunks(item.id, i, Math.min(i + BATCH, item.chunks));
  }
  await store.transact(value => {
    const idx = decode(value);
    return idx.garbage?.id === item.id ? { ...idx, garbage: null } : idx;
  });
}

const busy = () => new Error('Başka bir bulut yedekleme işlemi devam ediyor. Biraz sonra tekrar dene.');

export async function saveCloudPortableBackup(store: ArchiveStore, zip: Blob, onProgress?: (completed: number, total: number) => void, media?: MediaSummary) {
  if (!zip.size || zip.size > CLOUD_ARCHIVE_MAX) {
    throw new Error('Bulut yedeği en fazla '+ CLOUD_ARCHIVE_MIB +' MiB olabilir. Daha büyük bir arşiv için JSON yedeği altındaki ZIP seçeneğini kullan.');
  }
  const bytes = await zip.arrayBuffer();
  const createdAt = Date.now();
  const id = 'archive_' + crypto.randomUUID();
  const chunks = Math.ceil(bytes.byteLength / CLOUD_CHUNK_BYTES);
  if (media !== undefined && !mediaSummary(media)) throw invalid();
  const next: Manifest = { id, size: bytes.byteLength, chunks, sha256: await digest(bytes), createdAt, ...(media && { media }) };

  // Reap abandoned uploads before accepting another; failed cleanup cannot accumulate new generations.
  await store.transact(value => {
    const idx = decode(value);
    if (idx.pending) {
      if (idx.pending.until > Date.now()) throw busy();
      return { ...idx, pending: null, garbage: { id: idx.pending.id, chunks: idx.pending.chunks } };
    }
    return idx;
  });
  const garbage = decode(await store.readIndex()).garbage;
  if (garbage) await cleanGarbage(store, garbage);

  try {
    await store.transact(value => {
      const idx = decode(value);
      if (idx.pending || idx.garbage) throw busy();
      if (idx.active?.media && media && (media.files < idx.active.media.files || media.covers < idx.active.media.covers)) {
        throw new Error('Bu cihazda önceki yedekten daha az e-kitap veya kapak var. Eski yedek korundu; önce bulut yedeğini bu cihazla birleştir.');
      }
      return { ...idx, pending: { id, chunks, until: Date.now() + LEASE_MS } };
    });
    for (let i = 0; i < chunks; i += BATCH) {
      const group: Uint8Array[] = [];
      for (let n = i; n < Math.min(i + BATCH, chunks); n++) {
        group.push(new Uint8Array(bytes, n * CLOUD_CHUNK_BYTES, Math.min(CLOUD_CHUNK_BYTES, bytes.byteLength - n * CLOUD_CHUNK_BYTES)));
      }
      // Every write is tied to the current staging lease; expired/stolen writers cannot recreate deleted chunks.
      await store.transact(value => {
        const idx = decode(value);
        if (idx.pending?.id !== id || idx.pending.until <= Date.now()) throw busy();
        return { ...idx, pending: { ...idx.pending, until: Date.now() + LEASE_MS } };
      }, { id, start: i, bytes: group });
      onProgress?.(Math.min(i + BATCH, chunks), chunks);
    }
    await store.transact(value => {
      const idx = decode(value);
      if (idx.pending?.id !== id || idx.pending.until <= Date.now()) throw busy();
      return { v: 1, active: next, pending: null, garbage: idx.active ? { id: idx.active.id, chunks: idx.active.chunks } : null };
    });
  } catch (err) {
    // If a network error hid an already committed pointer, this ID must not be reclaimed.
    try {
      await store.transact(value => {
        const idx = decode(value);
        return idx.pending?.id === id ? { ...idx, pending: null, garbage: { id, chunks } } : idx;
      });
    } catch { /* Keep pending pointer so a later upload can reclaim it. */ }
    const observed = await store.readIndex().then(decode).catch(() => undefined);
    if (observed?.garbage?.id === id) await cleanGarbage(store, observed.garbage).catch(() => undefined);
    if (observed?.active?.id !== id) throw err;
  }

  try {
    const previous = decode(await store.readIndex()).garbage;
    if (previous) await cleanGarbage(store, previous);
    return { createdAt, cleanupPending: false };
  } catch {
    // Commit is already confirmed. The old snapshot is unreachable and will be reclaimed before the next upload.
    return { createdAt, cleanupPending: true };
  }
}

async function readArchive(store: ArchiveStore, active: Manifest, onProgress?: (completed: number, total: number) => void) {
  const data = new ArrayBuffer(active.size);
  const output = new Uint8Array(data);
  for (let i = 0; i < active.chunks; i += BATCH) {
    const end = Math.min(i + BATCH, active.chunks);
    const chunks = await Promise.all(Array.from({ length: end - i }, (_, k) => store.readChunk(active.id, i + k)));
    chunks.forEach((piece, k) => {
      const offset = (i + k) * CLOUD_CHUNK_BYTES;
      if (!piece || piece.length !== Math.min(CLOUD_CHUNK_BYTES, output.length - offset)) throw invalid();
      output.set(piece, offset);
    });
    onProgress?.(end, active.chunks);
  }
  if (await digest(data) !== active.sha256) throw invalid();
  return { blob: new Blob([data], { type: 'application/zip' }), createdAt: active.createdAt };
}

export async function loadCloudPortableBackup(store: ArchiveStore, onProgress?: (completed: number, total: number) => void) {
  const first = decode(await store.readIndex()).active;
  if (!first) throw new Error('Bu hesapta henüz bulut yedeği yok.');
  try { return await readArchive(store, first, onProgress); }
  catch (err) {
    const latest = decode(await store.readIndex()).active;
    if (!latest || latest.id === first.id) throw err;
    // A newer committed backup can retire the preceding one while a second tab is reading it.
    return readArchive(store, latest, onProgress);
  }
}
