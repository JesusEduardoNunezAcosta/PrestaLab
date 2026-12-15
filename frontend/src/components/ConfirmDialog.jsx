import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
  children,
}) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) {
        onCancel?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, loading, onCancel]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="confirm-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => {
            if (!loading) onCancel?.();
          }}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/35 dark:bg-black/60 backdrop-blur-sm apple-scrim"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          aria-describedby={description ? 'confirm-dialog-desc' : undefined}
        >
          <motion.div
            key="confirm-panel"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[380px] rounded-[20px] bg-white dark:bg-[#1e2024] border border-black/[0.08] dark:border-white/[0.12] shadow-2xl p-6 space-y-5"
          >
            <div className="space-y-1.5">
              <h3
                id="confirm-dialog-title"
                className="text-[17px] font-semibold tracking-[-0.015em] text-[#1d1d1f] dark:text-[#f5f5f7]"
              >
                {title}
              </h3>
              {description && (
                <p
                  id="confirm-dialog-desc"
                  className="text-[13px] leading-relaxed text-[#6e6e73] dark:text-[#a1a1a6]"
                >
                  {description}
                </p>
              )}
            </div>

            {children}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={onCancel}
                className="h-10 px-4 rounded-[10px] bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#2c2e35] dark:hover:bg-[#363840] text-[13px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] pressable disabled:opacity-50"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={onConfirm}
                className={`h-10 px-4 rounded-[10px] text-[13px] font-medium text-white pressable disabled:opacity-50 ${
                  destructive
                    ? 'bg-[#d70015] hover:bg-[#c20013] dark:bg-[#ff453a] dark:hover:bg-[#ff5e54]'
                    : 'bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff]'
                }`}
              >
                {loading ? 'Procesando...' : confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
