import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Keyboard,
  MapPin,
  QrCode,
  RotateCcw,
  Settings,
  ShieldAlert,
  User,
  VideoOff,
  X,
} from 'lucide-react';
import { loanService, settingsService } from '../api';
import {
  computePickupCountdown,
  formatDateOnly,
  formatLoanFolio,
} from '../utils/dateFormat';
import PhotoCaptureField from './PhotoCaptureField';

const FALLBACK_IMAGE = '/media/equipment/osciloscopio-tektronix.jpg';

function extractCodeInput(raw) {
  const cleaned = String(raw || '').trim().toUpperCase();
  if (cleaned.startsWith('PRESTALAB:')) {
    return cleaned.slice('PRESTALAB:'.length).trim();
  }
  return cleaned;
}

export default function AdminQrScannerModal({
  open,
  onClose,
  onLoanUpdated,
  showToast,
  pickupSettings,
  onSettingsUpdated,
  user,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const scanCanvasRef = useRef(null);
  const detectorRef = useRef(null);
  const lastScanAtRef = useRef(0);
  const codeInputRef = useRef(null);

  const [codeInput, setCodeInput] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [foundLoan, setFoundLoan] = useState(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const [showEvidence, setShowEvidence] = useState(false);
  const [checkoutPhotoUrl, setCheckoutPhotoUrl] = useState('');
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submittingAction, setSubmittingAction] = useState(false);

  const [showSettings, setShowSettings] = useState(false);
  const [expireMinutesDraft, setExpireMinutesDraft] = useState(() =>
    String(pickupSettings?.qr_expire_minutes || 15)
  );
  const [savingSettings, setSavingSettings] = useState(false);

  const [nowMs, setNowMs] = useState(() => Date.now());

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const lookupCode = useCallback(
    async (rawCode) => {
      const normalized = extractCodeInput(rawCode);
      if (!normalized) {
        setLookupError('Ingresa o escanea un código de pedido.');
        return;
      }
      setLookingUp(true);
      setLookupError('');
      try {
        const loan = await loanService.lookupByPickupCode(normalized);
        setFoundLoan(loan);
        setCodeInput(loan.pickup_code || normalized);
        setShowEvidence(false);
        setCheckoutPhotoUrl('');
        setCheckoutNotes('');
        setAdminNotes('');
        stopCamera();
      } catch (err) {
        setFoundLoan(null);
        setLookupError(
          err.response?.data?.detail ||
            'No se encontró ningún pedido con ese código QR o número de pedido.'
        );
      } finally {
        setLookingUp(false);
      }
    },
    [stopCamera]
  );

  const scanFrame = useCallback(async () => {
    const video = videoRef.current;
    if (!streamRef.current || !video) return;

    const now = performance.now();
    if (video.readyState >= 2 && video.videoWidth > 0 && now - lastScanAtRef.current >= 90) {
      lastScanAtRef.current = now;

      let detectedRaw = '';

      if (detectorRef.current) {
        try {
          const codes = await detectorRef.current.detect(video);
          if (codes && codes.length > 0 && codes[0]?.rawValue) {
            detectedRaw = codes[0].rawValue;
          }
        } catch {
          // Fall back to jsQR below
        }
      }

      if (!detectedRaw) {
        if (!scanCanvasRef.current) {
          scanCanvasRef.current = document.createElement('canvas');
        }
        const canvas = scanCanvasRef.current;
        const maxSide = 640;
        const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
        const width = Math.max(1, Math.round(video.videoWidth * scale));
        const height = Math.max(1, Math.round(video.videoHeight * scale));
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, width, height);
          const imageData = ctx.getImageData(0, 0, width, height);
          const qrResult = jsQR(imageData.data, width, height, {
            inversionAttempts: 'attemptBoth',
          });
          if (qrResult && qrResult.data) {
            detectedRaw = qrResult.data;
          }
        }
      }

      if (detectedRaw) {
        await lookupCode(detectedRaw);
        return;
      }
    }

    if (streamRef.current) {
      rafRef.current = window.requestAnimationFrame(scanFrame);
    }
  }, [lookupCode]);

  const startCamera = useCallback(async () => {
    setCameraError('');
    setLookupError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Este navegador no permite acceso a la cámara. Usa un escáner USB o ingresa el código manual.'
      );
      return;
    }

    try {
      if (!detectorRef.current && typeof window !== 'undefined' && 'BarcodeDetector' in window) {
        try {
          detectorRef.current = new window.BarcodeDetector({ formats: ['qr_code'] });
        } catch {
          detectorRef.current = null;
        }
      }

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = stream;
      setCameraActive(true);
      window.requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        rafRef.current = window.requestAnimationFrame(scanFrame);
      });
    } catch {
      setCameraError(
        'No se detectó cámara o se denegó el permiso. Puedes usar un escáner QR USB/Bluetooth o teclear el código de pedido.'
      );
      stopCamera();
    }
  }, [scanFrame, stopCamera]);

  // Reset state & autofocus input when modal opens/closes
  useEffect(() => {
    if (!open) {
      stopCamera();
      setFoundLoan(null);
      setCodeInput('');
      setLookupError('');
      setCameraError('');
      setShowEvidence(false);
      setCheckoutPhotoUrl('');
      setCheckoutNotes('');
      setAdminNotes('');
      setShowSettings(false);
      return undefined;
    }

    setExpireMinutesDraft(String(pickupSettings?.qr_expire_minutes || 15));
    const focusTimer = window.setTimeout(() => {
      codeInputRef.current?.focus();
    }, 120);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      stopCamera();
    };
  }, [open, onClose, stopCamera, pickupSettings?.qr_expire_minutes]);

  // Tick live countdown when previewing a pending loan
  useEffect(() => {
    if (!open || !foundLoan || foundLoan.status !== 'PENDIENTE' || !foundLoan.qr_expires_at) {
      return undefined;
    }
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [open, foundLoan]);

  const handleManualSubmit = (e) => {
    e.preventDefault();
    lookupCode(codeInput);
  };

  const handleResetScan = () => {
    setFoundLoan(null);
    setCodeInput('');
    setLookupError('');
    setShowEvidence(false);
    setCheckoutPhotoUrl('');
    setCheckoutNotes('');
    setAdminNotes('');
    window.setTimeout(() => {
      codeInputRef.current?.focus();
    }, 50);
  };

  const handleConfirmPickup = async () => {
    if (!foundLoan) return;
    setSubmittingAction(true);
    setLookupError('');
    try {
      const updated = await loanService.confirmPickupByCode(
        foundLoan.pickup_code || formatLoanFolio(foundLoan.id),
        {
          admin_notes: adminNotes.trim() || null,
          checkout_photo_url: checkoutPhotoUrl || null,
          checkout_notes: checkoutNotes.trim() || null,
        }
      );
      setFoundLoan(updated);
      if (onLoanUpdated) await onLoanUpdated(updated);
      if (showToast) {
        showToast(
          'success',
          'Entrega confirmada',
          `Se aceptó ${formatLoanFolio(updated.id)} (${updated.equipment?.name}).`
        );
      }
    } catch (err) {
      const msg = err.response?.data?.detail || 'No se pudo confirmar la entrega del equipo.';
      setLookupError(msg);
      if (err.response?.status === 409) {
        // Refresh the previewed record so expired/already-approved state shows cleanly
        loanService
          .lookupByPickupCode(foundLoan.pickup_code || formatLoanFolio(foundLoan.id))
          .then((fresh) => setFoundLoan(fresh))
          .catch(() => {});
      }
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleRejectPickup = async () => {
    if (!foundLoan) return;
    setSubmittingAction(true);
    setLookupError('');
    try {
      const updated = await loanService.updateStatus(
        foundLoan.id,
        'RECHAZADO',
        adminNotes.trim() || 'Rechazado en mostrador al revisar solicitud'
      );
      setFoundLoan(updated);
      if (onLoanUpdated) await onLoanUpdated(updated);
      if (showToast) {
        showToast(
          'info',
          'Solicitud rechazada',
          `Se rechazó ${formatLoanFolio(updated.id)} y se liberó el stock reservado.`
        );
      }
    } catch (err) {
      setLookupError(err.response?.data?.detail || 'No se pudo rechazar la solicitud.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    const parsed = parseInt(expireMinutesDraft, 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 240) {
      setLookupError('El tiempo límite debe estar entre 1 y 240 minutos.');
      return;
    }
    setSavingSettings(true);
    setLookupError('');
    try {
      const updated = await settingsService.updatePickupSettings(parsed);
      if (onSettingsUpdated) onSettingsUpdated(updated);
      setShowSettings(false);
      if (showToast) {
        showToast(
          'success',
          'Tiempo límite actualizado',
          `Los nuevos códigos QR vencerán a los ${updated.qr_expire_minutes} minutos.`
        );
      }
    } catch (err) {
      setLookupError(err.response?.data?.detail || 'No se pudo actualizar la configuración.');
    } finally {
      setSavingSettings(false);
    }
  };

  if (typeof document === 'undefined') return null;

  const activeQrMinutes = pickupSettings?.qr_expire_minutes || 15;
  const countdown = foundLoan
    ? computePickupCountdown(foundLoan.qr_expires_at, nowMs, activeQrMinutes)
    : null;
  const isLoanExpired =
    foundLoan &&
    (foundLoan.status === 'EXPIRADO' ||
      (foundLoan.status === 'PENDIENTE' && countdown?.hasExpiry && countdown?.isExpired));
  const canConfirm =
    Boolean(foundLoan) &&
    foundLoan.status === 'PENDIENTE' &&
    !isLoanExpired &&
    foundLoan.student?.status !== 'blocked';

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="admin-qr-scanner-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/40 dark:bg-black/65 backdrop-blur-sm apple-scrim overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-qr-scanner-title"
        >
          <motion.div
            key="admin-qr-scanner-panel"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#1e2024] rounded-[22px] max-w-xl w-full p-6 space-y-5 shadow-2xl border border-black/[0.08] dark:border-white/[0.10] my-auto max-h-[94vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-black/[0.08] dark:border-white/[0.09]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-[12px] bg-[#0071e3]/10 dark:bg-[#0a84ff]/15 text-[#0071e3] dark:text-[#0a84ff] flex items-center justify-center shrink-0">
                  <QrCode className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3
                    id="admin-qr-scanner-title"
                    className="text-[17px] font-semibold tracking-[-0.015em] text-[#1d1d1f] dark:text-[#f5f5f7] truncate"
                  >
                    Validar entrega por QR o código
                  </h3>
                  <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] truncate">
                    {user?.career_short_name ? `${user.career_short_name} · ` : ''}
                    Cámara web, lector QR USB/Bluetooth o captura manual
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowSettings((prev) => !prev)}
                  aria-expanded={showSettings}
                  title="Configurar tiempo límite de QR"
                  className={`h-8 px-2.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1 pressable ${
                    showSettings
                      ? 'bg-[#0071e3]/12 dark:bg-[#0a84ff]/20 text-[#0071e3] dark:text-[#409cff]'
                      : 'bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#2c2e35] dark:hover:bg-[#363840] text-[#6e6e73] dark:text-[#a1a1a6]'
                  }`}
                >
                  <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="tabular-nums">{activeQrMinutes} min</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar escáner QR"
                  className="w-8 h-8 rounded-full bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#2c2e35] dark:hover:bg-[#363840] text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] flex items-center justify-center pressable"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Admin QR Expiration Setting Bar */}
            <AnimatePresence>
              {showSettings && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleSaveSettings}
                  className="overflow-hidden"
                >
                  <div className="rounded-xl bg-[#f5f5f7] dark:bg-[#23252a] border border-black/[0.06] dark:border-white/[0.08] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <label
                        htmlFor="qr-expire-minutes-input"
                        className="block text-[12px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]"
                      >
                        Tiempo límite de recolección QR (minutos)
                      </label>
                      <p className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">
                        Aplica a las nuevas solicitudes (1 a 240 min).
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        id="qr-expire-minutes-input"
                        type="number"
                        min="1"
                        max="240"
                        value={expireMinutesDraft}
                        onChange={(e) => setExpireMinutesDraft(e.target.value)}
                        className="w-20 h-9 px-2.5 text-center text-[13px] font-mono font-semibold bg-white dark:bg-[#16171a] rounded-[9px] border border-black/[0.10] dark:border-white/[0.12] text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums focus:outline-none focus:border-[#0071e3] dark:focus:border-[#0a84ff]"
                      />
                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="h-9 px-3.5 rounded-[9px] bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white text-[12px] font-medium pressable disabled:opacity-50"
                      >
                        {savingSettings ? 'Guardando...' : 'Guardar'}
                      </button>
                    </div>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Unified HID Scanner & Manual Code Input */}
            <form onSubmit={handleManualSubmit} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="qr-manual-code-input"
                  className="text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] inline-flex items-center gap-1.5"
                >
                  <Keyboard className="w-3.5 h-3.5 text-[#0071e3] dark:text-[#0a84ff]" />
                  <span>Código de pedido (escaner USB / manual)</span>
                </label>
                <span className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">
                  Ej. PR-0042-7K9M
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  ref={codeInputRef}
                  id="qr-manual-code-input"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Escanea con lector o escribe PR-0001-XXXX..."
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  className="flex-1 h-10 px-3.5 font-mono text-[13px] tracking-wide uppercase bg-[#f5f5f7] dark:bg-[#23252a] rounded-[10px] border border-transparent focus:bg-white dark:focus:bg-[#16171a] focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder:normal-case placeholder:tracking-normal placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
                />
                <button
                  type="submit"
                  disabled={lookingUp || !codeInput.trim()}
                  className="h-10 px-4 rounded-[10px] bg-[#1d1d1f] hover:bg-[#3a3a3c] dark:bg-[#f5f5f7] dark:hover:bg-white text-white dark:text-[#111214] text-[13px] font-medium whitespace-nowrap pressable disabled:opacity-45"
                >
                  {lookingUp ? 'Buscando...' : 'Buscar'}
                </button>
              </div>
            </form>

            {/* Camera QR Scanner Area */}
            {!foundLoan && (
              <div className="space-y-2.5">
                {cameraActive ? (
                  <div className="rounded-2xl border border-black/[0.10] dark:border-white/[0.12] bg-[#0b0c0e] overflow-hidden p-2.5 space-y-2.5">
                    <div className="relative rounded-xl overflow-hidden bg-black aspect-[16/10]">
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        className="w-full h-full object-cover"
                      />
                      {/* Viewfinder corner guides */}
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <div className="w-44 h-44 sm:w-48 sm:h-48 relative">
                          <span className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-[#0a84ff] rounded-tl-md" />
                          <span className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-[#0a84ff] rounded-tr-md" />
                          <span className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-[#0a84ff] rounded-bl-md" />
                          <span className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-[#0a84ff] rounded-br-md" />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 px-1">
                      <span className="text-[12px] text-[#d1d1d6]">
                        Apunta la cámara al código QR del estudiante
                      </span>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="h-8 px-3 rounded-[8px] bg-white/12 hover:bg-white/20 text-[12px] font-medium text-white inline-flex items-center gap-1.5 pressable"
                      >
                        <VideoOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Detener cámara</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="w-full h-11 rounded-[12px] border border-dashed border-[#0071e3]/45 dark:border-[#0a84ff]/45 bg-[#0071e3]/[0.05] dark:bg-[#0a84ff]/[0.08] hover:bg-[#0071e3]/[0.09] dark:hover:bg-[#0a84ff]/[0.14] text-[#0071e3] dark:text-[#409cff] text-[13px] font-semibold inline-flex items-center justify-center gap-2 pressable"
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    <span>Abrir cámara para escanear QR</span>
                  </button>
                )}

                {cameraError && (
                  <p
                    role="status"
                    className="text-[12px] font-medium text-[#b25000] dark:text-[#ff9f0a] leading-relaxed"
                  >
                    {cameraError}
                  </p>
                )}
              </div>
            )}

            {/* Lookup or Action Error */}
            <AnimatePresence>
              {lookupError && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  role="alert"
                  className="p-3.5 rounded-[12px] bg-[#ffebea] dark:bg-[#ff453a]/15 border border-[#d70015]/20 dark:border-[#ff453a]/30 flex items-start gap-2.5 text-[#d70015] dark:text-[#ff6961] text-[12px] font-medium"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{lookupError}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Instant Verification Preview Card */}
            {foundLoan && (
              <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.10] bg-[#f5f5f7] dark:bg-[#23252a] p-4 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[12px] font-bold text-[#1d1d1f] dark:text-[#f5f5f7]">
                        {foundLoan.pickup_code || formatLoanFolio(foundLoan.id)}
                      </span>
                      {foundLoan.status === 'PENDIENTE' && !isLoanExpired && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#fff4e5] dark:bg-[#ff9f0a]/15 text-[#b25000] dark:text-[#ffb340]">
                          <Clock className="w-3 h-3" />
                          <span className="font-mono tabular-nums">
                            {countdown?.hasExpiry ? countdown.formatted : 'Vigente'}
                          </span>
                        </span>
                      )}
                      {foundLoan.status === 'APROBADO' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#eaf7ee] dark:bg-[#30d158]/15 text-[#1d7a36] dark:text-[#30d158]">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Entregado / Aprobado</span>
                        </span>
                      )}
                      {isLoanExpired && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#ffebea] dark:bg-[#ff453a]/15 text-[#d70015] dark:text-[#ff6961]">
                          <AlertCircle className="w-3 h-3" />
                          <span>Expirado</span>
                        </span>
                      )}
                      {(foundLoan.status === 'RECHAZADO' ||
                        foundLoan.status === 'CANCELADO' ||
                        foundLoan.status === 'DEVUELTO') && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-black/[0.06] dark:bg-white/[0.10] text-[#6e6e73] dark:text-[#a1a1a6]">
                          {foundLoan.status}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetScan}
                    className="h-7 px-2.5 rounded-[7px] bg-white hover:bg-[#fafafa] dark:bg-[#2c2e35] dark:hover:bg-[#363840] border border-black/[0.08] dark:border-white/[0.10] text-[11px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] inline-flex items-center gap-1 pressable"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Otro código</span>
                  </button>
                </div>

                {/* Equipment & Student Summary */}
                <div className="rounded-xl bg-white dark:bg-[#1e2024] p-3.5 border border-black/[0.06] dark:border-white/[0.08] flex items-start gap-3.5">
                  <div className="w-16 h-16 rounded-[10px] bg-[#efeff4] dark:bg-[#23252a] overflow-hidden shrink-0">
                    <img
                      src={foundLoan.equipment?.initial_photo_url || FALLBACK_IMAGE}
                      alt={foundLoan.equipment?.name || 'Equipo'}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-[14px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] leading-snug">
                      {foundLoan.equipment?.name}{' '}
                      <span className="text-[12px] font-mono text-[#6e6e73] dark:text-[#a1a1a6]">
                        · {foundLoan.quantity} u.
                      </span>
                    </p>
                    <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] inline-flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {foundLoan.student?.full_name}
                        {foundLoan.student?.student_id_number
                          ? ` (${foundLoan.student.student_id_number})`
                          : ''}
                      </span>
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {foundLoan.equipment?.location || 'Laboratorio central'}
                      </span>
                      <span>Devolución: {formatDateOnly(foundLoan.expected_return_date)}</span>
                    </div>
                  </div>
                </div>

                {foundLoan.request_reason && (
                  <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6]">
                    <strong className="text-[#1d1d1f] dark:text-[#f5f5f7]">Motivo:</strong>{' '}
                    {foundLoan.request_reason}
                  </p>
                )}

                {/* Blocked Student Warning */}
                {foundLoan.student?.status === 'blocked' && (
                  <div className="rounded-xl bg-[#ffebea] dark:bg-[#ff453a]/15 border border-[#d70015]/25 p-3 flex items-start gap-2.5 text-[12px] text-[#d70015] dark:text-[#ff6961]">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      La cuenta de este estudiante está sancionada y no puede retirar equipo.
                    </span>
                  </div>
                )}

                {/* Expired / Already Closed Status Message */}
                {foundLoan.status === 'APROBADO' && (
                  <div className="rounded-xl bg-[#eaf7ee] dark:bg-[#30d158]/15 border border-[#1d7a36]/20 p-3 flex items-center justify-between gap-3">
                    <span className="text-[12px] font-medium text-[#1d7a36] dark:text-[#30d158]">
                      Entrega validada correctamente. Puedes continuar con el siguiente pedido.
                    </span>
                    <button
                      type="button"
                      onClick={handleResetScan}
                      className="h-8 px-3 rounded-[8px] bg-[#1d7a36] hover:bg-[#19692e] text-white text-[12px] font-medium whitespace-nowrap pressable"
                    >
                      Escanear siguiente
                    </button>
                  </div>
                )}

                {isLoanExpired && (
                  <div className="rounded-xl bg-[#ffebea] dark:bg-[#ff453a]/15 border border-[#d70015]/20 p-3 text-[12px] text-[#d70015] dark:text-[#ff6961]">
                    El tiempo límite del QR venció y el stock reservado regresó al catálogo. Pide al
                    estudiante generar una nueva solicitud.
                  </div>
                )}

                {/* Optional Checkout Evidence & Confirm / Reject Actions */}
                {foundLoan.status === 'PENDIENTE' && !isLoanExpired && (
                  <div className="space-y-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowEvidence((prev) => !prev)}
                      className="text-[12px] font-medium text-[#0071e3] dark:text-[#0a84ff] hover:underline"
                    >
                      {showEvidence
                        ? 'Ocultar evidencia y notas de entrega'
                        : '+ Agregar foto o notas de entrega (opcional)'}
                    </button>

                    {showEvidence && (
                      <div className="space-y-3 rounded-xl bg-white dark:bg-[#1e2024] p-3.5 border border-black/[0.06] dark:border-white/[0.08]">
                        <PhotoCaptureField
                          id="qr-checkout-photo"
                          label="Fotografía de salida (opcional)"
                          hint="JPG / PNG / WEBP"
                          readyText="Evidencia de salida lista"
                          value={checkoutPhotoUrl}
                          onChange={setCheckoutPhotoUrl}
                          onUploadingChange={setUploadingPhoto}
                        />
                        <div>
                          <label
                            htmlFor="qr-checkout-notes"
                            className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1"
                          >
                            Observaciones físicas al entregar
                          </label>
                          <input
                            id="qr-checkout-notes"
                            type="text"
                            placeholder="Ej. Incluye sondas, pantalla sin rayaduras..."
                            value={checkoutNotes}
                            onChange={(e) => setCheckoutNotes(e.target.value)}
                            className="w-full h-9 px-3 text-[12px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[9px] border border-transparent focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none text-[#1d1d1f] dark:text-[#f5f5f7]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="qr-admin-notes"
                            className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] mb-1"
                          >
                            Nota administrativa
                          </label>
                          <input
                            id="qr-admin-notes"
                            type="text"
                            placeholder="Opcional..."
                            value={adminNotes}
                            onChange={(e) => setAdminNotes(e.target.value)}
                            className="w-full h-9 px-3 text-[12px] bg-[#f5f5f7] dark:bg-[#23252a] rounded-[9px] border border-transparent focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none text-[#1d1d1f] dark:text-[#f5f5f7]"
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={!canConfirm || submittingAction || uploadingPhoto}
                        onClick={handleConfirmPickup}
                        className="flex-1 h-10 px-4 rounded-[10px] bg-[#1d7a36] hover:bg-[#19692e] dark:bg-[#28a745] dark:hover:bg-[#30b850] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 pressable disabled:opacity-50"
                      >
                        <Check className="w-4 h-4" />
                        <span>
                          {submittingAction ? 'Validando...' : 'Confirmar entrega y aceptar'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={submittingAction || uploadingPhoto}
                        onClick={handleRejectPickup}
                        className="h-10 px-4 rounded-[10px] bg-[#ffebea] hover:bg-[#ffd8d6] dark:bg-[#ff453a]/16 dark:hover:bg-[#ff453a]/24 text-[#d70015] dark:text-[#ff6961] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 pressable disabled:opacity-50"
                      >
                        <X className="w-4 h-4" />
                        <span>Rechazar</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
