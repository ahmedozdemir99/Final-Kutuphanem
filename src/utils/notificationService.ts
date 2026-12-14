import { ownerApiFetch } from '../lib/ownerApiFetch';
// Notification Service for Background Notifications & Active Reminders

import { playNotificationChime } from './audioUtils';

export interface ReminderSettings {
  enabled: boolean;
  time: string; // e.g. "21:00"
  streakAlerts: boolean;
  weekendReminders: boolean;
}

const DEFAULT_REMINDER: ReminderSettings = {
  enabled: true,
  time: '21:00',
  streakAlerts: true,
  weekendReminders: true
};

export const getReminderSettings = (): ReminderSettings => {
  try {
    const raw = localStorage.getItem('dk_reminder_settings');
    if (raw) return { ...DEFAULT_REMINDER, ...JSON.parse(raw) };
  } catch {}
  return DEFAULT_REMINDER;
};

export const saveReminderSettings = (settings: ReminderSettings): void => {
  try {
    localStorage.setItem('dk_reminder_settings', JSON.stringify(settings));
  } catch {}
};

// Helper to convert base64 to Uint8Array for PushManager
function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// Check if running inside iframe
export const isRunningInIframe = (): boolean => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
};

// Detect if running inside an Android WebView APK (such as 'dijital.kutuphanem.iz')
export const isAndroidWebView = (): boolean => {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isAndroid = ua.includes('android');
  const isWv = ua.includes('; wv') || ua.includes('version/4.0');
  const lacksPush = !('PushManager' in window);
  return isAndroid && (isWv || lacksPush);
};

// Force opening the URL inside Google Chrome browser on Android
export const openInChrome = () => {
  if (typeof window === 'undefined') return;
  const targetUrl = window.location.href.split('#')[0];
  const cleanUrl = targetUrl.startsWith('http') 
    ? targetUrl 
    : `https://${window.location.host}${window.location.pathname}`;

  // Android Intent specifically targeting Google Chrome
  const hostAndPath = cleanUrl.replace(/^https?:\/\//, '');
  const chromeIntent = `intent://${hostAndPath}#Intent;scheme=https;package=com.android.chrome;end`;

  try {
    window.location.href = chromeIntent;
  } catch {
    const link = document.createElement('a');
    link.href = cleanUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
  }
};

export interface PushActionResult {
  success: boolean;
  message: string;
  isWebView?: boolean;
}

// Request System Notification Permission
export const requestSystemNotificationPermission = async (): Promise<boolean> => {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }

  if (Notification.permission === 'granted') {
    return true;
  }

  if (isRunningInIframe()) {
    return false;
  }

  try {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  } catch (err) {
    console.warn('Notification permission request error:', err);
    return false;
  }
};

const pushFailure = (message: string, isWebView?: boolean): PushActionResult => ({
  success: false, message, ...(isWebView ? { isWebView } : {})
});

async function pushJson(path: string, body?: object) {
  const response = await ownerApiFetch(path, {
    cache: 'no-store', signal: AbortSignal.timeout(9000),
    ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})
  });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Bu yayında sunucu bildirim servisi kullanılamıyor.');
  }
  const data = await response.json();
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'Sunucu bildirim isteğini kabul etmedi.');
  }
  return data;
}

async function readyNotificationWorker() {
  const starting = navigator.serviceWorker.ready;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      starting, new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Bildirim hizmeti başlatılamadı. Uygulamayı yeniden açıp tekrar deneyin.')), 8000);
      })
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

async function connectDevice(reminderTimes: string[], enabled: boolean, testOnly = false): Promise<PushActionResult & { device?: PushSubscriptionJSON }> {
  if (typeof window === 'undefined' || !window.isSecureContext || isRunningInIframe()) {
    return pushFailure('Telefon bildirimleri için uygulamanın HTTPS adresini doğrudan Chrome’da açın.');
  }
  if (isAndroidWebView() || !('PushManager' in window)) {
    return pushFailure('Bu tarayıcı kapalı uygulamaya bildirim almayı desteklemiyor. Uygulamayı Android’de Chrome ile açın.', true);
  }
  if (!('serviceWorker' in navigator) || !('Notification' in window)) {
    return pushFailure('Bu tarayıcı telefon bildirimlerini desteklemiyor.');
  }
  try {
    if (!await requestSystemNotificationPermission()) {
      return pushFailure('Bildirim izni verilmedi. Chrome’daki site ayarlarından bildirim iznini kontrol edin.');
    }
    const key = await pushJson('/api/push-public-key');
    if (typeof key.publicKey !== 'string' || !/^[A-Za-z0-9_-]{87}$/.test(key.publicKey)) {
      return pushFailure('Sunucu bildirim anahtarı geçersiz veya tanımlı değil.');
    }
    if (!await navigator.serviceWorker.getRegistration()) {
      await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    }
    const worker = await readyNotificationWorker();
    if (!worker.pushManager) return pushFailure('Bu tarayıcının bildirim hizmeti hazır değil.');
    let subscription = await worker.pushManager.getSubscription();
    if (!subscription) {
      subscription = await worker.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key.publicKey)
      });
    }
    const device = subscription.toJSON();
    const data = await pushJson('/api/save-subscription', {
      subscription: device, enabled, reminderTimes,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul',
      testOnly
    });
    if (data.success !== true) return pushFailure('Cihaz kaydı sunucu tarafından doğrulanamadı.');
    return { success: true, device, message: 'Bu cihazın bildirim bağlantısı kaydedildi.' };
  } catch (err) {
    return pushFailure(err instanceof Error ? err.message : 'Bildirim servisine bağlanılamadı.');
  }
}

export const subscribeToCloudPush = async (reminderTimes: string[] = ['08:30', '14:00', '21:30']): Promise<PushActionResult> => {
  if (reminderTimes.length > 12) return pushFailure('En fazla 12 hatırlatma saati ekleyebilirsiniz.');
  const { success, message, isWebView } = await connectDevice(reminderTimes, true);
  return { success, message, isWebView };
};

export async function disableCloudPush(): Promise<PushActionResult> {
  try {
    const registration = typeof navigator !== 'undefined' && 'serviceWorker' in navigator
      ? await navigator.serviceWorker.getRegistration() : null;
    const subscription = await registration?.pushManager?.getSubscription();
    if (!subscription) return { success: true, message: 'Bu cihazda etkin bildirim bağlantısı yok.' };
    let removed = false;
    try {
      const result = await pushJson('/api/remove-subscription', { subscription: subscription.toJSON() });
      removed = result.success === true;
    } catch { /* close the browser subscription even if the server is unreachable */ }
    let revoked = false;
    try { revoked = await subscription.unsubscribe(); } catch { /* server may still have removed it */ }
    if (!removed && !revoked) return pushFailure('Bildirimler kapatılamadı. Yeniden deneyin veya Chrome’dan site bildirim iznini kaldırın.');
    return { success: true, message: 'Bu cihazın hatırlatmaları kapatıldı.' };
  } catch {
    return pushFailure('Cihazın bildirim durumu okunamadı. Chrome’daki site ayarlarını kontrol edin.');
  }
}

export const sendServerTestPush = async (): Promise<PushActionResult> => {
  try {
    // Test without creating, moving or disabling the device's reminder hours.
    const result = await connectDevice([], false, true);
    if (!result.success || !result.device) return result;
    const data = await pushJson('/api/send-test-push', { subscription: result.device });
    return data.success === true
      ? { success: true, message: 'Test bildirimi bu cihaz için kabul edildi. Android bildirim perdesini kontrol edin.' }
      : pushFailure('Test bildirimi doğrulanamadı.');
  } catch (err) {
    return pushFailure(err instanceof Error ? err.message : 'Test bildirimi gönderilemedi.');
  }
};

// Send a Local System Notification via Service Worker (for when tab is open/background)
export const sendSystemNotification = async (
  title: string,
  options?: {
    body?: string;
    tag?: string;
    url?: string;
  }
): Promise<boolean> => {
  try {
    playNotificationChime();
  } catch {}

  const hasPermission = await requestSystemNotificationPermission();
  if (!hasPermission) {
    return false;
  }

  const notifOptions = {
    body: options?.body || 'Bugünkü okuma hedefin seni bekliyor!',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [200, 100, 200],
    tag: options?.tag || 'dk-reminder',
    renotify: true,
    data: {
      url: options?.url || '/'
    }
  };

  // Method 0: Native AppBridge (AppMint, WebView JavascriptInterface)
  try {
    const w = window as any;
    const bridge = w.AppMint || w.appmint || w.Android || w.AndroidInterface || w.JSBridge;
    if (bridge) {
      if (typeof bridge.showNotification === 'function') {
        bridge.showNotification(title, options?.body || '');
        return true;
      }
      if (typeof bridge.postMessage === 'function') {
        bridge.postMessage(JSON.stringify({ type: 'NOTIFICATION', title, body: options?.body || '' }));
      }
    }
  } catch {}

  // Method 1: Through Service Worker Registration
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.ready;
      if (registration && registration.showNotification) {
        await registration.showNotification(title, notifOptions);
        return true;
      }
    } catch (swErr) {
      console.warn('SW showNotification error, falling back to window Notification:', swErr);
    }
  }

  // Method 2: Standard Window Notification fallback
  try {
    new Notification(title, notifOptions);
    return true;
  } catch (windowErr) {
    console.warn('Standard Notification fallback error:', windowErr);
    return false;
  }
};

// Active Reminder Scheduler (checks local and registers server push)
let reminderIntervalId: any = null;

export const startActiveReminderWatcher = () => {
  if (typeof window === 'undefined') return;

  if (reminderIntervalId) {
    clearInterval(reminderIntervalId);
  }

  const checkReminders = () => {
    const settings = getReminderSettings();
    if (!settings.enabled) return;

    const now = new Date();
    const currentHours = String(now.getHours()).padStart(2, '0');
    const currentMinutes = String(now.getMinutes()).padStart(2, '0');
    const currentTimeStr = `${currentHours}:${currentMinutes}`;

    if (currentTimeStr === settings.time) {
      const todayDateStr = now.toISOString().split('T')[0];
      const lastFiredDate = localStorage.getItem('dk_last_reminder_date');

      if (lastFiredDate !== todayDateStr) {
        localStorage.setItem('dk_last_reminder_date', todayDateStr);

        sendSystemNotification('📖 Dijital Kütüphanem: Okuma Vakti', {
          body: 'Günün tefekkür ve 40 sayfalık okuma hedefini tamamlamak için harika bir vakit! Eserinizi açın.',
          tag: `daily-reading-${todayDateStr}`,
          url: '/?tab=today'
        });
      }
    }
  };

  // Check immediately, then every 30 seconds
  checkReminders();
  reminderIntervalId = setInterval(checkReminders, 30000);
};
