import { ownerApiFetch } from '../lib/ownerApiFetch';
import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { 
  Sparkles, Send, User, Database, Search, Library, 
  Mic, MicOff, Volume2, Square, Radio, Play, Headphones, AlertCircle, RefreshCw, ExternalLink,
  Sliders, Check, Trash2, Globe
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, query, where, getDocs, addDoc } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { useApp } from '../context/AppContext';
import { FULL_FOUR_YEAR_CURRICULUM } from '../data/catalogData';
import { getFull256PoetryCollection } from '../data/poetryData';
import { buildVectorRAGContext } from '../utils/ragEngine';

import { 
  VOICE_PRESETS, 
  getVoicePreset, 
  speakVoiceText, 
  stopAllSpeech
} from '../lib/speechEngine';

interface Message {
  role: 'user' | 'model';
  text: string;
  ragSummary?: string[];
  sourceUrls?: string[];
  isFallback?: boolean;
  createdAt?: string;
}

type ChatMode = 'deep' | 'balanced' | 'source';

const INITIAL_GREETING_MESSAGE: Message = {
  role: 'model',
  text: `Selâmün Aleyküm! 🐿️ Ben ilim, edebiyat ve tefekkür yoldaşın **Robi**'yim! Önceki sohbetlerimizden ilgi alanlarını hatırlıyor; 12 ana kategoriden 256 şiirlik antolojiye, klasik müfredattan Google kitap ve bilgi veritabanına kadar geniş bir ufuktan besleniyorum. Bugün hangi düşünceyi, kitabı veya mısrayı birlikte derinleştirelim?`
};

// Metni Türkçe seslendirme için estetik, akıcı ve doğal telaffuza dönüştüren temizleme fonksiyonu
function cleanTextForSpeech(text: string): string {
  if (!text) return '';
  return text
    // Markdown başlıklarını ve sembollerini ayıkla
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/~~(.*?)~~/g, '$1')
    // Türkçe kısaltmaları doğal okunuşa dönüştür (Robotik telaffuzu önler)
    .replace(/\bHz\.\s*/gi, 'Hazretleri ')
    .replace(/\bvb\.\s*/gi, 've benzeri, ')
    .replace(/\bvs\.\s*/gi, 've saire, ')
    .replace(/\bsyf\.\s*/gi, 'sayfa ')
    .replace(/\bc\.\s*(\d+)/gi, '$1. cilt, ')
    .replace(/%(\d+)/g, 'yüzde $1')
    // Matematiksel ve kitap sayfa oranları: "0/382" -> "382 sayfada 0"
    .replace(/(\d+)\/(\d+)/g, '$2 sayfadan $1')
    // Emojiler ve sembolleri kaldır
    .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, ' ')
    .replace(/[🐿️📖🏛️📜🇹🇷🔍📚📌🤔💡🌿🖋️🎯✨🌰📊•>—_~]/gu, ' ')
    // İki nokta üst üste sonrasındaki satır atlamalarını yumuşak duraklatma noktasına çevir
    .replace(/:\s*\n/g, '. ')
    .replace(/:\s*/g, ', ')
    .replace(/---/g, ' ')
    .replace(/\[.*?\]/g, '')
    // Fazla boşlukları temizle
    .replace(/\s+/g, ' ')
    .trim();
}

export const ChatView: React.FC = () => {
  const { userBooks, readingSessions, quotations, userProfile, reviews, vocabulary } = useApp();
  const fullPoetryCollection = useMemo(() => getFull256PoetryCollection(), []);

  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const uid = auth.currentUser?.uid || localStorage.getItem('dk_persistent_uid') || 'default';
      const raw =
        localStorage.getItem(`chat_history_${uid}`) ||
        localStorage.getItem('dk_robi_chat_history');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}
    return [INITIAL_GREETING_MESSAGE];
  });
  const [inputMessage, setInputMessage] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showRagDetails, setShowRagDetails] = useState<boolean>(false);
  const [chatMode, setChatMode] = useState<ChatMode>('deep');
  const [showClearConfirm, setShowClearConfirm] = useState<boolean>(false);
  const [activeUid, setActiveUid] = useState<string>(() => {
    try {
      return userProfile.uid || auth.currentUser?.uid || localStorage.getItem('dk_persistent_uid') || 'default';
    } catch {
      return 'default';
    }
  });
  const [lastRagSources, setLastRagSources] = useState<string[]>([]);

  const messagesRef = useRef<Message[]>(messages);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Listen for Firebase auth readiness reactively
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user?.uid) {
        setActiveUid(user.uid);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (userProfile.uid && userProfile.uid !== activeUid) {
      setActiveUid(userProfile.uid);
    }
  }, [userProfile.uid, activeUid]);

  // Load chat history from LocalStorage first; fallback to Firestore only if LocalStorage is completely empty
  useEffect(() => {
    let cancelled = false;
    const loadHistory = async () => {
      try {
        const cachedRaw =
          localStorage.getItem(`chat_history_${activeUid}`) ||
          localStorage.getItem('dk_robi_chat_history');
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            if (!cancelled) setMessages(parsed);
            return;
          }
        }
      } catch {
        // Ignore corrupt localStorage entry
      }

      if (!auth.currentUser) return;
      try {
        const q = query(
          collection(db, 'chatMessages'),
          where('userId', '==', auth.currentUser.uid)
        );
        const snapshot = await getDocs(q);
        const hist = snapshot.docs
          .map(docSnap => docSnap.data() as Message)
          .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));

        if (!cancelled && hist.length > 0) {
          setMessages(hist);
          try {
            const serialized = JSON.stringify(hist.slice(-60));
            localStorage.setItem(`chat_history_${auth.currentUser.uid}`, serialized);
            localStorage.setItem('dk_robi_chat_history', serialized);
          } catch {}
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'chatMessages');
      }
    };
    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [activeUid]);
  
  // Sesli Sohbet, Estetik Ses Tonu ve Karşılıklı Konuşma Durumları
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [activeSpeakingIdx, setActiveSpeakingIdx] = useState<number | null>(null);
  const [voiceChatMode, setVoiceChatMode] = useState<boolean>(false);
  const [speechSupported, setSpeechSupported] = useState<boolean>(true);
  const [permissionError, setPermissionError] = useState<boolean>(false);
  const [generalSpeechError, setGeneralSpeechError] = useState<string | null>(null);

  // Estetik Özgün Ses Seçici (3 Erkek & 3 Kadın)
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(() => {
    try {
      return (
        localStorage.getItem('dk_reader_voice') ||
        localStorage.getItem('robi_voice_id') ||
        localStorage.getItem('robi_voice_tone') ||
        'ahmet_fenrir'
      );
    } catch {
      return 'ahmet_fenrir';
    }
  });
  const [voiceFilter, setVoiceFilter] = useState<'all' | 'male' | 'female'>('all');
  const [showVoiceSettings, setShowVoiceSettings] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const isSpeechActiveRef = useRef<boolean>(false);
  const voiceChatModeRef = useRef<boolean>(false);
  const isListeningRef = useRef<boolean>(false);

  // Sync refs with state
  useEffect(() => {
    voiceChatModeRef.current = voiceChatMode;
  }, [voiceChatMode]);

  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  // Web Speech API desteğini kontrol et
  useEffect(() => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const hasTTS = typeof window !== 'undefined' && 'speechSynthesis' in window;
    if (!SpeechRec && !hasTTS) {
      setSpeechSupported(false);
    }
  }, []);

  // Ses motorunu mobil kullanıcı dokunmasıyla kilidini açma (Audio Context Unlock)
  const primeSpeechSynthesis = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    }
  }, []);

  // Sesli Yanıtı Durdurma
  const stopSpeaking = useCallback(() => {
    stopAllSpeech();
    setIsSpeaking(false);
    setActiveSpeakingIdx(null);
    isSpeechActiveRef.current = false;
  }, []);

  // Seçilen Ses Tonunu Değiştirme ve Kalıcı Olarak Saklama
  const handleSelectVoice = (voiceId: string) => {
    const preset = getVoicePreset(voiceId);
    setSelectedVoiceId(preset.id);
    try {
      localStorage.setItem('dk_reader_voice', preset.id);
      localStorage.setItem('robi_voice_id', preset.id);
      localStorage.setItem('robi_voice_tone', preset.id);
      localStorage.setItem('robi_voice_gender', preset.gender);
    } catch {}
    testVoiceSample(preset.id);
  };

  // Metni Kullanıcının Seçtiği Özgün Sesle (Ahmet, Kerem, Ömer, Zeynep, Leyla, Elif) Seslendirme
  const speakMessage = useCallback(async (text: string, msgIdx?: number, overrideVoiceId?: string) => {
    if (typeof window === 'undefined') return;

    // Eğer zaten aynı mesaj konuşuluyorsa durdur
    if (isSpeaking && activeSpeakingIdx === msgIdx) {
      stopSpeaking();
      return;
    }

    stopSpeaking();
    primeSpeechSynthesis();

    const cleanText = cleanTextForSpeech(text);
    if (!cleanText) return;

    setIsSpeaking(true);
    if (typeof msgIdx === 'number') {
      setActiveSpeakingIdx(msgIdx);
    }
    isSpeechActiveRef.current = true;

    // Kullanıcının kütüphane ve sohbette seçtiği sesi al
    const activeVoiceId = overrideVoiceId || selectedVoiceId || 'ahmet_fenrir';

    try {
      await speakVoiceText(cleanText, activeVoiceId, {
        onStart: () => {
          setIsSpeaking(true);
          isSpeechActiveRef.current = true;
        },
        onEnd: () => {
          setIsSpeaking(false);
          setActiveSpeakingIdx(null);
          isSpeechActiveRef.current = false;

          // Eller serbest modu açıksa Robi konuşmayı bitirdiğinde mikrofonu otomatik olarak yeniden aç
          if (voiceChatModeRef.current) {
            setTimeout(() => {
              try {
                if (voiceChatModeRef.current && !isSpeechActiveRef.current && !isListeningRef.current) {
                  startListening();
                }
              } catch (e) {
                console.warn("Handsfree mic restart note:", e);
              }
            }, 600);
          }
        },
        onError: (err) => {
          console.warn("Speech playback error:", err);
          setIsSpeaking(false);
          setActiveSpeakingIdx(null);
          isSpeechActiveRef.current = false;
        }
      });
    } catch (err) {
      console.warn("speakMessage failed:", err);
      setIsSpeaking(false);
      setActiveSpeakingIdx(null);
      isSpeechActiveRef.current = false;
    }
  }, [isSpeaking, activeSpeakingIdx, stopSpeaking, primeSpeechSynthesis, selectedVoiceId]);

  // Ses Önizleme Testi
  const testVoiceSample = (targetToneId?: string) => {
    stopSpeaking();
    primeSpeechSynthesis();
    const activeId = targetToneId || selectedVoiceId || 'ahmet_fenrir';
    const preset = getVoicePreset(activeId);
    
    const sample = `Selâmün aleyküm kıymetli okur dostum. Ben ${preset.name.split(' ')[0]}. ${preset.description}`;
    speakMessage(sample, -1, preset.id);
  };

  // Mikrofon Dinlemesini Başlatma (Android Chrome ve Modern Tarayıcılarda Doğrudan Web Speech API)
  const startListening = () => {
    stopSpeaking();
    primeSpeechSynthesis();
    setPermissionError(false);
    setGeneralSpeechError(null);

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setGeneralSpeechError("Tarayıcınız ses tanıma özelliğini desteklemiyor. Güncel Chrome veya Edge önerilir.");
      return;
    }

    if (isListening) return;

    try {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch (e) {}
      }

      const recognition = new SpeechRec();
      recognition.lang = 'tr-TR';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let finalTranscribed = '';

      recognition.onstart = () => {
        setIsListening(true);
        isListeningRef.current = true;
        setPermissionError(false);
        setGeneralSpeechError(null);
      };

      recognition.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscribed += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }
        setInputMessage(finalTranscribed || interim);
      };

      recognition.onerror = (event: any) => {
        console.warn("Speech recognition error:", event.error);
        setIsListening(false);
        isListeningRef.current = false;

        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setPermissionError(true);
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setGeneralSpeechError(`Mikrofon uyarısı: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        isListeningRef.current = false;
        const textToSubmit = finalTranscribed.trim();
        if (textToSubmit.length > 0) {
          handleSendMessage(textToSubmit);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      console.warn("Speech recognition start failed:", err);
      setIsListening(false);
      isListeningRef.current = false;
      if (err?.name === 'NotAllowedError' || err?.message?.includes('not-allowed')) {
        setPermissionError(true);
      } else {
        setGeneralSpeechError(err?.message || "Mikrofon başlatılamadı.");
      }
    }
  };

  // Dinlemeyi Durdur
  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    setIsListening(false);
    isListeningRef.current = false;
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      setVoiceChatMode(true);
      startListening();
    }
  };

  const handleClearChat = () => {
    stopSpeaking();
    const resetMsgs = [INITIAL_GREETING_MESSAGE];
    setMessages(resetMsgs);
    setShowClearConfirm(false);
    try {
      const serialized = JSON.stringify(resetMsgs);
      localStorage.setItem(`chat_history_${activeUid}`, serialized);
      localStorage.setItem('dk_robi_chat_history', serialized);
    } catch {}
  };

  // Mesaj Gönderme
  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || inputMessage;
    if (!text.trim() || isLoading) return;

    // Kullanıcı yeni mesaj gönderirken ses motorunu hazırla
    primeSpeechSynthesis();
    stopSpeaking();
    stopListening();

    const nowIso = new Date().toISOString();
    const userMsg: Message = { role: 'user', text: text.trim(), createdAt: nowIso };
    const baseHistory = messagesRef.current;
    const withUserMsgs = [...baseHistory, userMsg];
    setMessages(withUserMsgs);
    try {
      const serialized = JSON.stringify(withUserMsgs.slice(-60));
      localStorage.setItem(`chat_history_${activeUid}`, serialized);
      localStorage.setItem('dk_robi_chat_history', serialized);
    } catch {}

    if (!textToSend) setInputMessage('');
    setIsLoading(true);

    try {
      // 1. Perform client-side Vector RAG Search over library interests, 1920-book curriculum, notes, and 256 poems
      const ragResult = buildVectorRAGContext({
        query: text.trim(),
        userBooks,
        readingSessions,
        quotations,
        reviews,
        vocabulary,
        curriculum: FULL_FOUR_YEAR_CURRICULUM,
        poetry: fullPoetryCollection,
        displayName: userProfile.displayName,
        dailyTargetPages: userProfile.dailyTargetPages
      });

      // Update source highlights for UI indicator only if genuine query matches were retrieved
      const activeSources = [
        ...ragResult.retrievedBooks.slice(0, 2),
        ...ragResult.retrievedQuotes.slice(0, 1),
        ...ragResult.retrievedPoetry.slice(0, 2),
        ...ragResult.retrievedCurriculum.slice(0, 2)
      ];
      setLastRagSources(activeSources);

      const historyPayload = withUserMsgs.slice(-18).map(m => ({
        role: m.role,
        parts: [{ text: m.text }]
      }));

      const res = await ownerApiFetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text.trim(),
          mode: chatMode,
          history: historyPayload,
          densePromptContext: ragResult.densePromptContext,
          userSummary: {
            displayName: userProfile.displayName,
            ...ragResult.summary
          }
        })
      });

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        const textResponse = await res.text();
        console.error("Non-JSON response received:", textResponse);
        throw new Error("Sunucu geçerli bir JSON yanıtı döndürmedi.");
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Yapay zeka sunucusu hata döndürdü.");
      }

      const replyText = data.reply || 'Yanıt alınamadı.';
      const modelMsg: Message = { 
        role: 'model', 
        text: replyText,
        ragSummary: activeSources.length > 0 ? activeSources : undefined,
        sourceUrls: Array.isArray(data.sourceUrls) && data.sourceUrls.length > 0 ? data.sourceUrls : undefined,
        ...(data.isFallback === true ? { isFallback: true } : {}),
        createdAt: new Date().toISOString()
      };
      
      const updatedHistory = [...withUserMsgs, modelMsg];
      const newModelIdx = updatedHistory.length - 1;
      setMessages(updatedHistory);

      // Always persist conversation memory locally first so messages are never lost across tabs/reloads or quota limits
      try {
        const serialized = JSON.stringify(updatedHistory.slice(-60));
        localStorage.setItem(`chat_history_${activeUid}`, serialized);
        localStorage.setItem('dk_robi_chat_history', serialized);
      } catch {}

      // Best-effort Firestore persistence (non-blocking if quota exceeded)
      if (auth.currentUser) {
        const uid = auth.currentUser.uid;
        Promise.all([
          addDoc(collection(db, 'chatMessages'), {
            role: userMsg.role,
            text: userMsg.text,
            userId: uid,
            createdAt: userMsg.createdAt || nowIso
          }),
          addDoc(collection(db, 'chatMessages'), {
            role: modelMsg.role,
            text: modelMsg.text,
            ...(modelMsg.sourceUrls ? { sourceUrls: modelMsg.sourceUrls } : {}),
            userId: uid,
            createdAt: modelMsg.createdAt || new Date().toISOString()
          })
        ]).catch(err => {
          handleFirestoreError(err, OperationType.CREATE, 'chatMessages');
        });
      }

      // Eğer Eller Serbest Modu açıksa, Robi cevabı otomatik olarak seslendirir!
      if (voiceChatModeRef.current) {
        setTimeout(() => {
          speakMessage(replyText, newModelIdx);
        }, 150);
      }

    } catch (err: any) {
      console.error("Chat error:", err);
      const errorMsg = `🐿️ Üzgünüm dostum, şu an yanıt oluştururken geçici bir aksaklık oldu (${err.message || 'Bağlantı hatası'}). Lütfen tekrar dener misin?`;
      setMessages(prev => {
        const next = [...prev, { role: 'model' as const, text: errorMsg, createdAt: new Date().toISOString() }];
        try {
          const serialized = JSON.stringify(next.slice(-60));
          localStorage.setItem(`chat_history_${activeUid}`, serialized);
          localStorage.setItem('dk_robi_chat_history', serialized);
        } catch {}
        return next;
      });
      if (voiceChatModeRef.current) {
        speakMessage(errorMsg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const quickPrompts = [
    "🐿️ İlgi alanlarıma göre bana kişiselleştirilmiş bir kitap ve şiir okuma listesi hazırla.",
    "🌐 Google veritabanından ve dünya edebiyatından Gazâlî ile Kant’ı karşılaştır.",
    "📚 40 Yıllık ilim müfredatındaki temel felsefe ve edebiyat eserlerinden seçki sun.",
    "🖋️ Antolojiden ve dünya şiirinden bana tefekkür dolu mısralar paylaş ve şerh et."
  ];

  return (
    <div className="min-w-0 space-y-3 pb-5 max-w-4xl mx-auto flex flex-col min-h-[calc(100dvh-140px)]">
      {/* Header Banner with Animated Robi Squirrel Badge & Voice Chat Controls */}
      <div className="dk-robi-hero text-white rounded-[1.35rem] p-4 md:p-6 relative overflow-hidden shrink-0">
        <div className="absolute right-0 top-0 h-px w-full bg-[#DABC8D]/40 pointer-events-none" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-[#E4C49A] text-slate-950 font-bold flex items-center justify-center text-2xl shrink-0 border border-white/30">
              🐿️
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-[10px] md:text-xs font-semibold uppercase tracking-widest text-amber-300">
                <Sparkles className="w-3.5 h-3.5 fill-current" />
                <span>Robi · Bilge Sincap & Sesli Asistan</span>
              </div>
              <h1 className="text-xl md:text-2xl font-serif-title font-bold leading-tight flex items-center gap-2">
                <span>Robi ile Eller Serbest İlim Hasbihali</span>
                <span className="w-2 h-2 rounded-full bg-[#DABC8D] shrink-0" />
              </h1>
              <p className="text-[11px] text-white/80">
                12 Kategori, 1920 Eserlik Müfredat, 256 Şiir ve Sesli Diyalog.
              </p>
            </div>
          </div>

          <div className="dk-toolbar flex items-stretch gap-2 self-start sm:self-center flex-wrap">
            {/* Eller Serbest Sesli Sohbet Toggle Butonu */}
            <button
              onClick={() => {
                const nextMode = !voiceChatMode;
                setVoiceChatMode(nextMode);
                if (!nextMode) {
                  stopSpeaking();
                  stopListening();
                } else if (!isListening && !isSpeaking) {
                  startListening();
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm ${
                voiceChatMode 
                  ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-300 font-bold animate-pulse' 
                  : 'bg-white/10 hover:bg-white/20 text-amber-200 border border-white/10'
              }`}
              data-action-color={voiceChatMode ? "gold" : "blue"}
              aria-pressed={voiceChatMode}
              title="Açıldığında karşılıklı konuşma tamamen sesli ve eller serbest olarak devam eder"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>{voiceChatMode ? 'Eller Serbest: AÇIK' : 'Eller Serbest Modu'}</span>
            </button>

            {/* Estetik Ses Ayarları Butonu */}
            <button
              onClick={() => setShowVoiceSettings(!showVoiceSettings)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm ${
                showVoiceSettings 
                  ? 'bg-amber-300 text-slate-950 font-bold' 
                  : 'bg-white/10 hover:bg-white/20 text-amber-200 border border-white/10'
              }`}
              data-action-color={showVoiceSettings ? "gold" : "green"}
              aria-expanded={showVoiceSettings}
              title="Doğal ve Estetik Ses Tonu Seçimi"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Ses Ayarı</span>
            </button>

            {/* RAG Katmanı Detay Butonu */}
            <button
              onClick={() => setShowRagDetails(!showRagDetails)}
              data-action-color={showRagDetails ? "gold" : "blue"}
              aria-expanded={showRagDetails}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-amber-200 border border-white/10 flex items-center gap-1.5 transition-all"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Kaynaklar & Mod</span>
            </button>

            {/* Sohbeti Sıfırla Butonu */}
            {messages.length > 1 && (
              showClearConfirm ? (
                <div className="flex items-center gap-1 bg-black/30 px-2 py-1 rounded-xl border border-white/15">
                  <button
                    onClick={handleClearChat}
                    className="px-2 py-0.5 rounded-lg bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-500"
                  >
                    Temizle
                  </button>
                  <button
                    onClick={() => setShowClearConfirm(false)}
                    className="px-2 py-0.5 rounded-lg bg-white/10 text-white/80 text-[10px] hover:bg-white/20"
                  >
                    İptal
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowClearConfirm(true)}
                  className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-rose-600/80 text-white/80 hover:text-white text-xs font-medium border border-white/10 flex items-center gap-1 transition-all"
                  title="Sohbet geçmişini temizle"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )
            )}

            {/* Konuşuyorsa Sustur Butonu */}
            {isSpeaking && (
              <button
                onClick={stopSpeaking}
                className="px-2.5 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold flex items-center gap-1 transition-all animate-pulse"
                title="Sesli Okumayı Durdur"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Sustur</span>
              </button>
            )}
          </div>
        </div>

        {/* Mod Seçici Bar */}
        <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] relative z-10">
          <span className="text-white/75 font-medium flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-amber-300" />
            <span>Düşünce & Kaynak Modu:</span>
          </span>
          <div className="dk-toolbar grid w-full grid-cols-3 items-stretch gap-1.5 sm:w-auto">
            <button
              type="button"
              onClick={() => setChatMode('deep')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                chatMode === 'deep'
                  ? 'bg-[#E4C49A] text-[#372127] shadow-sm'
                  : 'bg-white/10 text-white/80 hover:bg-white/20'
              }`}
            >
              Derin Tefekkür
            </button>
            <button
              type="button"
              onClick={() => setChatMode('balanced')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                chatMode === 'balanced'
                  ? 'bg-[#E4C49A] text-[#372127] shadow-sm'
                  : 'bg-white/10 text-white/80 hover:bg-white/20'
              }`}
            >
              Hızlı & Dengeli
            </button>
            <button
              type="button"
              onClick={() => setChatMode('source')}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                chatMode === 'source'
                  ? 'bg-[#E4C49A] text-[#372127] shadow-sm'
                  : 'bg-white/10 text-white/80 hover:bg-white/20'
              }`}
              title="Mesajdaki web bağlantısını doğrudan inceler"
            >
              URL Kaynak İncele
            </button>
          </div>
        </div>

        {/* Estetik ve Doğal Ses Tonu Ayar Paneli */}
        {showVoiceSettings && (
          <div className="mt-3 p-4 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl text-xs text-white space-y-3 animate-in fade-in duration-200 relative z-10">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 font-bold text-amber-200">
                <Sliders className="w-4 h-4 text-amber-300" />
                <span>Robi Ses Kalitesi & Estetik Ton Seçimi</span>
              </div>
              <button 
                onClick={() => setShowVoiceSettings(false)}
                className="text-white/60 hover:text-white text-[11px] underline"
              >
                Kapat
              </button>
            </div>

            {/* Cinsiyet Filtreleme ve Hızlı Seçim */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
              <span className="font-bold text-amber-200 flex items-center gap-1">
                <span>Karakter Filtresi:</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setVoiceFilter('all')}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    voiceFilter === 'all'
                      ? 'bg-amber-400 text-slate-950 shadow-md ring-2 ring-amber-300'
                      : 'bg-black/30 hover:bg-black/40 text-white/80'
                  }`}
                >
                  Tümü (6)
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceFilter('male')}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    voiceFilter === 'male'
                      ? 'bg-amber-400 text-slate-950 shadow-md ring-2 ring-amber-300'
                      : 'bg-black/30 hover:bg-black/40 text-white/80'
                  }`}
                >
                  🧔 3 Erkek Sesi
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceFilter('female')}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    voiceFilter === 'female'
                      ? 'bg-amber-400 text-slate-950 shadow-md ring-2 ring-amber-300'
                      : 'bg-black/30 hover:bg-black/40 text-white/80'
                  }`}
                >
                  🌸 3 Kadın Sesi
                </button>
              </div>
            </div>

            {/* Presets Grid (3 Erkek & 3 Kadın) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {VOICE_PRESETS.filter(p => voiceFilter === 'all' || p.gender === voiceFilter).map((preset) => {
                const isSelected = selectedVoiceId === preset.id;
                return (
                  <button
                    key={preset.id}
                    onClick={() => handleSelectVoice(preset.id)}
                    className={`p-3 rounded-xl text-left transition-all border flex flex-col justify-between cursor-pointer ${
                      isSelected 
                        ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md font-medium' 
                        : 'bg-black/20 hover:bg-black/30 border-white/10 text-white/90'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between font-bold text-xs mb-1">
                        <span className="flex items-center gap-1.5">
                          <span>{preset.avatar}</span>
                          <span>{preset.name}</span>
                        </span>
                        {isSelected && <Check className="w-4 h-4 text-slate-950 shrink-0 stroke-[3]" />}
                      </div>
                      <div className={`text-[10px] font-semibold line-clamp-1 ${isSelected ? 'text-slate-800' : 'text-amber-300'}`}>
                        {preset.tagline}
                      </div>
                    </div>
                    <div className={`text-[10px] mt-2 leading-tight ${isSelected ? 'text-slate-900 font-medium' : 'text-white/70'}`}>
                      {preset.description}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px]">
              <div className="flex items-center gap-2 text-white/80">
                <Volume2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>
                  Aktif Cevap & Eller Serbest Sesi: <strong>{
                    getVoicePreset(selectedVoiceId).name
                  }</strong>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => testVoiceSample(selectedVoiceId)}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md active:scale-95 shrink-0 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Seçili Sesi Dinle</span>
                </button>
              </div>
            </div>

            {/* Kalıcılık ve Ses Bütünlüğü Bilgilendirme Kutusu */}
            <div className="p-2.5 rounded-xl bg-black/30 border border-white/10 text-[10px] text-amber-200/90 leading-relaxed flex items-start gap-2">
              <span className="text-amber-300 shrink-0 text-xs">🎙️</span>
              <div>
                <strong>Eller Serbest ve Kitap Okuma Ses Uyumu</strong>
                <p className="text-white/70 mt-0.5">
                  Seçtiğiniz bu ses (örneğin <strong>{getVoicePreset(selectedVoiceId).name}</strong>), Robi ile yaptığınız tüm <strong>Eller Serbest canlı konuşmalarında</strong>, <strong>sesli cevaplarda</strong> ve <strong>kütüphane kitap okuma modunda</strong> kalıcı olarak kullanılır. Tarayıcınızda yalnızca kadın sesi yüklü olsa dahi akıllı akustik motorumuz ses frekansını tok erkek baritonuna dönüştürerek konuşur.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Mikrofon İzni Yardım Kartı (not-allowed Çözümü & Yeni Sekme Desteği) */}
        {permissionError && (
          <div className="mt-3 p-3.5 bg-amber-500/25 border border-amber-300/50 rounded-2xl text-xs text-amber-100 space-y-2.5 animate-in fade-in duration-200 relative z-10 backdrop-blur-md">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 font-bold flex items-center justify-center shrink-0 shadow-md">
                <Mic className="w-4 h-4" />
              </div>
              <div className="space-y-1 flex-1">
                <div className="font-bold text-white flex items-center justify-between">
                  <span>Mikrofon İzni Gerekli (Android / Tarayıcı)</span>
                  <button 
                    onClick={() => setPermissionError(false)}
                    className="text-amber-200/80 hover:text-white text-[11px] underline"
                  >
                    Kapat
                  </button>
                </div>
                <p className="text-amber-100/95 leading-relaxed text-[11px]">
                  Android Chrome veya önizleme çerçevesi mikrofona erişimi kısıtlamış olabilir. 
                  En hızlı ve sorunsuz konuşma için uygulamayı <strong>doğrudan yeni sekmede açabilir</strong> veya izin verip tekrar deneyebilirsiniz:
                </p>
                <ol className="list-decimal list-inside text-[11px] text-amber-200/90 space-y-0.5">
                  <li>Önizleme çerçevesi izni engelliyorsa aşağıdaki sarı butona basarak <strong>Yeni Sekmede Açın</strong>.</li>
                  <li>Chrome adres çubuğundaki kilit 🔒 veya ayar simgesinden <strong>Mikrofon: İzin Ver</strong> yapın.</li>
                </ol>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1 flex-wrap">
              {/* Doğrudan bağımsız sekmede açma (Iframe kısıtlamasını sıfırlar, mikrofonu anında etkinleştirir) */}
              <a
                href={typeof window !== 'undefined' ? window.location.href : '/'}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md active:scale-95"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Yeni Sekmede Aç & Konuş (Kesin Çözüm)</span>
              </a>

              <button
                onClick={startListening}
                className="px-3 py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-semibold text-xs flex items-center gap-1.5 transition-all shadow-sm active:scale-95"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tekrar Dene</span>
              </button>

              <button
                onClick={() => {
                  setVoiceChatMode(false);
                  setPermissionError(false);
                }}
                className="px-3 py-1.5 rounded-xl bg-black/20 hover:bg-black/30 text-white/80 text-xs transition-all"
              >
                Yazarak Devam Et
              </button>
            </div>
          </div>
        )}

        {/* Canlı Dinleme / Konuşma Durum Bildirimi */}
        {(isListening || isSpeaking || generalSpeechError) && !permissionError && (
          <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-xs animate-in fade-in duration-200">
            {isListening && (
              <div className="flex items-center gap-2 text-amber-300 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400 animate-ping" />
                <span>Mikrofon Aktif: Sizi dinliyorum, konuşabilirsiniz...</span>
              </div>
            )}
            {isSpeaking && !isListening && (
              <div className="flex items-center gap-2 text-emerald-300 font-medium">
                <Radio className="w-3.5 h-3.5 animate-spin" />
                <span>Robi konuşuyor...</span>
              </div>
            )}
            {generalSpeechError && (
              <div className="flex items-center gap-1 text-rose-300 text-[11px]">
                <AlertCircle className="w-3 h-3" />
                <span>{generalSpeechError}</span>
              </div>
            )}
            {isListening && (
              <button 
                onClick={stopListening} 
                className="px-2 py-0.5 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[10px]"
              >
                Dinlemeyi Bitir
              </button>
            )}
          </div>
        )}

        {/* Optional RAG Info Dropdown */}
        {showRagDetails && (
          <div className="mt-4 pt-3 border-t border-white/10 text-xs text-amber-100 space-y-1.5 animate-in fade-in duration-200">
            <div className="flex items-center gap-2 font-semibold">
              <Search className="w-3.5 h-3.5 text-emerald-400" />
              <span>Tüm Veritabanı, Şiir Antolojisi ve Google Kaynak Katmanı:</span>
            </div>
            <p className="text-white/70 leading-relaxed">
              12 ana kategori, {userBooks.length} eserlik katalog, {quotations.length} alıntı, 1920 kitaplık 40 yıllık ilim müfredatı, 256 şiir antolojisi ve canlı Google arama/kitap veritabanı Robi’nin hafızasındadır. Okuma sayfa sayınız veya bireysel ilerlemeniz paylaşılmadan yalnızca düşünce dünyanıza uygun eserler ve mısralarla hasbihal edilir.
            </p>
          </div>
        )}
      </div>

      {/* Chat Messages Container */}
      <div className="dk-paper min-w-0 flex-1 rounded-[1.35rem] p-3 sm:p-5 overflow-y-auto space-y-4 scrollbar-thin">
        {messages.map((msg, idx) => (
          <div 
            key={idx}
            className={`flex gap-3 items-start animate-in fade-in slide-in-from-bottom-2 duration-300 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
          >
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center text-sm font-bold shrink-0 shadow-md ${
              msg.role === 'user' 
                ? 'bg-[#742C3C] text-white' 
                : 'bg-[#E4C49A] text-slate-950 border border-white/20'
            }`}>
              {msg.role === 'user' ? <User className="w-4 h-4" /> : '🐿️'}
            </div>

            <div className={`min-w-0 max-w-[85%] break-words p-3 sm:p-4 rounded-2xl text-xs md:text-sm leading-relaxed shadow-xs transition-all relative group ${
              msg.role === 'user'
                ? 'dk-robi-user-message rounded-tr-none shadow-rose-950/20'
                : 'dk-robi-reply rounded-tl-none border font-serif'
            }`}>
              {/* Message Header with Read Aloud Button for Robi */}
              {msg.role === 'model' && (
                <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-black/5 dark:border-white/5">
                  <span className="text-[11px] font-sans font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                    <span>Robi Bilge Sincap</span>
                    {activeSpeakingIdx === idx && isSpeaking && (
                      <span className="flex items-center gap-0.5 text-emerald-800 dark:text-emerald-200 animate-pulse text-[10px]">
                        <Radio className="w-3 h-3 animate-spin" />
                        <span>Seslendiriliyor...</span>
                      </span>
                    )}
                  </span>
                  <button
                    onClick={() => speakMessage(msg.text, idx)}
                    className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-500 hover:text-amber-600 dark:hover:text-amber-400 transition-all flex items-center gap-1 text-[11px] font-sans"
                    title={activeSpeakingIdx === idx && isSpeaking ? "Seslendirmeyi Durdur" : "Sesli Dinle"}
                  >
                    {activeSpeakingIdx === idx && isSpeaking ? (
                      <>
                        <Square className="w-3.5 h-3.5 fill-current text-rose-500" />
                        <span className="text-rose-500 font-semibold text-[10px]">Durdur</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5 text-amber-600" />
                        <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">Sesli Dinle</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {msg.role === 'model' && msg.isFallback === true && (
                <p className="mb-2 rounded-lg bg-amber-500/10 px-2.5 py-1.5 font-sans text-[11px] font-medium text-amber-900 dark:text-amber-200">
                  Yedek yanıt · Bu mesaj canlı yapay zekâ yanıtı değildir.
                </p>
              )}

              <div className="whitespace-pre-line">
                {msg.text}
              </div>

              {msg.sourceUrls && msg.sourceUrls.length > 0 && (
                <div className="mt-3 pt-2 border-t border-black/10 dark:border-white/10 text-[11px] space-y-1">
                  <div className="flex items-center gap-1 font-sans font-semibold text-emerald-700 dark:text-emerald-400">
                    <Globe className="w-3 h-3" />
                    <span>Google Veritabanı & Doğrulanmış Kaynaklar:</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {msg.sourceUrls.map((url, uIdx) => {
                      let label = url;
                      try { label = new URL(url).hostname.replace(/^www\./, ''); } catch {}
                      return (
                        <a
                          key={uIdx}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-sans text-[10px] transition-colors"
                        >
                          <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate max-w-[160px]">{label}</span>
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              {msg.ragSummary && msg.ragSummary.length > 0 && (
                <div className="mt-3 pt-2 border-t border-black/10 dark:border-white/10 text-[11px] text-amber-700 dark:text-amber-400/90 space-y-1">
                  <div className="flex items-center gap-1 font-sans font-semibold">
                    <Library className="w-3 h-3 text-amber-600" />
                    <span>İlgili Katalog, Şiir & Müfredat İrtibatı:</span>
                  </div>
                  {msg.ragSummary.map((src, sIdx) => (
                    <div key={sIdx} className="line-clamp-1 font-sans opacity-90">{src}</div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex gap-3 items-center animate-pulse">
            <div className="w-10 h-10 rounded-2xl bg-[#E4C49A] text-slate-950 flex items-center justify-center text-base shadow-md">
              🐿️
            </div>
            <div className="p-3.5 rounded-2xl bg-[#F8F5EF] dark:bg-[#141414] text-xs text-slate-500 italic flex items-center gap-2">
              <span className="animate-spin">🌰</span>
              <span>Robi 12 kategoriyi, 256 şiiri, müfredatı ve Google veritabanını tarıyor...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar shrink-0">
        {quickPrompts.map((prompt, idx) => (
          <button
            key={idx}
            onClick={() => handleSendMessage(prompt)}
            className="px-3.5 py-2 rounded-xl bg-[#FAF3E7] dark:bg-[#2A2021] hover:bg-[#742C3C] hover:text-white dark:hover:bg-[#742C3C] text-slate-700 dark:text-slate-300 border border-black/10 dark:border-white/10 text-xs font-semibold whitespace-nowrap shadow-xs transition-all shrink-0 active:scale-95"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input Form with Web Speech Microphone & Voice Action */}
      <form 
        onSubmit={e => { e.preventDefault(); handleSendMessage(); }}
        className={`dk-paper dk-robi-composer flex items-center gap-2 rounded-2xl p-2 border transition-all shrink-0 sticky z-20 ${
          isListening ? 'border-rose-500 ring-4 ring-rose-500/20 bg-rose-50/30 dark:bg-rose-950/10' : 'border-black/10 dark:border-white/10'
        }`}
      >
        {/* Mikrofon Butonu (STT) */}
        <button
          type="button"
          onClick={toggleListening}
          data-action-color={isListening ? "red" : "gold"}
          className={`p-2.5 rounded-xl transition-all shadow-md active:scale-90 flex items-center justify-center relative shrink-0 ${
            isListening 
              ? 'bg-rose-600 text-white animate-pulse ring-4 ring-rose-400/50' 
              : 'bg-[#ECD7B7] hover:bg-[#E4C49A] text-[#372127]'
          }`}
          title={isListening ? "Dinlemeyi bitir ve gönder" : "Mikrofonla konuş (Sesli Soru)"}
        >
          {isListening ? (
            <>
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-400 animate-ping" />
              <MicOff className="w-4 h-4" />
            </>
          ) : (
            <Mic className="w-4 h-4" />
          )}
        </button>

        <input 
          type="text"
          placeholder={isListening ? "Sizi dinliyorum, konuşabilirsiniz... (Bitince otomatik gönderilir)" : "Robi'ye felsefe, 12 kategori, şiir veya okuma planın hakkında sor..."}
          value={inputMessage}
          onChange={e => setInputMessage(e.target.value)}
          className={`min-w-0 flex-1 rounded-lg px-2 py-2 text-xs md:text-sm bg-transparent focus-visible:outline focus-visible:outline-[#B79A63] transition-colors ${
            isListening ? 'text-rose-700 dark:text-rose-300 font-medium italic' : 'text-slate-800 dark:text-slate-100'
          }`}
        />

        {/* Gönder Butonu */}
        <button
          type="submit"
          disabled={isLoading || !inputMessage.trim()}
          className="p-2.5 rounded-xl bg-[#742C3C] hover:bg-[#4B1E2B] disabled:opacity-50 text-white transition-all shadow-md active:scale-95 flex items-center gap-1.5 shrink-0"
          title="Mesaj Gönder" data-action-color="red"
        >
          <span className="text-xs font-bold hidden sm:inline">Gönder</span>
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
