import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Star, AlertCircle, ShieldAlert, X } from 'lucide-react';
import { loanService } from '../api';
import PhotoCaptureField from './PhotoCaptureField';

const FALLBACK_IMAGE = '/media/equipment/osciloscopio-tektronix.jpg';

const RATING_META = {
  5: { label: 'Excelente — completo y sin detalles', color: 'text-[#1d7a36] dark:text-[#30d158]' },
  4: { label: 'Buen estado — uso normal', color: 'text-[#0071e3] dark:text-[#0a84ff]' },
  3: { label: 'Aceptable — requiere limpieza o ajuste', color: 'text-[#b25000] dark:text-[#ff9f0a]' },
  2: { label: 'Deficiente — accesorio faltante o daño menor', color: 'text-[#b25000] dark:text-[#ff9f0a]' },
  1: { label: 'Grave — inoperativo o daño severo', color: 'text-[#d70015] dark:text-[#ff453a]' },
};

const QUICK_OBSERVATIONS = [
  'Accesorios completos',
  'Funcionalidad verificada',
  'Limpio y en estuche',
  'Falta accesorio o cable',
  'Daño estético visible',
];

function ReturnModalForm({ loan, onClose, onSuccess }) {
  const [returnPhotoUrl, setReturnPhotoUrl] = useState('');
  const [returnRating, setReturnRating] = useState(5);
  const [returnComments, setReturnComments] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [shouldBlockStudent, setShouldBlockStudent] = useState(false);
  const [suspensionReason, setSuspensionReason] = useState('');

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const addQuickObservation = (text) => {
    if (!returnComments.includes(text)) {
      setReturnComments((prev) => (prev ? `${prev} · ${text}` : text));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!returnComments.trim()) {
      setError('Añade observaciones sobre el estado en que regresa el equipo.');
      return;
    }
    if (shouldBlockStudent && suspensionReason.trim().length < 4) {
      setError('Indica el motivo de la sanción (mínimo 4 caracteres).');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      await loanService.processReturn(loan.id, {
        return_photo_url: returnPhotoUrl || null,
        return_rating: parseInt(returnRating, 10),
        return_comments: returnComments.trim(),
        admin_notes: adminNotes.trim() || null,
        update_student_status: shouldBlockStudent ? 'blocked' : null,
        ...(shouldBlockStudent ? { suspension_reason: suspensionReason.trim() } : {}),
      });
      onSuccess();
    } catch (err) {
      setError(
        err.response?.data?.detail || 'Error al registrar la devolución del equipo.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      key={`return-panel-${loan.id}`}
      initial={{ opacity: 0, scale: 0.96, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: 12 }}
      transition={{ type: 'spring', bounce: 0, duration: 0.32 }}
      onClick={(e) => e.stopPropagation()}
      className="bg-white dark:bg-[#1e2024] rounded-[20px] max-w-2xl w-full p-6 sm:p-7 space-y-5 shadow-2xl border border-black/[0.08] dark:border-white/[0.10] max-h-[92vh] overflow-y-auto my-auto"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-black/[0.08] dark:border-white/[0.09]">
        <div>
          <h3
            id="return-modal-title"
            className="text-[19px] font-bold tracking-[-0.02em] text-[#1d1d1f] dark:text-[#f5f5f7]"
          >
            Registrar devolución
          </h3>
          <p className="text-[13px] text-[#6e6e73] dark:text-[#a1a1a6] mt-0.5">
            {loan.equipment.name} · Solicitante:{' '}
            <strong className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
              {loan.student.full_name}
            </strong>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar inspección"
          className="w-8 h-8 rounded-full bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#2c2e35] dark:hover:bg-[#363840] text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] flex items-center justify-center shrink-0 pressable"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Side-by-Side Inspection Comparison */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-3.5 rounded-2xl bg-[#f5f5f7] dark:bg-[#23252a] border border-black/[0.06] dark:border-white/[0.08] space-y-2.5">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">Estado inicial</span>
            <span className="font-mono text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">
              {loan.equipment.serial_number || 'Sin serie'}
            </span>
          </div>
          <div className="aspect-[16/10] rounded-xl bg-[#e8e8ed] dark:bg-[#16171a] overflow-hidden border border-black/[0.06] dark:border-white/[0.08]">
            <img
              src={loan.equipment.initial_photo_url || FALLBACK_IMAGE}
              alt="Foto inicial"
              className="w-full h-full object-cover"
            />
          </div>
          <p className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">
            Ubicación:{' '}
            <span className="text-[#1d1d1f] dark:text-[#f5f5f7] font-medium">
              {loan.equipment.location}
            </span>
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#f5f5f7] dark:bg-[#23252a] border border-black/[0.06] dark:border-white/[0.08] space-y-2.5 flex flex-col justify-between">
          <PhotoCaptureField
            id="return-photo-capture"
            label="Evidencia de devolución"
            hint="Cámara o archivo"
            readyText="Evidencia lista para guardar"
            value={returnPhotoUrl}
            onChange={(url) => setReturnPhotoUrl(url || '')}
            onUploadingChange={setUploading}
            disabled={submitting}
          />

          <p className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">
            Documenta el estado físico y accesorios al recibir.
          </p>
        </div>
      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            role="alert"
            className="p-3.5 rounded-[12px] bg-[#ffebea] dark:bg-[#ff453a]/15 border border-[#d70015]/20 dark:border-[#ff453a]/30 flex items-start gap-2.5 text-[#d70015] dark:text-[#ff6961] text-[12px] font-medium"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Star Rating */}
        <div className="p-3.5 rounded-2xl bg-[#f5f5f7] dark:bg-[#23252a] border border-black/[0.06] dark:border-white/[0.08] space-y-2">
          <span className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
            Calificación de recepción
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <div
              className="flex items-center gap-1"
              role="radiogroup"
              aria-label="Calificación del 1 al 5"
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  aria-label={`${star} ${star === 1 ? 'estrella' : 'estrellas'}`}
                  aria-checked={returnRating === star}
                  role="radio"
                  onClick={() => setReturnRating(star)}
                  className="p-1 rounded-[8px] pressable"
                >
                  <Star
                    className={`w-6 h-6 transition-colors ${
                      star <= returnRating
                        ? 'text-[#d97706] dark:text-[#ff9f0a] fill-[#d97706] dark:fill-[#ff9f0a]'
                        : 'text-[#d1d1d6] dark:text-[#48484a] hover:text-[#aeaeb2]'
                    }`}
                  />
                </button>
              ))}
            </div>
            <span className={`text-[12px] font-medium ${RATING_META[returnRating].color}`}>
              {RATING_META[returnRating].label}
            </span>
          </div>
        </div>

        {/* Comments */}
        <div>
          <label
            htmlFor="return-comments"
            className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
          >
            Observaciones de entrega
          </label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {QUICK_OBSERVATIONS.map((obs) => (
              <button
                type="button"
                key={obs}
                onClick={() => addQuickObservation(obs)}
                className="text-[11px] font-medium px-2.5 py-1 bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#23252a] dark:hover:bg-[#2c2e35] text-[#1d1d1f] dark:text-[#f5f5f7] rounded-full pressable"
              >
                {obs}
              </button>
            ))}
          </div>
          <textarea
            id="return-comments"
            rows="3"
            required
            placeholder="Describe el estado funcional, accesorios recibidos y observaciones..."
            value={returnComments}
            onChange={(e) => setReturnComments(e.target.value)}
            className="w-full p-3 text-[13px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#16171a] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] leading-relaxed transition-colors"
          />
        </div>

        {/* Optional Admin Notes */}
        <div>
          <label
            htmlFor="return-admin-notes"
            className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
          >
            Notas internas (opcional)
          </label>
          <input
            id="return-admin-notes"
            type="text"
            placeholder="Ej. Requiere recalibración antes del próximo préstamo"
            value={adminNotes}
            onChange={(e) => setAdminNotes(e.target.value)}
            className="w-full h-10 px-3 text-[13px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#16171a] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
          />
        </div>

        {/* Block Student Toggle */}
        {loan.student?.role !== 'admin' && (
        <div
          className={`p-3.5 rounded-2xl border transition-colors ${
            shouldBlockStudent
              ? 'bg-[#ffebea] dark:bg-[#ff453a]/14 border-[#d70015]/25 dark:border-[#ff453a]/30'
              : 'bg-[#f5f5f7] dark:bg-[#23252a] border-black/[0.06] dark:border-white/[0.08]'
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-[13px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] flex items-center gap-1.5">
                <ShieldAlert
                  className={`w-4 h-4 ${
                    shouldBlockStudent
                      ? 'text-[#d70015] dark:text-[#ff453a]'
                      : 'text-[#6e6e73] dark:text-[#a1a1a6]'
                  }`}
                />
                <span>Sancionar cuenta del estudiante</span>
              </p>
              <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] leading-relaxed">
                Bloquea futuras solicitudes de préstamo por daño o incumplimiento grave.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={shouldBlockStudent}
              aria-label="Sancionar cuenta del estudiante"
              onClick={() => setShouldBlockStudent((prev) => !prev)}
              className={`relative inline-flex h-[24px] w-[42px] shrink-0 rounded-full transition-colors duration-200 pressable ${
                shouldBlockStudent
                  ? 'bg-[#d70015] dark:bg-[#ff453a]'
                  : 'bg-black/[0.20] dark:bg-white/[0.22]'
              }`}
            >
              <span
                className={`inline-block h-[20px] w-[20px] rounded-full bg-white shadow-sm transform transition-transform duration-200 mt-[2px] ${
                  shouldBlockStudent ? 'translate-x-[20px]' : 'translate-x-[2px]'
                }`}
              />
            </button>
          </div>

          {shouldBlockStudent && (
            <div className="mt-3 pt-3 border-t border-[#d70015]/20 dark:border-[#ff453a]/25">
              <label
                htmlFor="return-suspension-reason"
                className="block text-[12px] font-medium text-[#d70015] dark:text-[#ff6961] mb-1.5"
              >
                Motivo de la sanción
              </label>
              <input
                id="return-suspension-reason"
                type="text"
                required={shouldBlockStudent}
                placeholder="Ej. Entrega con componente faltante o daño en sonda"
                value={suspensionReason}
                onChange={(e) => setSuspensionReason(e.target.value)}
                className="w-full h-10 px-3 text-[13px] bg-white dark:bg-[#16171a] rounded-[10px] border border-[#d70015]/30 dark:border-[#ff453a]/40 focus:outline-none focus:border-[#d70015] dark:focus:border-[#ff453a] text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93]"
              />
            </div>
          )}
        </div>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-black/[0.08] dark:border-white/[0.09]">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-[10px] bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#2c2e35] dark:hover:bg-[#363840] text-[#1d1d1f] dark:text-[#f5f5f7] text-[13px] font-medium pressable"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting || uploading}
            className="h-10 px-5 rounded-[10px] bg-[#1d7a36] hover:bg-[#19692e] dark:bg-[#28a745] dark:hover:bg-[#30b850] text-white text-[13px] font-medium pressable disabled:opacity-50"
          >
            {submitting ? 'Guardando...' : 'Completar devolución'}
          </button>
        </div>
      </form>
    </motion.div>
  );
}

export default function ReturnModal({ loan, onClose, onSuccess }) {
  useEffect(() => {
    if (!loan) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loan, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {loan && (
        <motion.div
          key="return-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/35 dark:bg-black/60 backdrop-blur-sm apple-scrim overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="return-modal-title"
        >
          <ReturnModalForm
            key={loan.id}
            loan={loan}
            onClose={onClose}
            onSuccess={onSuccess}
          />
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
