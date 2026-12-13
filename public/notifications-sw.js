// Loaded only by this library's Workbox service worker. Reading reminders are retired.
async function retireReadingNotifications() {
  try {
    const push = await self.registration.pushManager?.getSubscription();
    if (push) await push.unsubscribe();
  } catch { /* Local push capability may not be available. */ }
  try {
    const notifications = await self.registration.getNotifications();
    for (const n of notifications) {
      if (/^(reading-reminder|reading-test|app-notification)/.test(n.tag)) n.close();
    }
  } catch { /* Some browsers do not expose existing notifications. */ }
}
self.addEventListener('activate', event => event.waitUntil(retireReadingNotifications()));
self.addEventListener('push', event => event.waitUntil(retireReadingNotifications()));
