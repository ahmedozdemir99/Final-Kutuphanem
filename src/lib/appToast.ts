export type AppToastTone = 'error' | 'info' | 'success';

export interface AppToastMessage {
  id: number;
  message: string;
  tone: AppToastTone;
  durationMs: number;
}

type ToastListener = (toast: AppToastMessage) => void;

const listeners = new Set<ToastListener>();
let nextToastId = 1;

export function notifyAppToast(
  message: string,
  tone: AppToastTone = 'info',
  durationMs = 4200
): void {
  const trimmed = message.trim();
  if (!trimmed) return;
  const payload: AppToastMessage = {
    id: nextToastId++,
    message: trimmed,
    tone,
    durationMs,
  };
  listeners.forEach(listener => listener(payload));
}

export function subscribeAppToasts(listener: ToastListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
