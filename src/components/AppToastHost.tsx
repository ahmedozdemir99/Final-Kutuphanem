import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AppToastMessage, subscribeAppToasts } from '../lib/appToast';

export const AppToastHost: React.FC = () => {
  const [toasts, setToasts] = useState<AppToastMessage[]>([]);

  useEffect(() => {
    const timers = new Map<number, ReturnType<typeof setTimeout>>();

    const unsubscribe = subscribeAppToasts(toast => {
      setToasts(prev => [...prev.slice(-2), toast]);
      const timer = setTimeout(() => {
        setToasts(prev => prev.filter(item => item.id !== toast.id));
        timers.delete(toast.id);
      }, toast.durationMs);
      timers.set(toast.id, timer);
    });

    return () => {
      unsubscribe();
      timers.forEach(timer => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-[120] w-[min(92vw,28rem)] space-y-2 pointer-events-none"
    >
      <AnimatePresence>
        {toasts.map(toast => {
          const isError = toast.tone === 'error';
          const isSuccess = toast.tone === 'success';
          return (
            <motion.div
              key={toast.id}
              role={isError ? 'alert' : 'status'}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 shadow-2xl backdrop-blur-md text-xs font-medium ${
                isError
                  ? 'border-rose-300/60 bg-[#742C3C] text-white dark:border-rose-500/40 dark:bg-[#4F1C28]'
                  : isSuccess
                    ? 'border-sky-300/60 bg-blue-800 text-white dark:border-sky-500/40 dark:bg-blue-900'
                    : 'border-[#84A0C4]/45 bg-[#F4F7FB] text-[#202634] dark:border-[#84A0C4]/35 dark:bg-[#191C23] dark:text-[#E0E9F5]'
              }`}
            >
              {isError ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-200" aria-hidden="true" />
              ) : isSuccess ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-sky-200" aria-hidden="true" />
              ) : (
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#426BA0] dark:text-[#AFC8E9]" aria-hidden="true" />
              )}
              <span className="flex-1 leading-relaxed">{toast.message}</span>
              <button
                type="button"
                onClick={() => setToasts(prev => prev.filter(item => item.id !== toast.id))}
                aria-label="Bildirimi kapat"
                className="p-1 rounded-lg opacity-75 hover:opacity-100 transition-opacity shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
