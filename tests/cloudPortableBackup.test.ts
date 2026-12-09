import assert from 'node:assert/strict';
import test from 'node:test';
import { CLOUD_ARCHIVE_MAX, CLOUD_CHUNK_BYTES, loadCloudPortableBackup, saveCloudPortableBackup, type ArchiveStore } from '../src/lib/cloudPortableBackup';

type State = ReturnType<Parameters<ArchiveStore['transact']>[0]>;
class MemoryStore implements ArchiveStore {
  index: State | undefined;
  data = new Map<string, Uint8Array>();
  stagedGroups = 0;
  failAt = 0;
  failCleanup = false;
  loseCommitReply = false;
  maxWrites = 0;
  maxReads = 0;
  inFlightReads = 0;
  readIndex = async () => structuredClone(this.index);
  transact: ArchiveStore['transact'] = async (apply, group) => {
    const next = apply(structuredClone(this.index));
    const replaces = next.active?.id && next.active?.id !== this.index?.active?.id;
    if (group) {
      this.stagedGroups++;
      if (this.failAt === this.stagedGroups) throw new Error('network cut');
      this.maxWrites = Math.max(this.maxWrites, group.bytes.length);
      group.bytes.forEach((data, n) => {
        assert.ok(data.length <= CLOUD_CHUNK_BYTES);
        this.data.set(group.id+':'+(group.start+n), new Uint8Array(data));
      });
    }
    this.index = structuredClone(next);
    if (replaces && this.loseCommitReply) throw new Error('lost acknowledgement');
  };
  readChunk: ArchiveStore['readChunk'] = async (id, index) => {
    this.inFlightReads++;
    this.maxReads = Math.max(this.maxReads, this.inFlightReads);
    await Promise.resolve();
    this.inFlightReads--;
    return this.data.get(id+':'+index) ?? null;
  };
  deleteChunks: ArchiveStore['deleteChunks'] = async (id, start, end) => {
    if (this.failCleanup) throw new Error('quota exhausted');
    assert.notEqual(this.index?.active?.id, id);
    assert.equal(this.index?.garbage?.id, id);
    for (let i = start; i < end; i++) this.data.delete(id+':'+i);
  };
}
const blob = (s:string) => new Blob([s]);
const read = async (repo:MemoryStore) => (await loadCloudPortableBackup(repo)).blob.text();

test('round-trips all chunks, bounds concurrency and retains only newest confirmed archive', async () => {
  const repo = new MemoryStore();
  const source = 'A'.repeat(CLOUD_CHUNK_BYTES * 12)+'tail';
  await saveCloudPortableBackup(repo, blob(source));
  assert.equal(await read(repo), source);
  assert.equal(repo.data.size, 13);
  assert.equal(repo.maxWrites, 10);
  assert.equal(repo.maxReads, 10);
  const newer = await saveCloudPortableBackup(repo, blob('new'));
  assert.equal(newer.cleanupPending, false);
  assert.equal(await read(repo), 'new');
  assert.equal(repo.data.size, 1);
});

test('mid-upload failure leaves previous confirmed archive readable and cleans staged chunks', async () => {
  const repo = new MemoryStore();
  await saveCloudPortableBackup(repo, blob('last good copy'));
  repo.failAt = 3;
  await assert.rejects(saveCloudPortableBackup(repo, blob('X'.repeat(CLOUD_CHUNK_BYTES * 10 + 1))), /network cut/);
  assert.equal(await read(repo), 'last good copy');
  assert.equal(repo.data.size, 1);
  assert.equal(repo.index?.pending, null);
});

test('cleanup failure does not invalidate new backup and is reclaimed on later retry', async () => {
  const repo = new MemoryStore();
  await saveCloudPortableBackup(repo, blob('first'));
  repo.failCleanup = true;
  const receipt = await saveCloudPortableBackup(repo, blob('second'));
  assert.equal(receipt.cleanupPending, true);
  await assert.rejects(saveCloudPortableBackup(repo, blob('blocked')), /quota exhausted/);
  assert.equal(await read(repo), 'second');
  assert.equal(repo.data.size, 2);
  repo.failCleanup = false;
  await saveCloudPortableBackup(repo, blob('third'));
  assert.equal(await read(repo), 'third');
  assert.equal(repo.data.size, 1);
});

test('server-confirmed manifest survives a lost response to its commit', async () => {
  const repo = new MemoryStore();
  await saveCloudPortableBackup(repo, blob('first'));
  repo.loseCommitReply = true;
  await saveCloudPortableBackup(repo, blob('second'));
  assert.equal(await read(repo), 'second');
  assert.equal(repo.data.size, 1);
});

test('oversize does not touch cloud; altered bytes and missing chunks fail closed', async () => {
  const repo = new MemoryStore();
  await assert.rejects(saveCloudPortableBackup(repo, { size: CLOUD_ARCHIVE_MAX + 1 } as Blob), /en fazla/);
  assert.equal(repo.index, undefined);
  await saveCloudPortableBackup(repo, blob('first'));
  const id = repo.index!.active!.id;
  repo.data.set(id+':0', new TextEncoder().encode('other'));
  await assert.rejects(loadCloudPortableBackup(repo), /geçersiz/);
  repo.data.delete(id+':0');
  await assert.rejects(loadCloudPortableBackup(repo), /geçersiz/);
});

test('a device with fewer media items cannot overwrite a fuller known backup', async () => {
  const repo = new MemoryStore();
  await saveCloudPortableBackup(repo, blob('full backup'), undefined, { files: 2, covers: 3 });
  await assert.rejects(saveCloudPortableBackup(repo, blob('incomplete'), undefined, { files: 1, covers: 3 }), /Eski yedek korundu/);
  assert.equal(await read(repo), 'full backup');
  assert.equal(repo.index?.pending, null);
  assert.equal(repo.data.size, 1);
});

test('a 40 MiB backup replaces the former backup and round-trips byte-for-byte', async () => {
  const repo = new MemoryStore();
  await saveCloudPortableBackup(repo, blob('previous backup'));
  const prev = repo.index!.active!.id;
  const bytes = new Uint8Array(40 * 1024 * 1024 + 17);
  for (let i = 0; i < bytes.length; i += 8191) bytes[i] = i % 251;
  await saveCloudPortableBackup(repo, new Blob([bytes]));
  assert.equal(repo.data.size, Math.ceil(bytes.length / CLOUD_CHUNK_BYTES));
  assert.ok([...repo.data.keys()].every(key => !key.startsWith(prev + ':')));
  const restored = await loadCloudPortableBackup(repo);
  assert.deepEqual(new Uint8Array(await restored.blob.arrayBuffer()), bytes);
});
