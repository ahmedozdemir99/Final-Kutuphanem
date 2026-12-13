import { CloudPortableBackupPanel } from './CloudPortableBackupPanel';
import { PortableBackupPanel } from './PortableBackupPanel';
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, ShieldCheck, CheckCircle2, Moon, Sun, AlertCircle, LogIn, LogOut, ChevronDown, ChevronUp, Edit3 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { loginWithGoogle, logoutUser, auth } from '../lib/firebase';
import { AVAILABLE_BADGES } from '../data/badgeData';

export const ProfileView: React.FC = () => {
  const { 
    userProfile, 
    setUserProfile, 
    syncAllDataToCloud,
    userBooks,
    theme,
    toggleTheme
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
    <div className="mx-auto max-w-4xl space-y-4 pb-12 sm:space-y-5" aria-label="Kütüphane profili">
      {/* Profile Header */}
      <div className="rounded-3xl border border-[#A46D57]/20 bg-gradient-to-br from-[#FFF9EF] via-[#F7EDE4] to-[#F2E2DC] p-4 sm:p-7 shadow-sm dark:border-[#B79A63]/25 dark:from-[#302122] dark:via-[#2A1D20] dark:to-[#241B1E] flex flex-col md:flex-row md:justify-between items-stretch md:items-center gap-5">
        <div className="flex items-center gap-4">
            <div className="size-14 sm:size-20 rounded-2xl bg-[#742C3C] text-[#B79A63] font-serif-title font-bold text-2xl flex items-center justify-center border-4 border-[#B79A63]/30 shadow-xl overflow-hidden shrink-0">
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

        <div className="flex-1 text-center md:text-left space-y-1">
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
              <div className="flex items-center justify-center md:justify-start gap-2">
                <h1 className="text-2xl font-serif-title font-bold text-[#742C3C] dark:text-[#B79A63]">
                  {currentUser?.displayName || userProfile.displayName}
                </h1>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  isGoogleLinked ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'
                }`}>
                  {isGoogleLinked ? 'Google Bulut Bağlı' : 'Yerel Cihaz Hesabı'}
                </span>
                {!isGoogleLinked && (
                  <button 
                    onClick={() => {
                      setTempDisplayName(userProfile.displayName || '');
                      setTempEmail(userProfile.email || '');
                      setIsEditingName(true);
                    }}
                    className="p-1 hover:bg-black/5 dark:hover:bg-white/5 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                    title="Profil İsmini Düzenle"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500">{currentUser?.email || userProfile.email}</p>
              <p className="text-[11px] text-slate-400">Kütüphanedeki Toplam Eser: {userBooks.length} Kitap</p>
            </>
          )}
        </div>

        <button
          onClick={handleGoogleAuth}
          className="px-4 py-2.5 rounded-xl bg-[#742C3C] text-white text-xs font-semibold hover:bg-[#4B1E2B] transition-colors flex items-center gap-2 shrink-0 shadow-md"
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
      <div className="overflow-hidden rounded-3xl border border-[#A46D57]/15 bg-[#FFFCF7] shadow-sm dark:border-[#B79A63]/20 dark:bg-[#231D20]">
        <button
          onClick={() => setOpenSection(openSection === 'sync' ? null : 'sync')} aria-expanded={openSection === 'sync'}
          className="flex min-h-18 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#742C3C]/5 dark:hover:bg-white/5 sm:px-6"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#B79A63]/20 text-[#B79A63]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif-title font-bold text-lg text-slate-900 dark:text-slate-100">
                Yedekleme ve Geri Yükleme
              </h2>
              <p className="text-xs text-slate-500">Ücretsiz cihaz (.ZIP/.JSON) ve Google bulut yedeği.</p>
            </div>
          </div>
          {openSection === 'sync' ? <ChevronUp className="w-5 h-5 opacity-60" /> : <ChevronDown className="w-5 h-5 opacity-60" />}
        </button>

        {openSection === 'sync' && (
          <div className="space-y-4 border-t border-black/5 p-4 dark:border-white/5 sm:p-6">
            <PortableBackupPanel />
            <CloudPortableBackupPanel />
          </div>
        )}
      </div>

      {/* Accordion 2: Profil Bilgilerim */}
      <div className="overflow-hidden rounded-3xl border border-[#A46D57]/15 bg-[#FFFCF7] shadow-sm dark:border-[#B79A63]/20 dark:bg-[#231D20]">
        <button
          onClick={() => setOpenSection(openSection === 'info' ? null : 'info')} aria-expanded={openSection === 'info'}
          className="flex min-h-18 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#742C3C]/5 dark:hover:bg-white/5 sm:px-6"
        >
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#742C3C]/10 text-[#742C3C] dark:text-[#B79A63]">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif-title font-bold text-lg text-slate-900 dark:text-slate-100">
                Profil Bilgilerim ve Okuma Hedeflerim
              </h2>
              <p className="text-xs text-slate-500">Kişisel hedefleriniz ve görünüm modları.</p>
            </div>
          </div>
          {openSection === 'info' ? <ChevronUp className="w-5 h-5 opacity-60" /> : <ChevronDown className="w-5 h-5 opacity-60" />}
        </button>

        {openSection === 'info' && (
          <div className="p-6 pt-0 border-t border-black/5 dark:border-white/5 space-y-6 animate-in fade-in duration-200">
            {/* Goal form */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
              <div className="p-4 rounded-2xl bg-[#F8F5EF] dark:bg-[#141414] space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Toplam Günlük Hedef (Sayfa)
                </label>
                <input 
                  type="number"
                  min={10}
                  max={500}
                  value={userProfile.dailyTargetPages}
                  onChange={e => setUserProfile({ ...userProfile, dailyTargetPages: parseInt(e.target.value, 10) || 40 })}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E1E1E] border border-black/10 font-bold text-center"
                />
              </div>

              <div className="p-4 rounded-2xl bg-[#F8F5EF] dark:bg-[#141414] space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tek Ciltli Eser Hedefi
                </label>
                <input 
                  type="number"
                  min={5}
                  value={userProfile.singleVolumeTargetPages}
                  onChange={e => setUserProfile({ ...userProfile, singleVolumeTargetPages: parseInt(e.target.value, 10) || 20 })}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E1E1E] border border-black/10 font-bold text-center"
                />
              </div>

              <div className="p-4 rounded-2xl bg-[#F8F5EF] dark:bg-[#141414] space-y-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Çok Ciltli Eser Hedefi
                </label>
                <input 
                  type="number"
                  min={5}
                  value={userProfile.multiVolumeTargetPages}
                  onChange={e => setUserProfile({ ...userProfile, multiVolumeTargetPages: parseInt(e.target.value, 10) || 20 })}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E1E1E] border border-black/10 font-bold text-center"
                />
              </div>
            </div>

            {/* Gece / Gündüz Modu Toggle */}
            <div className="flex justify-between items-center p-4 rounded-2xl bg-[#F8F5EF] dark:bg-[#141414]">
              <div>
                <h4 className="font-serif-title font-bold text-sm">Gece / Gündüz Görünüm Modu</h4>
                <p className="text-xs text-slate-500">Gözünüzü yormayan aydınlık ve karanlık tema geçişi</p>
              </div>

              <button
                onClick={toggleTheme}
                className={`px-4 py-2.5 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 shadow-md active:scale-95 ${
                  theme === 'dark'
                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 ring-2 ring-amber-300/50'
                    : 'bg-[#742C3C] text-white hover:bg-[#5a222f] ring-2 ring-rose-900/30'
                }`}
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4 fill-current text-slate-950" />
                    <span>Gündüz Modu ☀️</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 fill-current text-[#B79A63]" />
                    <span>Gece Modu 🌙</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Badges Section */}
      <div className="overflow-hidden rounded-3xl border border-[#A46D57]/15 bg-[#FFFCF7] shadow-sm dark:border-[#B79A63]/20 dark:bg-[#231D20]">
        <div className="p-6">
          <h2 className="font-serif-title font-bold text-lg text-slate-900 dark:text-slate-100 mb-4">
            🏆 Kazandığınız Rozetler
          </h2>
          {userProfile.badges && userProfile.badges.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {userProfile.badges.map(badgeId => {
                const badge = AVAILABLE_BADGES.find(b => b.id === badgeId);
                if (!badge) return null;
                return (
                  <motion.div 
                    key={badge.id}
                    whileHover={{ scale: 1.05 }}
                    className="p-4 rounded-2xl bg-[#F8F5EF] dark:bg-[#141414] border border-[#B79A63]/30 flex flex-col items-center text-center gap-2"
                  >
                    <span className="text-3xl">{badge.icon}</span>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{badge.name}</p>
                    <p className="text-[10px] text-slate-500">{badge.description}</p>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500 italic">Henüz rozet kazanmadınız. Okumaya devam edin!</p>
          )}
        </div>
      </div>
    </div>
  );
};
