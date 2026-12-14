import { lookup } from 'node:dns/promises';
import net from 'node:net';
import { resolveCoverImageSource } from '../src/lib/coverImageSource.ts';

const MAX_COVER_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

function isDisallowedIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) {
    const [a, b] = ip.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (family === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('::ffff:')) {
      return isDisallowedIp(lower.slice(7));
    }
    if (/^(?:fc|fd|fe[89ab]|ff)/.test(lower)) return true;
    return false;
  }
  return true;
}

export async function isSafePublicHttpsUrl(rawUrl: string): Promise<URL | null> {
  if (!rawUrl || rawUrl.length > 4000) return null;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port) {
    return null;
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    return null;
  }
  if (net.isIP(hostname)) {
    return isDisallowedIp(hostname) ? null : parsed;
  }
  try {
    const records = await lookup(hostname, { all: true });
    if (!records.length || records.some((entry) => isDisallowedIp(entry.address))) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function matchesImageMagic(bytes: Uint8Array, mime: string): boolean {
  const starts = (...values: number[]) => bytes.length >= values.length && values.every((v, i) => bytes[i] === v);
  if (mime === 'image/png') return starts(137, 80, 78, 71, 13, 10, 26, 10);
  if (mime === 'image/jpeg') return starts(255, 216, 255);
  if (mime === 'image/gif') return starts(71, 73, 70, 56);
  if (mime === 'image/webp') {
    return bytes.length >= 12 && starts(82, 73, 70, 70) && bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80;
  }
  return false;
}

export async function downloadBackupCover(rawUrl: string): Promise<{ mime: string; bytes: Buffer } | null> {
  let current = await isSafePublicHttpsUrl(resolveCoverImageSource(rawUrl) || rawUrl);
  if (!current) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    let response: Response | null = null;
    for (let hop = 0; hop < 3; hop++) {
      const resp = await fetch(current.href, {
        signal: controller.signal,
        redirect: 'manual',
        headers: {
          'User-Agent': 'DijitalKutuphanemCoverFetcher/1.0',
          Accept: 'image/png,image/jpeg,image/webp,image/gif,*/*;q=0.8'
        }
      });

      if (resp.status >= 300 && resp.status < 400) {
        await resp.body?.cancel().catch(() => {});
        const location = resp.headers.get('location');
        if (!location) return null;
        const resolved = new URL(location, current).href;
        current = await isSafePublicHttpsUrl(resolved);
        if (!current) return null;
        continue;
      }

      response = resp;
      break;
    }

    if (!response || !response.ok || !response.body) return null;

    const mime = (response.headers.get('content-type') || '').split(';', 1)[0].trim().toLowerCase();
    const contentLength = Number(response.headers.get('content-length'));
    if (!ALLOWED_IMAGE_MIMES.has(mime) || (Number.isFinite(contentLength) && contentLength > MAX_COVER_BYTES)) {
      await response.body.cancel().catch(() => {});
      return null;
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > MAX_COVER_BYTES) {
          await reader.cancel().catch(() => {});
          return null;
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    const bytes = Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)), total);
    if (bytes.length < 32 || !matchesImageMagic(bytes, mime)) return null;
    return { mime, bytes };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
