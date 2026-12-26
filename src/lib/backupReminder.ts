const KEY = 'last_device_backup_at';
export function markBackupDone(now = Date.now()) { try { localStorage.setItem(KEY, String(now)); } catch { /* storage blocked */ } }
/** Whole days since the last complete device backup, or null if none was recorded here. */
export function daysSinceBackup(now = Date.now()): number | null {
  try {
    const at = Number(localStorage.getItem(KEY));
    return at > 0 ? Math.max(0, Math.floor((now - at) / 86_400_000)) : null;
  } catch { return null; }
}
export function backupReminderText(days: number | null): string {
  if (days === null) return 'Bu cihazda henüz tam yedek kaydı yok.';
  return days === 0 ? 'Son tam yedek: bugün.' : `Son tam yedek: ${days} gün önce.`;
}
