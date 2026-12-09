import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { mountPushRoutes, reminderSlot, reminderTimes } from '../src/server/pushNotifications.mjs';

const mk = n => ({
  endpoint: 'https://fcm.googleapis.com/fcm/send/synthetic-device-' + n,
  keys: {
    p256dh: Buffer.concat([Buffer.from([4]), Buffer.alloc(64, n)]).toString('base64url'),
    auth: Buffer.alloc(16, n).toString('base64url')
  }
});

function harness() {
  const routes = new Map(); const outbound = []; let snapshot;
  let now = new Date('2026-12-09T18:30:00Z');
  const app = { get: (p, h) => routes.set(p, h), post: (p, h) => routes.set(p, h) };
  const mounted = mountPushRoutes(app, {
    publicKey: 'mock-key', initialRows: [{ subscription: mk(3), reminderTimes: ['21:30'] }],
    persist: rows => { snapshot = structuredClone(rows); },
    send: async (subscription, raw) => outbound.push({ subscription, payload: JSON.parse(raw) }),
    clock: () => now, interval: () => undefined
  });
  return { ...mounted, outbound, snapshot: () => snapshot, time: n => { now = n; },
    async request(path, body, site = 'same-origin') {
      const response = { code: 200, payload: null, setHeader() {},
        status(n) { this.code = n; return this; }, json(value) { this.payload = value; return this; } };
      await routes.get(path)({ body, get: name => name === 'sec-fetch-site' ? site : undefined,
        is: value => value === 'application/json' }, response);
      return response;
    }
  };
}

test('test push is scoped to one registered device and leaves reminder hours unchanged', async () => {
  const h = harness(), a = mk(1), b = mk(2);
  assert.equal((await h.request('/api/send-test-push', {})).code, 400);
  await h.request('/api/save-subscription', { subscription: a, enabled: true, reminderTimes: ['21:30'], timeZone: 'Europe/Istanbul' });
  await h.request('/api/save-subscription', { subscription: b, enabled: false, reminderTimes: [], testOnly: true });
  await h.request('/api/save-subscription', { subscription: a, enabled: false, reminderTimes: [], testOnly: true });
  assert.deepEqual(h.snapshot().map(x => x.optedIn), [true, false]);
  assert.equal((await h.request('/api/send-test-push', { subscription: a })).payload.success, true);
  assert.deepEqual(h.outbound.map(x => x.subscription.endpoint), [a.endpoint]);
  assert.equal((await h.request('/api/send-test-push', { subscription: a })).code, 429);
  await h.tick(); await h.tick();
  assert.equal(h.outbound.length, 2);
  assert(h.outbound[1].payload.tag.startsWith('dk-reminder-'));
});

test('an explicitly empty schedule sends nothing and stopping removes only that device', async () => {
  const h = harness(), a = mk(1), b = mk(2);
  await h.request('/api/save-subscription', { subscription: a, enabled: true, reminderTimes: [], timeZone: 'Europe/Istanbul' });
  await h.request('/api/save-subscription', { subscription: b, enabled: true, reminderTimes: ['18:30'], timeZone: 'UTC' });
  await h.request('/api/remove-subscription', { subscription: b });
  await h.tick();
  assert.equal(h.outbound.length, 0);
  assert.deepEqual(h.snapshot().map(x => x.subscription.endpoint), [a.endpoint]);
  assert.equal(reminderSlot(new Date('2026-12-09T21:00:00Z'), 'Europe/Istanbul').slot, '2026-12-10_00:00');
  assert.equal(reminderTimes(['25:10']), null);
});

test('service worker displays a push and preserves same-origin navigation', async () => {
  const handlers = {}; let shown; let opened;
  const self = { location: { origin: 'https://library.example' },
    addEventListener: (name, handler) => { handlers[name] = handler; },
    registration: { showNotification: async (title, options) => { shown = { title, options }; } },
    clients: { matchAll: async () => [], openWindow: async url => { opened = url; } }
  };
  runInNewContext(readFileSync(new URL('../public/notifications-sw.js', import.meta.url), 'utf8'), { self, URL, console });
  let wait;
  handlers.push({ data: { json: () => ({ title: 'Deneme', body: 'Bir deneme', url: '/?tab=today' }) }, waitUntil: p => { wait = p; } });
  await wait;
  assert.equal(shown.title, 'Deneme');
  handlers.notificationclick({ notification: { close() {}, data: shown.options.data }, waitUntil: p => { wait = p; } });
  await wait;
  assert.equal(opened, 'https://library.example/?tab=today');
});
