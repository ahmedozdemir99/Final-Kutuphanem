const DEFAULT_ZONE = 'Europe/Istanbul';
const PUSH_HOSTS = new Set([
  'fcm.googleapis.com', 'updates.push.services.mozilla.com',
  'push.services.mozilla.com', 'web.push.apple.com'
]);
const LIMIT = 2048;
const TEST_COOLDOWN = 60_000;
const TEST_REGISTRATION_AGE = 15 * 60_000;

export function cleanPushSubscription(value) {
  if (!value || typeof value.endpoint !== 'string' || value.endpoint.length > 2048) return null;
  let url;
  try { url = new URL(value.endpoint); } catch { return null; }
  if (url.protocol !== 'https:' || !PUSH_HOSTS.has(url.hostname) || url.port ||
      url.username || url.password || url.hash || url.pathname === '/') return null;
  const { p256dh, auth } = value.keys ?? {};
  if (typeof p256dh !== 'string' || !/^[A-Za-z0-9_-]{87}$/.test(p256dh) ||
      typeof auth !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(auth)) return null;
  if (Buffer.from(p256dh, 'base64url')[0] !== 4) return null;
  return { endpoint: url.href, keys: { p256dh, auth } };
}

export function reminderTimes(value) {
  if (!Array.isArray(value) || value.length > 12 ||
      value.some(time => typeof time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))) return null;
  return [...new Set(value)].sort();
}

export function reminderTimeZone(value) {
  if (typeof value !== 'string' || value.length > 80) return DEFAULT_ZONE;
  try { return new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone; }
  catch { return DEFAULT_ZONE; }
}

export function reminderSlot(now, timeZone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(now);
  const p = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const time = p.hour + ':' + p.minute;
  return { time, slot: p.year + '-' + p.month + '-' + p.day + '_' + time };
}

function owns(record, subscription) {
  return record?.subscription.keys.p256dh === subscription.keys.p256dh &&
    record.subscription.keys.auth === subscription.keys.auth;
}

function trustedOrigin(req) {
  // Chrome/Firefox can provide exact same-origin metadata even when deployment
  // ingress rewrites Host. Legacy browsers must send a matching Origin.
  const site = req.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  try { return new URL(req.get('origin')).host === req.get('host'); }
  catch { return false; }
}

const notify = (send, subscription, body, tag, TTL) => send(subscription, JSON.stringify({
  title: 'Dijital Kütüphanem · Okuma Vakti', body, tag, url: '/?tab=today'
}), { TTL, urgency: 'normal', timeout: 6_000 });

export function mountPushRoutes(app, {
  publicKey, initialRows = [], persist, send, clock = () => new Date(), interval = setInterval
}) {
  const entries = new Map();
  for (const old of Array.isArray(initialRows) ? initialRows.slice(0, LIMIT) : []) {
    const subscription = cleanPushSubscription(old?.subscription);
    const times = reminderTimes(old?.reminderTimes);
    // Older versions could register schedules via the test button. Never treat
    // those ambiguous rows as explicit opt-ins; reconnection requires consent.
    if (subscription && times && typeof old.optedIn === 'boolean') {
      entries.set(subscription.endpoint, { subscription, reminderTimes: times,
        optedIn: old.optedIn && times.length > 0, timeZone: reminderTimeZone(old.timeZone),
        lastNotifiedSlot: old.lastNotifiedSlot, lastTestAt: Number(old.lastTestAt) || 0,
        updatedAt: Number(old.updatedAt) || 0 });
    }
  }

  const save = () => persist([...entries.values()]);
  const checked = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!publicKey) { res.status(503).json({ error: 'Sunucuda bildirim servisi yapılandırılmamış.' }); return null; }
    if (!trustedOrigin(req) || !req.is('application/json')) {
      res.status(403).json({ error: 'Bildirim isteğini uygulamanın kendi adresinden yapın.' }); return null;
    }
    const subscription = cleanPushSubscription(req.body?.subscription);
    if (!subscription) { res.status(400).json({ error: 'Bu cihazın geçerli tarayıcı aboneliği gerekli.' }); return null; }
    return subscription;
  };

  app.get('/api/push-public-key', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!publicKey) return res.status(503).json({ error: 'Sunucuda bildirim servisi yapılandırılmamış.' });
    return res.json({ publicKey });
  });

  app.post('/api/save-subscription', (req, res) => {
    const subscription = checked(req, res);
    if (!subscription) return;
    const optedIn = req.body?.enabled;
    const times = reminderTimes(req.body?.reminderTimes);
    if (typeof optedIn !== 'boolean' || !times) return res.status(400).json({ error: 'Bildirim saatleri veya tercihi geçersiz.' });
    const id = subscription.endpoint;
    const old = entries.get(id);
    if (old && !owns(old, subscription)) return res.status(403).json({ error: 'Cihaz aboneliği eşleşmiyor.' });
    if (!old && entries.size >= LIMIT) return res.status(503).json({ error: 'Bildirim kaydı şu anda yapılamıyor.' });
    const testOnly = req.body?.testOnly === true;
    if (testOnly && old) return res.json({ success: true });
    const next = {
      ...old, subscription, reminderTimes: optedIn && !testOnly ? times : [],
      optedIn: optedIn && !testOnly && times.length > 0, timeZone: reminderTimeZone(req.body.timeZone),
      updatedAt: clock().getTime()
    };
    entries.set(id, next);
    try { save(); } catch {
      if (old) entries.set(id, old); else entries.delete(id);
      return res.status(503).json({ error: 'Cihaz tercihleri sunucuya yazılamadı.' });
    }
    return res.json({ success: true });
  });

  app.post('/api/remove-subscription', (req, res) => {
    const subscription = checked(req, res);
    if (!subscription) return;
    const old = entries.get(subscription.endpoint);
    if (old && !owns(old, subscription)) return res.status(403).json({ error: 'Cihaz aboneliği eşleşmiyor.' });
    if (old) {
      entries.delete(subscription.endpoint);
      try { save(); } catch {
        entries.set(subscription.endpoint, old);
        return res.status(503).json({ error: 'Cihaz kaydı sunucudan silinemedi.' });
      }
    }
    return res.json({ success: true });
  });

  app.post('/api/send-test-push', async (req, res) => {
    const subscription = checked(req, res);
    if (!subscription) return;
    const record = entries.get(subscription.endpoint);
    if (!owns(record, subscription)) return res.status(404).json({ error: 'Bu cihaz için bildirim bağlantısı kurulmadı.' });
    const t = clock().getTime();
    if (record.lastTestAt && t - record.lastTestAt < TEST_COOLDOWN) {
      return res.status(429).json({ error: 'Yeni test bildirimi için bir dakika bekleyin.' });
    }
    record.lastTestAt = t;
    try {
      await notify(send, subscription, 'Bu, yalnızca bu cihaz için gönderilen deneme bildirimidir.', 'dk-test-' + t, 90);
      return res.json({ success: true });
    } catch (error) {
      if ([404, 410].includes(error?.statusCode) && entries.get(subscription.endpoint) === record) {
        entries.delete(subscription.endpoint);
        try { save(); } catch { /* expiration still clears the live process */ }
      }
      return res.status(502).json({ error: 'Tarayıcı bildirim servisi deneme bildirimini kabul etmedi.' });
    }
  });

  let busy = false;
  async function tick() {
    if (!publicKey || busy) return;
    busy = true;
    try {
      const now = clock();
      let modified = false;
      for (const [id, item] of entries) {
        if (!item.optedIn) {
          if (now.getTime() - item.updatedAt > TEST_REGISTRATION_AGE) { entries.delete(id); modified = true; }
          continue;
        }
        const { time, slot } = reminderSlot(now, item.timeZone);
        if (!item.reminderTimes.includes(time) || item.lastNotifiedSlot === slot) continue;
        item.lastNotifiedSlot = slot;
        modified = true;
        try { await notify(send, item.subscription, 'Günlük okuma hedefiniz için hatırlatma.', 'dk-reminder-' + slot, 15 * 60); }
        catch (error) {
          if ([404, 410].includes(error?.statusCode) && entries.get(id) === item) entries.delete(id);
        }
      }
      if (modified) try { save(); } catch { /* instance state is not durable */ }
    } finally { busy = false; }
  }
  const timer = interval(() => void tick(), 30_000);
  return { tick, stop: () => clearInterval(timer) };
}
