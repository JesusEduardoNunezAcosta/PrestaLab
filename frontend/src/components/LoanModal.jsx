import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Calendar, AlertCircle, X, Clock, Minus, Plus, QrCode } from 'lucide-react';
import { loanService } from '../api';
import { getLocalDateString } from '../utils/dateFormat';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80';

const REASON_SUGGESTIONS = [
  'Práctica de laboratorio',
  'Proyecto de materia',
  'Investigación o tesis',
  'Calibración y pruebas',
];

function LoanModalForm({ equipment, qrExpireMinutes = 15, onClose, onSuccess }) {
  const [startDate] = useState(() => getLocalDateString());
  const [expectedReturnDate, setExpectedReturnDate] = useState(() =>
    getLocalDateString(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))
  );
  const [quantity, setQuantity] = useState(1);
  const [requestReason, setRequestReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const dateInvalid = Boolean(startDate && expectedReturnDate && expectedReturnDate < startDate);
  const daysDiff = dateInvalid
    ? 0
    : Math.max(
        1,
        Math.round(
          (new Date(expectedReturnDate) - new Date(startDate)) / (1000 * 60 * 60 * 24)
        )
      );

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (dateInvalid) {
      setError('La fecha de devolución debe ser igual o posterior a la fecha de inicio.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      const createdLoan = await loanService.requestLoan({
        equipment_id: equipment.id,
        quantity: parseInt(quantity, 10),
        start_date: startDate,
        expected_return_date: expectedReturnDate,
        request_reason: requestReason,
      });
      onSuccess(createdLoan);
    } catch (err) {
      setError(
        err.response?.data?.detail || 'No pudimos registrar la solicitud. Intenta de nuevo.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      key={`loan-panel-${equipment.id}`}
      initial={{ opacity: 0, scale: 0.96, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: 12 }}
      transition={{ type: 'spring', bounce: 0, duration: 0.32 }}
      onClick={(e) => e.stopPropagation()}
      className="bg-white dark:bg-[#1e2024] rounded-[20px] max-w-lg w-full p-6 sm:p-7 space-y-5 shadow-2xl border border-black/[0.08] dark:border-white/[0.10] my-auto max-h-[92vh] overflow-y-auto"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-black/[0.08] dark:border-white/[0.09]">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-[10px] bg-[#efeff4] dark:bg-[#23252a] overflow-hidden border border-black/[0.06] dark:border-white/[0.08] shrink-0">
            <img
              src={equipment.initial_photo_url || FALLBACK_IMAGE}
              alt={equipment.name}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <h3
              id="loan-modal-title"
              className="text-[17px] font-semibold tracking-[-0.015em] text-[#1d1d1f] dark:text-[#f5f5f7] leading-snug truncate"
            >
              Solicitar préstamo
            </h3>
            <div className="flex items-center gap-1.5 text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] mt-0.5 min-w-0">
              <span className="truncate">{equipment.name}</span>
              <span className="shrink-0">·</span>
              <span className="text-[#1d7a36] dark:text-[#30d158] font-medium tabular-nums shrink-0">
                {equipment.available_quantity} disponibles
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar solicitud"
          className="w-8 h-8 rounded-full bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#2c2e35] dark:hover:bg-[#363840] text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] flex items-center justify-center shrink-0 pressable"
        >
          <X className="w-4 h-4" />
        </button>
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
        {/* Quantity Stepper */}
        <div>
          <label
            htmlFor="loan-quantity"
            className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
          >
            Cantidad requerida
          </label>
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center bg-[#f2f2f7] dark:bg-[#23252a] rounded-[10px] p-1 border border-black/[0.06] dark:border-white/[0.08]">
              <button
                type="button"
                aria-label="Disminuir cantidad"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-8 h-8 rounded-[8px] bg-white hover:bg-[#fafafa] dark:bg-[#32343c] dark:hover:bg-[#3c3e47] disabled:opacity-40 text-[#1d1d1f] dark:text-[#f5f5f7] flex items-center justify-center shadow-xs pressable"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                id="loan-quantity"
                type="number"
                min="1"
                max={equipment.available_quantity}
                value={quantity}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10) || 1;
                  setQuantity(Math.min(equipment.available_quantity, Math.max(1, val)));
                }}
                className="w-12 text-center text-[14px] font-semibold bg-transparent border-none focus:outline-none text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums"
              />
              <button
                type="button"
                aria-label="Aumentar cantidad"
                disabled={quantity >= equipment.available_quantity}
                onClick={() =>
                  setQuantity((q) => Math.min(equipment.available_quantity, q + 1))
                }
                className="w-8 h-8 rounded-[8px] bg-white hover:bg-[#fafafa] dark:bg-[#32343c] dark:hover:bg-[#3c3e47] disabled:opacity-40 text-[#1d1d1f] dark:text-[#f5f5f7] flex items-center justify-center shadow-xs pressable"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <span className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] tabular-nums">
              Máximo {equipment.available_quantity}{' '}
              {equipment.available_quantity === 1 ? 'unidad' : 'unidades'}
            </span>
          </div>
        </div>

        {/* Pickup Window + Return Date */}
        <div className="rounded-xl bg-[#0071e3]/[0.06] dark:bg-[#0a84ff]/[0.12] border border-[#0071e3]/15 dark:border-[#0a84ff]/25 p-3.5 flex items-start gap-2.5 text-[12px]">
          <QrCode className="w-4 h-4 text-[#0071e3] dark:text-[#0a84ff] shrink-0 mt-0.5" />
          <p className="text-[#1d1d1f] dark:text-[#f5f5f7] leading-relaxed">
            <strong>Reserva presencial con pase QR:</strong> al confirmar se apartarán las
            unidades por{' '}
            <strong className="tabular-nums">{qrExpireMinutes} minutos</strong> para que pases al
            laboratorio a escanear tu código QR.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="loan-start-date"
              className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
            >
              Inicio (recolección inmediata)
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-[#86868b] dark:text-[#8e8e93] absolute left-3 top-3 pointer-events-none" />
              <input
                id="loan-start-date"
                type="date"
                value={startDate}
                readOnly
                disabled
                className="w-full h-10 pl-9 pr-3 text-[13px] bg-[#f2f2f7] dark:bg-[#23252a]/70 rounded-[10px] border border-transparent text-[#6e6e73] dark:text-[#a1a1a6] tabular-nums cursor-not-allowed"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="loan-end-date"
              className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1.5"
            >
              Devolución estimada
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-[#86868b] dark:text-[#8e8e93] absolute left-3 top-3 pointer-events-none" />
              <input
                id="loan-end-date"
                type="date"
                min={startDate}
                value={expectedReturnDate}
                onChange={(e) => setExpectedReturnDate(e.target.value)}
                required
                className={`w-full h-10 pl-9 pr-3 text-[13px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border focus:bg-white dark:focus:bg-[#16171a] focus:outline-none focus:ring-4 text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums transition-colors ${
                  dateInvalid
                    ? 'border-[#d70015] dark:border-[#ff453a] focus:border-[#d70015] focus:ring-[#d70015]/12'
                    : 'border-transparent focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20'
                }`}
              />
            </div>
          </div>
        </div>

        {/* Duration feedback */}
        <div
          className={`px-3.5 py-2 rounded-[10px] text-[12px] font-medium flex items-center gap-2 ${
            dateInvalid
              ? 'bg-[#ffebea] dark:bg-[#ff453a]/15 text-[#d70015] dark:text-[#ff6961]'
              : 'bg-[#f5f5f7] dark:bg-[#23252a] text-[#6e6e73] dark:text-[#a1a1a6]'
          }`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" />
          {dateInvalid ? (
            <span>La fecha de devolución no puede ser anterior al inicio.</span>
          ) : (
            <span className="tabular-nums">
              Duración programada:{' '}
              <strong className="text-[#1d1d1f] dark:text-[#f5f5f7]">{daysDiff}</strong>{' '}
              {daysDiff === 1 ? 'día' : 'días'}
            </span>
          )}
        </div>

        {/* Reason */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="loan-reason"
              className="text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7]"
            >
              Motivo o proyecto
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-2">
            {REASON_SUGGESTIONS.map((sug) => (
              <button
                type="button"
                key={sug}
                onClick={() => setRequestReason(sug)}
                className={`text-[11px] font-medium px-2.5 py-1 rounded-full pressable ${
                  requestReason === sug
                    ? 'bg-[#1d1d1f] dark:bg-[#f5f5f7] text-white dark:text-[#111214]'
                    : 'bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#23252a] dark:hover:bg-[#2c2e35] text-[#1d1d1f] dark:text-[#f5f5f7]'
                }`}
              >
                {sug}
              </button>
            ))}
          </div>

          <textarea
            id="loan-reason"
            rows="3"
            placeholder="Describe la práctica de laboratorio, materia o proyecto..."
            value={requestReason}
            onChange={(e) => setRequestReason(e.target.value)}
            required
            className="w-full p-3 text-[13px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#16171a] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] leading-relaxed transition-colors"
          />
        </div>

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
            disabled={loading || dateInvalid}
            className="h-10 px-5 rounded-[10px] bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white text-[13px] font-medium inline-flex items-center gap-1.5 pressable disabled:opacity-50"
          >
            <QrCode className="w-4 h-4" aria-hidden="true" />
            <span>{loading ? 'Generando QR...' : 'Solicitar y generar QR'}</span>
          </button>
        </div>
      </form>
    </motion.div>
  );
}

export default function LoanModal({ equipment, qrExpireMinutes = 15, onClose, onSuccess }) {
  useEffect(() => {
    if (!equipment) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [equipment, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {equipment && (
        <motion.div
          key="loan-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/35 dark:bg-black/60 backdrop-blur-sm apple-scrim overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="loan-modal-title"
        >
          <LoanModalForm
            key={equipment.id}
            equipment={equipment}
            qrExpireMinutes={qrExpireMinutes}
            onClose={onClose}
            onSuccess={onSuccess}
          />
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
