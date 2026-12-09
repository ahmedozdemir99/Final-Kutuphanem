import { auth } from './firebase';

export async function ownerApiFetch(path: string, init?: RequestInit): Promise<Response> {
  const url = new URL(path, window.location.origin);
  if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) {
    throw new Error('Geçersiz kütüphane API adresi.');
  }
  const user = auth.currentUser;
  if (!user || user.isAnonymous) throw new Error('Google ile giriş yapmalısınız.');
  const token = await user.getIdToken();
  if (auth.currentUser !== user) throw new Error('Oturum değişti. Lütfen tekrar dene.');
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${token}`);
  return fetch(url, { ...init, headers, redirect: 'error', cache: 'no-store' });
}
