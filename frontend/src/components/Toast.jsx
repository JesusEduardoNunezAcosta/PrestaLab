import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      onClose();
    }, toast.duration || 4000);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  const iconMap = {
    success: (
      <CheckCircle2 className="w-[18px] h-[18px] text-[#1d7a36] dark:text-[#30d158] shrink-0 mt-0.5" />
    ),
    error: (
      <AlertCircle className="w-[18px] h-[18px] text-[#d70015] dark:text-[#ff453a] shrink-0 mt-0.5" />
    ),
    info: (
      <Info className="w-[18px] h-[18px] text-[#0071e3] dark:text-[#0a84ff] shrink-0 mt-0.5" />
    ),
  };

  return (
    <div
      className="fixed bottom-5 right-5 z-[70] max-w-sm w-[calc(100vw-2.5rem)] sm:w-full pointer-events-none"
      role="status"
      aria-live="polite"
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            key={`${toast.type}-${toast.title}-${toast.message}`}
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
            className="pointer-events-auto bg-white/95 dark:bg-[#1e2024]/95 backdrop-blur-xl border border-black/[0.09] dark:border-white/[0.12] rounded-2xl shadow-lg px-4 py-3 flex items-start gap-3"
          >
            {iconMap[toast.type || 'info']}
            <div className="flex-1 min-w-0">
              {toast.title && (
                <p className="text-[13px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] leading-snug">
                  {toast.title}
                </p>
              )}
              {toast.message && (
                <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] mt-0.5 leading-relaxed">
                  {toast.message}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar notificación"
              className="text-[#86868b] dark:text-[#8e8e93] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] p-1 rounded-[8px] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] pressable shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
