import { createPublicKey, verify, type KeyObject } from 'node:crypto';
import type { RequestHandler } from 'express';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import { isOwnerClaims } from '../src/lib/ownerAccess.ts';

const certUrl = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const projectId = firebaseConfig.projectId;
const base64url = /^[A-Za-z0-9_-]+$/;

type Certificates = { keys: Map<string, KeyObject>; expires: number };

export function makeOwnerAuth(fetchCertificates: typeof fetch = fetch): RequestHandler {
  let cache: Certificates | undefined;
  let pending: Promise<Certificates> | undefined;

  function certificates(): Promise<Certificates> {
    if (cache && Date.now() < cache.expires) return Promise.resolve(cache);
    if (!pending) {
      pending = (async () => {
        const response = await fetchCertificates(certUrl, { signal: AbortSignal.timeout(5000) });
        if (!response.ok) throw new Error('Firebase certificate endpoint unavailable');
        const records = await response.json() as Record<string, unknown>;
        const keys = new Map<string, KeyObject>();
        for (const [id, pem] of Object.entries(records)) {
          if (typeof pem === 'string') {
            const key = createPublicKey(pem);
            if (key.asymmetricKeyType === 'rsa') keys.set(id, key);
          }
        }
        if (!keys.size) throw new Error('Firebase certificate response missing signing keys');
        const maxAge = Number(response.headers.get('cache-control')?.match(/\bmax-age=(\d+)/i)?.[1] ?? 0);
        const age = Number(response.headers.get('age') ?? 0);
        cache = { keys, expires: Date.now() + Math.max(0, (maxAge - age) * 1000) };
        return cache;
      })().finally(() => { pending = undefined; });
    }
    return pending;
  }

  return async (req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const bearer = req.get('authorization')?.match(/^Bearer ([^\s,]+)$/i)?.[1];
    const unauthorized = () => res.status(401).json({ error: 'Google ile giriş gerekli.' });
    if (!bearer || bearer.length > 8192) { unauthorized(); return; }
    const parts = bearer.split('.');
    if (parts.length !== 3 || !parts.every(part => base64url.test(part))) { unauthorized(); return; }
    let header: Record<string, unknown>;
    let claims: Record<string, unknown>;
    try {
      header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
      claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    } catch { unauthorized(); return; }

    const now = Math.floor(Date.now() / 1000);
    if (header?.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid ||
        claims?.aud !== projectId || claims.iss !== `https://securetoken.google.com/${projectId}` ||
        typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128 ||
        typeof claims.exp !== 'number' || !Number.isSafeInteger(claims.exp) || claims.exp <= now ||
        typeof claims.iat !== 'number' || !Number.isSafeInteger(claims.iat) || claims.iat > now ||
        typeof claims.auth_time !== 'number' || !Number.isSafeInteger(claims.auth_time) || claims.auth_time > now) {
      unauthorized();
      return;
    }

    let signingKeys: Certificates;
    try {
      signingKeys = await certificates();
    } catch {
      res.status(503).json({ error: 'Google oturumu şu anda doğrulanamadı.' });
      return;
    }
    const key = signingKeys.keys.get(header.kid);
    if (!key || !verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], 'base64url'))) {
      unauthorized();
      return;
    }
    const firebase = claims.firebase as { sign_in_provider?: unknown } | undefined;
    if (!await isOwnerClaims(firebase?.sign_in_provider, claims.email_verified, claims.email)) {
      res.status(403).json({ error: 'Bu hesap kütüphaneye erişemez.' });
      return;
    }
    res.locals.ownerUid = claims.sub;
    next();
  };
}

export const requireLibraryOwner = makeOwnerAuth();
