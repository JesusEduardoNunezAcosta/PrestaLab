import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  QrCode,
  X,
  XCircle,
} from 'lucide-react';
import {
  computePickupCountdown,
  formatDateOnly,
  formatLoanFolio,
} from '../utils/dateFormat';

function QrPassContent({ loan, qrExpireMinutes = 15, onClose, onExpired }) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrError, setQrError] = useState('');
  const [copied, setCopied] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const expiredNotifiedLoanIdRef = useRef(null);
  const copyTimerRef = useRef(null);

  const pickupCode = loan.pickup_code || formatLoanFolio(loan.id);
  const qrPayload = `PRESTALAB:${pickupCode}`;
  const countdown = computePickupCountdown(loan.qr_expires_at, nowMs, qrExpireMinutes);

  const isPending = loan.status === 'PENDIENTE';
  const isApproved = loan.status === 'APROBADO';
  const isExpired =
    loan.status === 'EXPIRADO' || (isPending && countdown.hasExpiry && countdown.isExpired);
  const isClosed = loan.status === 'RECHAZADO' || loan.status === 'CANCELADO';

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 260,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#1d1d1f',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) {
          setQrDataUrl(url);
          setQrError('');
        }
      })
      .catch(() => {
        if (active) {
          setQrError('No se pudo renderizar la imagen QR. Usa el código de pedido manual.');
        }
      });

    return () => {
      active = false;
    };
  }, [qrPayload]);

  useEffect(() => {
    if (!isPending || !loan.qr_expires_at) return undefined;
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [isPending, loan.qr_expires_at]);

  useEffect(() => {
    if (
      isPending &&
      countdown.hasExpiry &&
      countdown.isExpired &&
      expiredNotifiedLoanIdRef.current !== loan.id
    ) {
      expiredNotifiedLoanIdRef.current = loan.id;
      if (onExpired) {
        onExpired(loan.id);
      }
    }
  }, [isPending, countdown.hasExpiry, countdown.isExpired, loan.id, onExpired]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyCode = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(pickupCode);
      } else {
        const helper = document.createElement('textarea');
        helper.value = pickupCode;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        document.execCommand('copy');
        document.body.removeChild(helper);
      }
      setCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const progressColor =
    countdown.tone === 'urgent' || countdown.tone === 'expired'
      ? 'bg-[#d70015] dark:bg-[#ff453a]'
      : countdown.tone === 'warning'
        ? 'bg-[#d97706] dark:bg-[#ff9f0a]'
        : 'bg-[#0071e3] dark:bg-[#0a84ff]';

  const timerTextColor =
    countdown.tone === 'urgent' || countdown.tone === 'expired'
      ? 'text-[#d70015] dark:text-[#ff6961]'
      : countdown.tone === 'warning'
        ? 'text-[#b25000] dark:text-[#ffb340]'
        : 'text-[#0071e3] dark:text-[#409cff]';

  return (
    <motion.div
      key={`qr-pass-panel-${loan.id}`}
      initial={{ opacity: 0, scale: 0.96, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96, y: 12 }}
      transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
      onClick={(e) => e.stopPropagation()}
      className="bg-white dark:bg-[#1e2024] rounded-[22px] max-w-md w-full p-6 space-y-5 shadow-2xl border border-black/[0.08] dark:border-white/[0.10] my-auto max-h-[94vh] overflow-y-auto"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 pb-4 border-b border-black/[0.08] dark:border-white/[0.09]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-[12px] bg-[#0071e3]/10 dark:bg-[#0a84ff]/15 text-[#0071e3] dark:text-[#0a84ff] flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3
              id="qr-pass-title"
              className="text-[17px] font-semibold tracking-[-0.015em] text-[#1d1d1f] dark:text-[#f5f5f7] truncate"
            >
              Pase QR de recolección
            </h3>
            <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] truncate">
              {formatLoanFolio(loan.id)} · {loan.equipment?.name}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar pase QR"
          className="w-8 h-8 rounded-full bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#2c2e35] dark:hover:bg-[#363840] text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] flex items-center justify-center shrink-0 pressable"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Live Status Banner */}
      {isApproved ? (
        <div className="rounded-2xl bg-[#eaf7ee] dark:bg-[#30d158]/15 border border-[#1d7a36]/20 dark:border-[#30d158]/30 p-4 flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-[#1d7a36] dark:text-[#30d158] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-[14px] font-semibold text-[#1d7a36] dark:text-[#30d158]">
              Entrega confirmada y préstamo activo
            </p>
            <p className="text-[12px] text-[#1d1d1f] dark:text-[#f5f5f7] leading-relaxed">
              El administrador verificó tu código QR. Recuerda devolver el equipo antes del{' '}
              <strong>{formatDateOnly(loan.expected_return_date)}</strong>.
            </p>
          </div>
        </div>
      ) : isExpired ? (
        <div className="rounded-2xl bg-[#ffebea] dark:bg-[#ff453a]/15 border border-[#d70015]/20 dark:border-[#ff453a]/30 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#d70015] dark:text-[#ff6961] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-[14px] font-semibold text-[#d70015] dark:text-[#ff6961]">
              Tiempo de recolección expirado
            </p>
            <p className="text-[12px] text-[#1d1d1f] dark:text-[#f5f5f7] leading-relaxed">
              Esta reserva venció y las unidades apartadas se liberaron automáticamente al inventario.
              Puedes generar una nueva solicitud desde el catálogo cuando vayas a recogerlo.
            </p>
          </div>
        </div>
      ) : isClosed ? (
        <div className="rounded-2xl bg-[#f5f5f7] dark:bg-[#23252a] border border-black/[0.08] dark:border-white/[0.10] p-4 flex items-start gap-3">
          <XCircle className="w-5 h-5 text-[#6e6e73] dark:text-[#a1a1a6] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-[14px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
              Solicitud {loan.status.toLowerCase()}
            </p>
            <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6]">
              Este código QR ya no se encuentra activo para entrega.
            </p>
          </div>
        </div>
      ) : (
        /* Active Countdown Box */
        <div className="rounded-2xl bg-[#f5f5f7] dark:bg-[#23252a] border border-black/[0.06] dark:border-white/[0.08] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tiempo límite para escanear en laboratorio</span>
            </span>
            <span className={`font-mono text-[18px] font-bold tabular-nums ${timerTextColor}`}>
              {countdown.hasExpiry ? countdown.formatted : `${qrExpireMinutes}:00`}
            </span>
          </div>
          {countdown.hasExpiry && (
            <div
              role="progressbar"
              aria-label="Tiempo restante para escanear código QR"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={countdown.percentRemaining}
              className="h-2 w-full rounded-full bg-black/[0.08] dark:bg-white/[0.10] overflow-hidden"
            >
              <div
                className={`h-full rounded-full transition-all duration-500 ${progressColor}`}
                style={{ width: `${countdown.percentRemaining}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* QR Code Display (always light background quiet zone for optical scanning) */}
      {!isApproved && !isClosed && (
        <div className="flex flex-col items-center space-y-4">
          <div
            className={`p-4 rounded-2xl bg-white border border-black/[0.08] shadow-sm transition-opacity ${
              isExpired ? 'opacity-40 grayscale' : ''
            }`}
          >
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Código QR de recolección ${pickupCode}`}
                className="w-52 h-52 sm:w-56 sm:h-56 block select-none"
              />
            ) : (
              <div className="w-52 h-52 sm:w-56 sm:h-56 rounded-xl bg-[#f2f2f7] flex items-center justify-center text-[12px] text-[#6e6e73] text-center px-4">
                {qrError || 'Generando código QR...'}
              </div>
            )}
          </div>

          {/* Fallback Manual Order Code */}
          <div className="w-full rounded-2xl bg-[#f5f5f7] dark:bg-[#23252a] border border-black/[0.06] dark:border-white/[0.08] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">
                Código manual de pedido (si el QR falla)
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="h-7 px-2.5 rounded-[7px] bg-white hover:bg-[#fafafa] dark:bg-[#2c2e35] dark:hover:bg-[#363840] border border-black/[0.08] dark:border-white/[0.10] text-[11px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] inline-flex items-center gap-1 pressable"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-[#1d7a36] dark:text-[#30d158]" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copiar</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-center font-mono text-[20px] font-bold tracking-[0.12em] text-[#1d1d1f] dark:text-[#f5f5f7] select-all py-0.5">
              {pickupCode}
            </p>
          </div>
        </div>
      )}

      {/* Equipment Summary */}
      <div className="rounded-xl bg-[#f5f5f7] dark:bg-[#23252a] px-4 py-3 space-y-1.5 text-[12px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#6e6e73] dark:text-[#a1a1a6]">Equipo y cantidad</span>
          <span className="font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] text-right truncate">
            {loan.quantity}× {loan.equipment?.name}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#6e6e73] dark:text-[#a1a1a6] inline-flex items-center gap-1">
            <MapPin className="w-3 h-3 shrink-0" />
            Ubicación de entrega
          </span>
          <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7] text-right truncate">
            {loan.equipment?.location || 'Laboratorio central'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#6e6e73] dark:text-[#a1a1a6]">Devolución estimada</span>
          <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums">
            {formatDateOnly(loan.expected_return_date)}
          </span>
        </div>
      </div>

      {!isApproved && !isExpired && !isClosed && (
        <p className="text-[11px] text-center text-[#6e6e73] dark:text-[#a1a1a6] leading-relaxed">
          Presenta este QR al encargado de laboratorio. Si cierras esta ventana, podrás volver a
          abrirlo desde <strong className="text-[#1d1d1f] dark:text-[#f5f5f7]">Mis solicitudes</strong>.
        </p>
      )}

      <button
        type="button"
        onClick={onClose}
        className="w-full h-10 rounded-[10px] bg-[#1d1d1f] hover:bg-[#3a3a3c] dark:bg-[#f5f5f7] dark:hover:bg-white text-white dark:text-[#111214] text-[13px] font-medium pressable"
      >
        {isApproved || isExpired ? 'Listo' : 'Cerrar y conservar en Mis solicitudes'}
      </button>
    </motion.div>
  );
}

export default function QrPassModal({ loan, qrExpireMinutes = 15, onClose, onExpired }) {
  useEffect(() => {
    if (!loan) return undefined;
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
          key="qr-pass-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/40 dark:bg-black/65 backdrop-blur-sm apple-scrim overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-pass-title"
        >
          <QrPassContent
            key={loan.id}
            loan={loan}
            qrExpireMinutes={qrExpireMinutes}
            onClose={onClose}
            onExpired={onExpired}
          />
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
