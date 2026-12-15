import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, Star, X } from 'lucide-react';
import { formatLoanFolio, formatShortDateTime } from '../utils/dateFormat';

export default function PhotoEvidenceModal({ loan, onClose }) {
  useEffect(() => {
    if (!loan) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loan, onClose]);

  if (typeof document === 'undefined') return null;

  const checkoutImage = loan?.checkout_photo_url || loan?.equipment?.initial_photo_url;

  return createPortal(
    <AnimatePresence>
      {loan && (
        <motion.div
          key="photo-evidence-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/50 dark:bg-black/75 backdrop-blur-md apple-scrim overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="evidence-modal-title"
        >
          <motion.div
            key={`photo-evidence-panel-${loan.id}`}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl bg-white dark:bg-[#1e2024] rounded-[20px] border border-black/[0.08] dark:border-white/[0.10] shadow-2xl max-h-[90vh] overflow-y-auto my-auto"
          >
            <div className="px-6 py-4 border-b border-black/[0.08] dark:border-white/[0.09] flex items-start justify-between gap-4">
              <div>
                <h2
                  id="evidence-modal-title"
                  className="text-[18px] font-bold tracking-[-0.02em] text-[#1d1d1f] dark:text-[#f5f5f7]"
                >
                  Evidencia fotográfica · {loan.equipment?.name}
                </h2>
                <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] mt-0.5 tabular-nums">
                  <span className="font-mono">{formatLoanFolio(loan.id)}</span> ·{' '}
                  {loan.student?.full_name || 'Estudiante'}
                  {loan.student?.student_id_number
                    ? ` (${loan.student.student_id_number})`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar evidencia fotográfica"
                className="w-8 h-8 rounded-full bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#2c2e35] dark:hover:bg-[#363840] text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] flex items-center justify-center shrink-0 pressable"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-[#f5f5f7] dark:bg-[#23252a] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                    {loan.checkout_photo_url ? 'Entrega registrada' : 'Referencia inicial'}
                  </span>
                  <span className="text-[11px] font-mono text-[#6e6e73] dark:text-[#a1a1a6] tabular-nums">
                    {loan.start_date}
                  </span>
                </div>
                {checkoutImage ? (
                  <img
                    src={checkoutImage}
                    alt={`Referencia de ${loan.equipment?.name || 'equipo'}`}
                    className="w-full aspect-[4/3] object-cover rounded-xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#16171a]"
                  />
                ) : (
                  <div className="w-full aspect-[4/3] rounded-xl border border-dashed border-black/[0.15] dark:border-white/[0.18] flex flex-col items-center justify-center gap-1.5 text-[#86868b] dark:text-[#8e8e93] text-[12px] text-center p-4">
                    <Camera className="w-6 h-6" aria-hidden="true" />
                    <span>Sin fotografía de referencia</span>
                  </div>
                )}
                {loan.checkout_notes && (
                  <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] leading-relaxed">
                    {loan.checkout_notes}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-[#f5f5f7] dark:bg-[#23252a] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                    Recepción / Devolución
                  </span>
                  {loan.actual_return_date && (
                    <span className="text-[11px] font-mono text-[#6e6e73] dark:text-[#a1a1a6] tabular-nums">
                      {formatShortDateTime(loan.actual_return_date)}
                    </span>
                  )}
                </div>
                {loan.return_photo_url ? (
                  <img
                    src={loan.return_photo_url}
                    alt={`Estado al devolver ${loan.equipment?.name || 'equipo'}`}
                    className="w-full aspect-[4/3] object-cover rounded-xl border border-black/[0.06] dark:border-white/[0.08] bg-white dark:bg-[#16171a]"
                  />
                ) : (
                  <div className="w-full aspect-[4/3] rounded-xl border border-dashed border-black/[0.15] dark:border-white/[0.18] flex flex-col items-center justify-center gap-1.5 text-[#86868b] dark:text-[#8e8e93] text-[12px] text-center p-4">
                    <Camera className="w-6 h-6" aria-hidden="true" />
                    <span>
                      {loan.status === 'DEVUELTO'
                        ? 'Sin fotografía registrada al recibir'
                        : 'Pendiente de devolución'}
                    </span>
                  </div>
                )}

                {loan.status === 'DEVUELTO' && (
                  <div className="space-y-1.5 pt-0.5">
                    {loan.return_rating && (
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= loan.return_rating
                                ? 'text-[#d97706] dark:text-[#ff9f0a] fill-[#d97706] dark:fill-[#ff9f0a]'
                                : 'text-[#d1d1d6] dark:text-[#48484a]'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                    {loan.return_comments && (
                      <p className="text-[12px] text-[#1d1d1f] dark:text-[#f5f5f7] leading-relaxed">
                        {loan.return_comments}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
