import { useRef, useState } from 'react';
import { Paperclip } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { notifyAppToast } from '../lib/appToast';
import type { UserBook } from '../types';

export function BookFileButton({ book, compact = false, iconOnly = false }: {
  book: UserBook;
  compact?: boolean;
  iconOnly?: boolean;
}) {
  const { attachBookFile } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const linked = Boolean(book.fileStorageUrl || book.fileName);
  const action = linked ? 'PDF / EPUB Değiştir' : 'PDF / EPUB Bağla';

  return <>
    <button type="button" disabled={saving} title={action}
      aria-label={`${book.title}: ${action}`}
      onClick={() => input.current?.click()}
      className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold text-[#174A70] bg-[#EAF2FA] border-[#B9D0E5] hover:bg-[#D8E8F6] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#247EA8] disabled:opacity-60 dark:bg-[#233B52] dark:border-[#496985] dark:text-[#D9EAF7] dark:hover:bg-[#304F6B] ${iconOnly ? 'w-10' : compact ? 'mt-1.5 w-full' : 'min-h-12 w-full'}`}>
      <Paperclip aria-hidden="true" className="size-3.5 shrink-0" />
      {!iconOnly && <span>{saving ? 'Kaydediliyor…' : compact ? (linked ? 'Dosyayı değiştir' : 'Dosya bağla') : action}</span>}
    </button>
    <input ref={input} type="file" hidden accept=".pdf,.epub,application/pdf,application/epub+zip"
      onChange={async event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (!file || saving) return;
        setSaving(true);
        try {
          await attachBookFile(book.id, file);
          notifyAppToast(linked ? 'Dosya değiştirildi.' : 'Dosya kitaba bağlandı.', 'success');
        } catch (error) {
          notifyAppToast(error instanceof Error ? error.message : 'Dosya kaydedilemedi. Varsa eski bağlantı korunuyor.', 'error');
        } finally {
          setSaving(false);
        }
      }} />
  </>;
}
