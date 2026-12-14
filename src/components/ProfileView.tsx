import { CloudPortableBackupPanel } from './CloudPortableBackupPanel';
import { PortableBackupPanel } from './PortableBackupPanel';
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, ShieldCheck, CheckCircle2, AlertCircle, LogIn, LogOut, ChevronDown, ChevronUp, Edit3 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { loginWithGoogle, logoutUser, auth } from '../lib/firebase';
import { AVAILABLE_BADGES } from '../data/badgeData';

export const ProfileView: React.FC = () => {
  const { 
    userProfile, 
    setUserProfile, 
    syncAllDataToCloud,
    userBooks
  } = useApp();

  const [openSection, setOpenSection] = useState<'info' | 'sync' | null>('info');
  const [authErrorMsg, setAuthErrorMsg] = useState<string | null>(null);
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [tempDisplayName, setTempDisplayName] = useState<string>(userProfile.displayName || 'Okur');
  const [tempEmail, setTempEmail] = useState<string>(userProfile.email || 'okur@dijitalkutuphanem.org');

  const currentUser = auth.currentUser;
  const isGoogleLinked = !!(currentUser && !currentUser.isAnonymous);

  const handleSaveLocalProfile = () => {
    setUserProfile(prev => ({
      ...prev,
      displayName: tempDisplayName.trim() || 'Okur',
      email: tempEmail.trim() || 'okur@dijitalkutuphanem.org'
    }));
    setIsEditingName(false);
  };

  const handleGoogleAuth = async () => {
    setAuthErrorMsg(null);

    try {
      if (isGoogleLinked) {
        await logoutUser();
      } else {
        const user = await loginWithGoogle();
        if (user && !user.isAnonymous) {
          setUserProfile(prev => ({
            ...prev,
            displayName: user.displayName || prev.displayName || 'Bulut Okuru',
            email: user.email || prev.email || 'okur@dijitalkutuphanem.org',
            photoURL: user.photoURL || undefined
          }));
          const syncRes = await syncAllDataToCloud(undefined, true);
          if (syncRes.success) {
            setAuthErrorMsg(null);
          } else {
            setAuthErrorMsg(syncRes.message);
          }
        } else {
          setAuthErrorMsg('Google giriş penceresi açılamadı veya iptal edildi. Uygulama içinden açtıysanız sağ üstten Google Chrome ile açıp tekrar deneyin.');
        }
      }
    } catch (err: any) {
      console.info("Auth info:", err?.message || err);
      setAuthErrorMsg(err?.message || "Giriş yapılırken bir hata oluştu.");
    }
  };

  return (
    <div className="min-w-0 space-y-4 pb-12 sm:space-y-6" aria-label="Kütüphane profili">
      {/* Profile Header */}
      <div className="dk-color-hero space-y-3 rounded-2xl border border-[#A78254]/30 bg-[#FCF6EC] p-3 sm:space-y-4 sm:p-5 dark:border-[#B79A63]/25 dark:bg-[#2A2023] flex flex-col items-stretch gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
            <div className="size-12 sm:size-16 rounded-xl bg-[#742C3C] text-[#B79A63] font-serif-title font-bold text-2xl flex items-center justify-center border border-[#B79A63]/35 shadow-sm overflow-hidden shrink-0">
              {currentUser?.photoURL ? (
                <img src={currentUser.photoURL} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                userProfile.displayName.charAt(0).toUpperCase()
              )}
            </div>

            {/* Badge Display next to photo */}
            <div className="flex gap-2">
                <AnimatePresence>
                    {userProfile.badges?.map(badgeId => {
                        const badge = AVAILABLE_BADGES.find(b => b.id === badgeId);
                        if (!badge) return null;
                        return (
                          <motion.div 
                            key={badge.id}
                            initial={{ scale: 0, rotate: -45 }}
                            animate={{ scale: 1, rotate: 0 }}
                            exit={{ scale: 0 }}
                            className="bg-[#B79A63] text-white p-2 rounded-full shadow-lg text-lg"
                            title={`${badge.name}: ${badge.description}`}
                          >
                            {badge.icon}
                          </motion.div>
                        );
                    })}
                </AnimatePresence>
            </div>
        </div>

        <div className="min-w-0 flex-1 text-left space-y-1">
          {isEditingName ? (
            <div className="space-y-2 max-w-xs">
              <input 
                type="text" 
                value={tempDisplayName} 
                onChange={(e) => setTempDisplayName(e.target.value)} 
                placeholder="Adınız veya Unvanınız"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-[#2A2A2A] text-slate-800 dark:text-slate-100 font-bold"
              />
              <input 
                type="email" 
                value={tempEmail} 
                onChange={(e) => setTempEmail(e.target.value)} 
                placeholder="E-posta Adresiniz"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-[#2A2A2A] text-slate-800 dark:text-slate-100"
              />
              <div className="flex gap-2">
                <button 
                  onClick={handleSaveLocalProfile}
                  className="px-3 py-1 bg-[#742C3C] text-white text-[11px] font-bold rounded-md hover:bg-[#5a222f] transition-colors"
                >
                  Kaydet
                </button>
                <button 
                  onClick={() => setIsEditingName(false)}
                  className="px-3 py-1 bg-gray-200 dark:bg-gray-700 text-slate-700 dark:text-slate-300 text-[11px] rounded-md"
                >
                  İptal
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h1 className="font-serif-title text-[1.7rem] font-bold leading-tight tracking-[-0.035em] text-[#6B2735] dark:text-[#F2DDBB] sm:text-4xl [overflow-wrap:anywhere]">
                  {currentUser?.displayName || userProfile.displayName}
                </h1>
                {!isGoogleLinked && (
                  <button 
                    onClick={() => {
                      setTempDisplayName(userProfile.displayName || '');
                      setTempEmail(userProfile.email || '');
                      setIsEditingName(true);
                    }}
                    className="p-1 hover:bg-black/5 dark:hover:bg-white/5 rounded-md text-[#78635A] hover:text-[#742C3C] dark:text-[#BBA798] dark:hover:text-[#E6CA9C] transition-colors"
                    title="Profil İsmini Düzenle"
                    aria-label="Profil ismini düzenle"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-xs text-[#78635A] dark:text-[#BBA798] [overflow-wrap:anywhere]">
                {currentUser?.email || userProfile.email} ·{' '}
                <span className={isGoogleLinked ? 'font-semibold text-emerald-700 dark:text-emerald-400' : 'font-semibold text-[#9A713C] dark:text-[#E6CA9C]'}>
                  {isGoogleLinked ? 'Google Bulut Bağlı' : 'Yerel Cihaz Hesabı'}
                </span>
              </p>
              <p className="text-[11px] tabular-nums text-[#78635A] dark:text-[#BBA798]">Kütüphanedeki Toplam Eser: {userBooks.length} Kitap</p>
            </>
          )}
        </div>

        <button
          onClick={handleGoogleAuth}
          className="inline-flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-[#6B2735] px-3 py-2 text-center text-xs font-semibold text-white hover:bg-[#54232C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A78254] w-full md:w-auto md:shrink-0"
        >
          {isGoogleLinked ? (
            <>
              <LogOut className="w-4 h-4 text-[#B79A63]" />
              <span>Çıkış Yap</span>
            </>
          ) : (
            <>
              <LogIn className="w-4 h-4 text-[#B79A63]" />
              <span>Google ile Kalıcı Bulut Bağla</span>
            </>
          )}
        </button>
      </div>

      {authErrorMsg && (
        <div className="p-3.5 rounded-2xl bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30 text-xs font-medium flex items-center justify-between gap-2">
          <span>{authErrorMsg}</span>
          <button
            onClick={() => setAuthErrorMsg(null)}
            className="text-[11px] font-bold px-2 py-0.5 rounded hover:bg-black/5"
          >
            Kapat
          </button>
        </div>
      )}

      {/* Accordion 1: Güvenli Çift Yönlü Eşitleme ve Bulut Kalıcılığı */}
      <div className="overflow-hidden rounded-xl border border-[#A78254]/25 bg-[#FFFCF6] dark:border-[#C2A06E]/25 dark:bg-[#221B1D]">
        <button
          onClick={() => setOpenSection(openSection === 'sync' ? null : 'sync')} aria-expanded={openSection === 'sync'}
          className="flex min-h-14 w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-[#742C3C]/5 dark:hover:bg-white/5 sm:px-6"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#B79A63]/20 text-[#9A713C] dark:text-[#E6CA9C]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif-title font-bold text-lg text-[#261E20] dark:text-[#F4E9DD]">
                Yedekleme ve Geri Yükleme
              </h2>
              <p className="text-xs text-[#78635A] dark:text-[#BBA798]">Ücretsiz cihaz (.ZIP/.JSON) ve Google bulut yedeği.</p>
            </div>
          </div>
          {openSection === 'sync' ? <ChevronUp className="w-5 h-5 opacity-60" /> : <ChevronDown className="w-5 h-5 opacity-60" />}
        </button>

        {openSection === 'sync' && (
          <div className="space-y-4 border-t border-[#A78254]/20 p-3 dark:border-[#C2A06E]/20 sm:p-5">
            <PortableBackupPanel />
            <CloudPortableBackupPanel />
          </div>
        )}
      </div>

      {/* Accordion 2: Profil Bilgilerim */}
      <div className="overflow-hidden rounded-xl border border-[#A78254]/25 bg-[#FFFCF6] dark:border-[#C2A06E]/25 dark:bg-[#221B1D]">
        <button
          onClick={() => setOpenSection(openSection === 'info' ? null : 'info')} aria-expanded={openSection === 'info'}
          className="flex min-h-14 w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-[#742C3C]/5 dark:hover:bg-white/5 sm:px-6"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#742C3C]/10 text-[#742C3C] dark:bg-[#E6CA9C]/10 dark:text-[#E6CA9C]">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif-title font-bold text-lg text-[#261E20] dark:text-[#F4E9DD]">
                Profil Bilgilerim ve Okuma Hedeflerim
              </h2>
              <p className="text-xs text-[#78635A] dark:text-[#BBA798]">Kişisel hedefleriniz ve profil bilgileriniz.</p>
            </div>
          </div>
          {openSection === 'info' ? <ChevronUp className="w-5 h-5 opacity-60" /> : <ChevronDown className="w-5 h-5 opacity-60" />}
        </button>

        {openSection === 'info' && (
          <div className="px-3 pb-3 border-t border-[#A78254]/20 dark:border-[#C2A06E]/20 sm:px-5 sm:pb-5 space-y-6 animate-in fade-in duration-200">
            {/* Goal form */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
              <div className="min-w-0 p-3 rounded-xl bg-[#F4ECE0] dark:bg-[#2A2023] space-y-2">
                <label className="block text-xs font-semibold text-[#5E4A45] dark:text-[#D4C3B4]">
                  Toplam Günlük Hedef (Sayfa)
                </label>
                <input 
                  type="number"
                  min={10}
                  max={500}
                  value={userProfile.dailyTargetPages}
                  onChange={e => setUserProfile({ ...userProfile, dailyTargetPages: parseInt(e.target.value, 10) || 40 })}
                  className="min-h-11 w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#742C3C]/20 bg-white/80 text-[#2D2425] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A78254] dark:border-[#B79A63]/30 dark:bg-black/20 dark:text-[#F4E7DC] font-bold text-center tabular-nums"
                />
              </div>

              <div className="min-w-0 p-3 rounded-xl bg-[#F4ECE0] dark:bg-[#2A2023] space-y-2">
                <label className="block text-xs font-semibold text-[#5E4A45] dark:text-[#D4C3B4]">
                  Tek Ciltli Eser Hedefi
                </label>
                <input 
                  type="number"
                  min={5}
                  value={userProfile.singleVolumeTargetPages}
                  onChange={e => setUserProfile({ ...userProfile, singleVolumeTargetPages: parseInt(e.target.value, 10) || 20 })}
                  className="min-h-11 w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#742C3C]/20 bg-white/80 text-[#2D2425] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A78254] dark:border-[#B79A63]/30 dark:bg-black/20 dark:text-[#F4E7DC] font-bold text-center tabular-nums"
                />
              </div>

              <div className="min-w-0 p-3 rounded-xl bg-[#F4ECE0] dark:bg-[#2A2023] space-y-2">
                <label className="block text-xs font-semibold text-[#5E4A45] dark:text-[#D4C3B4]">
                  Çok Ciltli Eser Hedefi
                </label>
                <input 
                  type="number"
                  min={5}
                  value={userProfile.multiVolumeTargetPages}
                  onChange={e => setUserProfile({ ...userProfile, multiVolumeTargetPages: parseInt(e.target.value, 10) || 20 })}
                  className="min-h-11 w-full px-3 py-2 text-base sm:text-sm rounded-lg border border-[#742C3C]/20 bg-white/80 text-[#2D2425] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A78254] dark:border-[#B79A63]/30 dark:bg-black/20 dark:text-[#F4E7DC] font-bold text-center tabular-nums"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Badges Section */}
      <div className="overflow-hidden rounded-xl border border-[#A78254]/25 bg-[#FFFCF6] dark:border-[#C2A06E]/25 dark:bg-[#221B1D]">
        <div className="p-3 sm:p-5">
          <h2 className="font-serif-title font-bold text-lg text-[#742C3C] dark:text-[#E6CA9C] mb-4">
            Kazandığınız Rozetler
          </h2>
          {userProfile.badges && userProfile.badges.length > 0 ? (
            <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-4 md:grid-cols-4">
              {userProfile.badges.map(badgeId => {
                const badge = AVAILABLE_BADGES.find(b => b.id === badgeId);
                if (!badge) return null;
                return (
                  <motion.div 
                    key={badge.id}
                    whileHover={{ scale: 1.05 }}
                    className="min-w-0 p-3 rounded-xl bg-[#F3E8DB] dark:bg-[#33262A] border border-[#B79A63]/30 flex flex-col items-center text-center gap-2"
                  >
                    <span className="text-3xl">{badge.icon}</span>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{badge.name}</p>
                    <p className="text-[10px] text-[#725F55] dark:text-[#C9B8AA]">{badge.description}</p>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-[#725F55] dark:text-[#C9B8AA] italic">Henüz rozet kazanmadınız. Okumaya devam edin!</p>
          )}
        </div>
      </div>
    </div>
  );
};
