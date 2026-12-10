/** Leave room for Firestore encoding and fields preserved by the existing merge write. */
export const MANUAL_CLOUD_BACKUP_LIMIT_BYTES = 850_000;

export const MANUAL_CLOUD_BACKUP_LIMIT_MESSAGE =
  'Bulut yedeği boyut sınırını aşıyor. Önceki bulut yedeği değiştirilmedi. Tüm kayıt ve dosyaları saklamak için “Tam Yedek İndir (.ZIP)” seçeneğini kullanın.';

export function measureManualCloudBackup(snapshot: unknown) {
  const byteSize = new TextEncoder().encode(JSON.stringify(snapshot)).byteLength;
  return { byteSize, fits: byteSize <= MANUAL_CLOUD_BACKUP_LIMIT_BYTES };
}
