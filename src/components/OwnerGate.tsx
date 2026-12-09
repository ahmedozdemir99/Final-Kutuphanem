import React from 'react';
import { onIdTokenChanged } from 'firebase/auth';
import { auth, loginWithGoogle, logoutUser } from '../lib/firebase';
import { isOwnerClaims, matchesOwnerEmail } from '../lib/ownerAccess';

const offlineOwnerKey = 'dk_confirmed_google_owner_v1';

function offlineOwnerUid() {
  try { return localStorage.getItem(offlineOwnerKey); } catch { return null; }
}

function rememberOfflineOwner(uid: string) {
  try { localStorage.setItem(offlineOwnerKey, uid); } catch { /* private browsing */ }
}

function forgetOfflineOwner() {
  try { localStorage.removeItem(offlineOwnerKey); } catch { /* private browsing */ }
}

type GateState = { status: 'loading' | 'signed-out' | 'denied' | 'unavailable' }
  | { status: 'owner'; uid: string };

export function OwnerGate({ children }: { children: React.ReactNode }) {
  const [gate, setGate] = React.useState<GateState>({ status: 'loading' });
  const [pending, setPending] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const [retry, setRetry] = React.useState(0);
  React.useEffect(() => {
    let generation = 0;
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      const attempt = ++generation;
      if (!user) {
        forgetOfflineOwner();
        setGate({ status: 'signed-out' });
        return;
      }
      if (user.isAnonymous) {
        forgetOfflineOwner();
        setGate({ status: 'denied' });
        return;
      }
      setGate(old => old.status === 'owner' && old.uid === user.uid ? old : { status: 'loading' });
      let result: GateState;
      try {
        const token = await user.getIdTokenResult();
        const owner = await isOwnerClaims(token.signInProvider, token.claims.email_verified, token.claims.email);
        result = owner ? { status: 'owner', uid: user.uid } : { status: 'denied' };
      } catch {
        // Only a previously verified Google owner on this device can open its local library offline.
        // Firebase and the server never accept this local marker as authentication.
        const cachedOwner = !navigator.onLine && offlineOwnerUid() === user.uid && user.emailVerified &&
          user.providerData.some(provider => provider.providerId === 'google.com') &&
          await matchesOwnerEmail(user.email).catch(() => false);
        result = cachedOwner ? { status: 'owner', uid: user.uid } : { status: 'unavailable' };
      }
      if (attempt !== generation) return;
      if (result.status === 'owner') rememberOfflineOwner(user.uid);
      if (result.status === 'denied') forgetOfflineOwner();
      setGate(result);
    });
    return () => { generation++; unsubscribe(); };
  }, [retry]);

  if (gate.status === 'owner' && auth.currentUser?.uid === gate.uid) {
    return <React.Fragment key={gate.uid}>{children}</React.Fragment>;
  }

  async function signIn() {
    setPending(true);
    setMessage('');
    try {
      await loginWithGoogle();
    } catch (error) {
      const code = (error as { code?: string })?.code;
      setMessage(code === 'auth/popup-closed-by-user' ? 'Giriş penceresi kapatıldı.'
        : code === 'auth/popup-blocked' ? 'Tarayıcı giriş penceresini engelledi. Açılır pencerelere izin verip tekrar dene.'
        : !navigator.onLine ? 'Google ile giriş için internet bağlantısı gerekiyor.'
        : 'Google ile giriş tamamlanamadı. Tekrar dene.');
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-[#F8F5EF] p-6 text-slate-800">
      <section className="w-full max-w-sm rounded-3xl border border-[#B79A63]/30 bg-white p-6 text-center shadow-lg">
        <img src="/icon-192.png" alt="" className="mx-auto h-14 w-14 rounded-xl" width={56} height={56} />
        <h1 className="mt-4 font-serif-title text-2xl font-bold text-[#742C3C]">Dijital Kütüphanem</h1>
        <p aria-live="polite" className="mt-3 text-sm leading-relaxed">
          {gate.status === 'loading' ? 'Oturum kontrol ediliyor…'
            : gate.status === 'denied' ? 'Bu Google hesabı kütüphaneye erişemez.'
            : gate.status === 'unavailable' ? 'Oturum doğrulanamadı. İnternete bağlanıp tekrar dene.'
            : 'Bu kütüphane özeldir. Devam etmek için yetkili Google hesabıyla giriş yap.'}
        </p>
        {message && <p role="alert" className="mt-3 text-sm text-[#742C3C]">{message}</p>}
        {gate.status !== 'loading' && (
          <button type="button" disabled={pending} onClick={signIn}
            className="mt-5 min-h-11 w-full rounded-xl bg-[#742C3C] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
            {pending ? 'Google açılıyor…' : auth.currentUser ? 'Başka bir Google hesabıyla giriş yap' : 'Google ile giriş yap'}
          </button>
        )}
        {gate.status === 'unavailable' && (
          <button type="button" className="mt-3 min-h-11 text-sm underline" onClick={() => setRetry(r => r + 1)}>
            Oturumu tekrar doğrula
          </button>
        )}
        {gate.status !== 'loading' && auth.currentUser && (
          <button type="button" className="mt-3 block min-h-11 w-full text-sm underline" onClick={() => {
            forgetOfflineOwner();
            void logoutUser();
          }}>
            Oturumu kapat
          </button>
        )}
      </section>
    </main>
  );
}
