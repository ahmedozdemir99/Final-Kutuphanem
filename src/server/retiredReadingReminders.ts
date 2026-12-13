import type { Express } from 'express';

/** An old installed client must never be able to re-enable this app's reminders. */
export function mountRetiredReadingReminders(app: Pick<Express, 'all'>) {
  const stopped = ['/api/push-public-key', '/api/save-subscription', '/api/send-test-push'];
  app.all(stopped, (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(410).json({ enabled: false, error: 'Okuma bildirimleri kapatıldı.' });
  });
  // Already-installed clients can still finish their own unsubscribe flow.
  app.all('/api/remove-subscription', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ success: true, removed: true, enabled: false });
  });
}
