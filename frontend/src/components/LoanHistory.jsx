import React, { useState, useMemo, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Clock,
  CheckCircle2,
  XCircle,
  User,
  Camera,
  Image as ImageIcon,
  Search,
  AlertTriangle,
  Check,
  X,
  Star,
  Download,
  Ban,
  QrCode,
} from 'lucide-react';
import { loanService } from '../api';
import {
  computeLoanTimeProgress,
  computePickupCountdown,
  formatLoanFolio,
  formatRemainingTime,
  isLoanOverdue,
} from '../utils/dateFormat';
import ConfirmDialog from './ConfirmDialog';
import PhotoEvidenceModal from './PhotoEvidenceModal';

const FALLBACK_IMAGE = '/media/equipment/osciloscopio-tektronix.jpg';

const STEPS = [
  { key: 'PENDIENTE', label: 'Solicitado' },
  { key: 'APROBADO', label: 'En préstamo' },
  { key: 'DEVUELTO', label: 'Devuelto' },
];

function getStepIndex(status) {
  if (status === 'DEVUELTO') return 2;
  if (status === 'APROBADO') return 1;
  return 0;
}

export default function LoanHistory({
  loans,
  loading = false,
  user,
  onOpenReturnModal,
  onOpenExport,
  onOpenQrPass,
  onOpenQrScanner,
  qrExpireMinutes = 15,
  refreshData,
  showToast,
}) {
  const [filter, setFilter] = useState('TODOS');
  const [searchTerm, setSearchTerm] = useState('');
  const [evidenceLoan, setEvidenceLoan] = useState(null);
  const [updatingLoanId, setUpdatingLoanId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isAdmin = user?.role === 'admin';
  const hasPendingQr = loans.some((l) => l.status === 'PENDIENTE' && l.qr_expires_at);

  useEffect(() => {
    const intervalMs = hasPendingQr ? 1000 : 30000;
    const timer = window.setInterval(() => setNowMs(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [hasPendingQr]);

  const totalCount = loans.length;
  const pendingCount = loans.filter((l) => l.status === 'PENDIENTE').length;
  const approvedCount = loans.filter((l) => l.status === 'APROBADO').length;
  const returnedCount = loans.filter((l) => l.status === 'DEVUELTO').length;
  const rejectedCount = loans.filter((l) => l.status === 'RECHAZADO').length;
  const cancelledCount = loans.filter((l) => l.status === 'CANCELADO').length;
  const expiredCount = loans.filter((l) => l.status === 'EXPIRADO').length;

  const handleStatusChange = async (loanId, newStatus) => {
    setUpdatingLoanId(loanId);
    try {
      await loanService.updateStatus(loanId, newStatus);
      refreshData();
    } catch (err) {
      const msg =
        err.response?.data?.detail || 'No pudimos actualizar el estado del préstamo.';
      if (showToast) {
        showToast('error', 'Error al actualizar', msg);
      }
    } finally {
      setUpdatingLoanId(null);
    }
  };

  const confirmCancelLoan = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await loanService.cancelLoan(cancelTarget.id);
      setCancelTarget(null);
      refreshData();
      if (showToast) {
        showToast('info', 'Solicitud cancelada', 'La reserva pendiente fue cancelada correctamente.');
      }
    } catch (err) {
      const msg = err.response?.data?.detail || 'No pudimos cancelar la solicitud.';
      if (showToast) {
        showToast('error', 'Error al cancelar', msg);
      }
    } finally {
      setCancelling(false);
    }
  };

  const filteredLoans = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return loans.filter((loan) => {
      const matchesFilter = filter === 'TODOS' || loan.status === filter;
      const folio = formatLoanFolio(loan.id).toLowerCase();
      const pickupCode = (loan.pickup_code || '').toLowerCase();
      const matchesSearch =
        !term ||
        folio.includes(term) ||
        pickupCode.includes(term) ||
        loan.equipment.name.toLowerCase().includes(term) ||
        (loan.student?.full_name && loan.student.full_name.toLowerCase().includes(term)) ||
        (loan.student?.email && loan.student.email.toLowerCase().includes(term)) ||
        (loan.equipment.serial_number &&
          loan.equipment.serial_number.toLowerCase().includes(term));

      return matchesFilter && matchesSearch;
    });
  }, [loans, filter, searchTerm]);

  const getStatusBadge = (status, overdue = false) => {
    switch (status) {
      case 'PENDIENTE':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#fff4e5] dark:bg-[#ff9f0a]/15 text-[#b25000] dark:text-[#ffb340] border border-[#b25000]/15 dark:border-[#ff9f0a]/25">
            <span className="w-1.5 h-1.5 rounded-full bg-[#d97706] dark:bg-[#ff9f0a]" />
            Pendiente
          </span>
        );
      case 'APROBADO':
        return overdue ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ffebea] dark:bg-[#ff453a]/15 text-[#d70015] dark:text-[#ff6961] border border-[#d70015]/15 dark:border-[#ff453a]/25">
            <span className="w-1.5 h-1.5 rounded-full bg-[#d70015] dark:bg-[#ff453a]" />
            Vencido
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#0071e3]/10 dark:bg-[#0a84ff]/18 text-[#0071e3] dark:text-[#409cff] border border-[#0071e3]/15 dark:border-[#0a84ff]/25">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0071e3] dark:bg-[#0a84ff]" />
            En préstamo
          </span>
        );
      case 'RECHAZADO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ffebea] dark:bg-[#ff453a]/15 text-[#d70015] dark:text-[#ff6961] border border-[#d70015]/15 dark:border-[#ff453a]/25">
            <XCircle className="w-3 h-3" />
            Rechazado
          </span>
        );
      case 'CANCELADO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#f2f2f7] dark:bg-[#23252a] text-[#6e6e73] dark:text-[#a1a1a6] border border-black/[0.08] dark:border-white/[0.10]">
            <Ban className="w-3 h-3" />
            Cancelado
          </span>
        );
      case 'EXPIRADO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ffebea] dark:bg-[#ff453a]/15 text-[#d70015] dark:text-[#ff6961] border border-[#d70015]/15 dark:border-[#ff453a]/25">
            <Clock className="w-3 h-3" />
            Expirado
          </span>
        );
      case 'DEVUELTO':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#eaf7ee] dark:bg-[#30d158]/15 text-[#1d7a36] dark:text-[#30d158] border border-[#1d7a36]/15 dark:border-[#30d158]/25">
            <CheckCircle2 className="w-3 h-3" />
            Devuelto
          </span>
        );
      default:
        return null;
    }
  };

  const getDueWarning = (loan) => {
    if (loan.status !== 'APROBADO' || !loan.expected_return_date) return null;
    const overdue = isLoanOverdue(loan, nowMs);
    const label = formatRemainingTime(loan.expected_return_date, nowMs);
    const progress = computeLoanTimeProgress(loan, nowMs);

    if (overdue) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ffebea] dark:bg-[#ff453a]/15 text-[#d70015] dark:text-[#ff6961] tabular-nums">
          <AlertTriangle className="w-3 h-3" />
          {label}
        </span>
      );
    }
    if (progress.tone === 'urgent') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#fff4e5] dark:bg-[#ff9f0a]/15 text-[#b25000] dark:text-[#ffb340] tabular-nums">
          <Clock className="w-3 h-3" />
          {label}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#f2f2f7] dark:bg-[#23252a] text-[#6e6e73] dark:text-[#a1a1a6] tabular-nums">
        <Clock className="w-3 h-3" />
        {label}
      </span>
    );
  };

  const filterTabs = [
    { id: 'TODOS', label: 'Todos', count: totalCount },
    { id: 'PENDIENTE', label: 'Pendientes', count: pendingCount },
    { id: 'APROBADO', label: 'En préstamo', count: approvedCount },
    { id: 'DEVUELTO', label: 'Devueltos', count: returnedCount },
    { id: 'EXPIRADO', label: 'Expirados', count: expiredCount },
    { id: 'RECHAZADO', label: 'Rechazados', count: rejectedCount },
    { id: 'CANCELADO', label: 'Cancelados', count: cancelledCount },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Operate Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-display text-[#1d1d1f] dark:text-[#f5f5f7]">
            {isAdmin ? 'Préstamos y devoluciones' : 'Mis solicitudes'}
          </h1>
          <p className="text-[14px] text-[#6e6e73] dark:text-[#a1a1a6] mt-1">
            {user?.career_name ? (
              <>
                <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                  {user.career_name}
                </span>
                {' · '}
              </>
            ) : null}
            {isAdmin
              ? 'Revisa solicitudes pendientes, autoriza entregas y registra devoluciones con evidencia.'
              : 'Seguimiento en vivo de tus solicitudes, fechas límite de devolución y evidencia.'}
          </p>
        </div>

        {isAdmin && (onOpenQrScanner || onOpenExport) && (
          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            {onOpenQrScanner && (
              <button
                type="button"
                onClick={onOpenQrScanner}
                className="h-10 px-4 rounded-[10px] bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white text-[13px] font-medium inline-flex items-center justify-center gap-2 pressable shrink-0"
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
                <span>Escanear QR</span>
              </button>
            )}
            {onOpenExport && (
              <button
                type="button"
                onClick={onOpenExport}
                className="h-10 px-4 rounded-[10px] border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#1e2024] hover:bg-[#fafafa] dark:hover:bg-[#2c2e35] text-[13px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] inline-flex items-center justify-center gap-2 pressable shrink-0"
              >
                <Download className="w-4 h-4 text-[#0071e3] dark:text-[#0a84ff]" aria-hidden="true" />
                <span>Exportar CSV / PDF</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Hairline KPI Strip */}
      <div className="apple-surface rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">Total</p>
          <p className="text-[20px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums mt-0.5">
            {totalCount}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">Pendientes</p>
          <p className="text-[20px] font-semibold text-[#b25000] dark:text-[#ff9f0a] tabular-nums mt-0.5">
            {pendingCount}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">En préstamo</p>
          <p className="text-[20px] font-semibold text-[#0071e3] dark:text-[#0a84ff] tabular-nums mt-0.5">
            {approvedCount}
          </p>
        </div>
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">Devueltos</p>
          <p className="text-[20px] font-semibold text-[#1d7a36] dark:text-[#30d158] tabular-nums mt-0.5">
            {returnedCount}
          </p>
        </div>
      </div>

      {/* Unified Toolbar */}
      <div className="apple-surface rounded-2xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#86868b] dark:text-[#8e8e93] absolute left-3.5 top-3 pointer-events-none" />
          <input
            type="text"
            aria-label="Buscar por folio, equipo, solicitante o correo"
            placeholder="Buscar por folio, equipo, solicitante o correo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-10 pl-10 pr-9 text-[13px] bg-[#f2f2f7] hover:bg-[#ebebef] focus:bg-white dark:bg-[#23252a] dark:hover:bg-[#2a2c32] dark:focus:bg-[#1c1e22] rounded-[10px] border border-transparent focus:border-[#0071e3] dark:focus:border-[#0a84ff] focus:outline-none focus:ring-4 focus:ring-[#0071e3]/12 dark:focus:ring-[#0a84ff]/20 text-[#1d1d1f] dark:text-[#f5f5f7] placeholder-[#86868b] dark:placeholder-[#8e8e93] transition-colors"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-2 p-1 text-[#86868b] dark:text-[#8e8e93] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] rounded-[6px] pressable"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Sliding Segmented Filter */}
        <div
          role="tablist"
          aria-label="Filtrar por estado"
          className="flex items-center bg-black/[0.05] dark:bg-white/[0.08] p-1 rounded-[12px] overflow-x-auto"
        >
          {filterTabs.map((tab) => {
            const isActive = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setFilter(tab.id)}
                className={`relative px-3 py-1.5 rounded-[9px] text-[12px] font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 pressable ${
                  isActive
                    ? 'text-[#1d1d1f] dark:text-[#f5f5f7]'
                    : 'text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="loans-filter-pill"
                    transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
                    className="absolute inset-0 bg-white dark:bg-[#2c2e35] rounded-[9px] shadow-[0_1px_3px_rgba(0,0,0,0.08)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.35)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                <span
                  className={`relative z-10 text-[11px] tabular-nums ${
                    isActive
                      ? 'text-[#6e6e73] dark:text-[#a1a1a6]'
                      : 'text-[#86868b] dark:text-[#8e8e93]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Loading Skeletons */}
      {loading && loans.length === 0 ? (
        <div className="space-y-4">
          {[0, 1, 2].map((slot) => (
            <div key={slot} className="apple-surface rounded-2xl p-5 flex gap-4">
              <div className="w-20 h-20 rounded-[12px] skeleton shrink-0" />
              <div className="flex-1 space-y-2.5">
                <div className="h-4 w-40 rounded skeleton" />
                <div className="h-5 w-64 rounded skeleton" />
                <div className="h-3 w-full max-w-md rounded skeleton" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Loans List */
        <div className="space-y-3.5">
          {filteredLoans.map((loan) => {
            const isUpdating = updatingLoanId === loan.id;
            const overdue = isLoanOverdue(loan, nowMs);
            const isActiveFlow =
              loan.status === 'PENDIENTE' || loan.status === 'APROBADO';
            const stepIndex = getStepIndex(loan.status);
            const timeProgress = computeLoanTimeProgress(loan, nowMs);
            const qrCountdown =
              loan.status === 'PENDIENTE' && loan.qr_expires_at
                ? computePickupCountdown(loan.qr_expires_at, nowMs, qrExpireMinutes)
                : null;
            const qrProgressColor =
              qrCountdown?.tone === 'urgent' || qrCountdown?.tone === 'expired'
                ? 'bg-[#d70015] dark:bg-[#ff453a]'
                : qrCountdown?.tone === 'warning'
                  ? 'bg-[#d97706] dark:bg-[#ff9f0a]'
                  : 'bg-[#0071e3] dark:bg-[#0a84ff]';
            const qrTextColor =
              qrCountdown?.tone === 'urgent' || qrCountdown?.tone === 'expired'
                ? 'text-[#d70015] dark:text-[#ff6961]'
                : qrCountdown?.tone === 'warning'
                  ? 'text-[#b25000] dark:text-[#ffb340]'
                  : 'text-[#0071e3] dark:text-[#409cff]';

            const progressBarColor =
              timeProgress.tone === 'overdue'
                ? 'bg-[#d70015] dark:bg-[#ff453a]'
                : timeProgress.tone === 'urgent'
                  ? 'bg-[#d97706] dark:bg-[#ff9f0a]'
                  : timeProgress.tone === 'attention'
                    ? 'bg-[#0071e3] dark:bg-[#0a84ff]'
                    : 'bg-[#1d7a36] dark:bg-[#30d158]';

            const progressTextColor =
              timeProgress.tone === 'overdue'
                ? 'text-[#d70015] dark:text-[#ff6961]'
                : timeProgress.tone === 'urgent'
                  ? 'text-[#b25000] dark:text-[#ffb340]'
                  : 'text-[#1d1d1f] dark:text-[#f5f5f7]';

            return (
              <article
                key={loan.id}
                className="apple-surface rounded-2xl p-5 transition-shadow duration-200 hover:shadow-md"
              >
                <div className="flex flex-col lg:flex-row justify-between gap-5">
                  {/* Left: Equipment & Timeline */}
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <div className="w-20 h-20 rounded-[12px] bg-[#efeff4] dark:bg-[#23252a] overflow-hidden border border-black/[0.06] dark:border-white/[0.08] shrink-0">
                      <img
                        src={loan.equipment.initial_photo_url || FALLBACK_IMAGE}
                        alt={loan.equipment.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="space-y-2.5 flex-1 min-w-0">
                      <div>
                        <span className="text-[11px] font-mono text-[#86868b] dark:text-[#8e8e93]">
                          {formatLoanFolio(loan.id)}
                        </span>
                        <h3 className="text-[16px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] leading-snug">
                          {loan.equipment.name}{' '}
                          <span className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6] tabular-nums">
                            · {loan.quantity} {loan.quantity === 1 ? 'unidad' : 'unidades'}
                          </span>
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">
                          {loan.equipment.category}
                        </span>
                        {getStatusBadge(loan.status, overdue)}
                        {getDueWarning(loan)}
                      </div>

                      {isAdmin && (
                        <div className="inline-flex flex-wrap items-center gap-1.5 text-[12px] text-[#1d1d1f] dark:text-[#f5f5f7] bg-[#f5f5f7] dark:bg-[#23252a] px-3 py-1.5 rounded-[10px]">
                          <User className="w-3.5 h-3.5 text-[#6e6e73] dark:text-[#a1a1a6] shrink-0" />
                          <span className="font-medium">
                            {loan.student?.full_name || 'Estudiante'}
                          </span>
                          <span className="text-[#6e6e73] dark:text-[#a1a1a6]">
                            ({loan.student?.email})
                          </span>
                          {loan.student?.student_id_number && (
                            <span className="font-mono text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">
                              · {loan.student.student_id_number}
                            </span>
                          )}
                        </div>
                      )}

                      {/* 3-step stepper + countdown progress bar for active loans */}
                      {isActiveFlow && (
                        <div className="rounded-xl bg-[#f5f5f7] dark:bg-[#23252a] border border-black/[0.05] dark:border-white/[0.07] p-3 space-y-2.5">
                          <div className="grid grid-cols-3 gap-2">
                            {STEPS.map((step, index) => {
                              const reached = index <= stepIndex;
                              return (
                                <div key={step.key} className="space-y-1">
                                  <div
                                    className={`h-1.5 rounded-full transition-colors ${
                                      reached
                                        ? overdue && step.key === 'APROBADO'
                                          ? 'bg-[#d70015] dark:bg-[#ff453a]'
                                          : 'bg-[#0071e3] dark:bg-[#0a84ff]'
                                        : 'bg-black/[0.08] dark:bg-white/[0.12]'
                                    }`}
                                  />
                                  <p
                                    className={`text-[11px] font-medium truncate ${
                                      reached
                                        ? 'text-[#1d1d1f] dark:text-[#f5f5f7]'
                                        : 'text-[#86868b] dark:text-[#8e8e93]'
                                    }`}
                                  >
                                    {step.label}
                                  </p>
                                </div>
                              );
                            })}
                          </div>

                          {loan.status === 'PENDIENTE' && (loan.pickup_code || qrCountdown?.hasExpiry) && (
                            <div className="space-y-1.5 pt-1 border-t border-black/[0.05] dark:border-white/[0.07]">
                              <div className="flex items-center justify-between gap-2 text-[11px] flex-wrap">
                                <span className="text-[#6e6e73] dark:text-[#a1a1a6] font-medium">
                                  Límite para recoger con QR
                                </span>
                                <span className="flex items-center gap-2">
                                  {loan.pickup_code && (
                                    <span className="font-mono font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                                      {isAdmin ? 'Requiere escaneo QR' : loan.pickup_code}
                                    </span>
                                  )}
                                  {qrCountdown?.hasExpiry && (
                                    <span className={`font-mono tabular-nums font-bold ${qrTextColor}`}>
                                      {qrCountdown.isExpired ? '00:00 · Expirado' : qrCountdown.formatted}
                                    </span>
                                  )}
                                </span>
                              </div>
                              {qrCountdown?.hasExpiry && (
                                <div
                                  role="progressbar"
                                  aria-label={`Tiempo restante para recoger ${loan.equipment.name}`}
                                  aria-valuemin={0}
                                  aria-valuemax={100}
                                  aria-valuenow={qrCountdown.percentRemaining}
                                  className="h-1.5 w-full rounded-full bg-black/[0.08] dark:bg-white/[0.10] overflow-hidden"
                                >
                                  <div
                                    className={`h-full rounded-full transition-all duration-300 ${qrProgressColor}`}
                                    style={{
                                      width: `${
                                        qrCountdown.isExpired ? 100 : qrCountdown.percentRemaining
                                      }%`,
                                    }}
                                  />
                                </div>
                              )}
                            </div>
                          )}

                          {loan.status === 'APROBADO' && (
                            <div className="space-y-1.5 pt-1 border-t border-black/[0.05] dark:border-white/[0.07]">
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="text-[#6e6e73] dark:text-[#a1a1a6] font-medium">
                                  Tiempo restante al vencimiento
                                </span>
                                <span
                                  className={`font-mono tabular-nums font-semibold ${progressTextColor}`}
                                >
                                  {timeProgress.isOverdue
                                    ? '0% · Vencido'
                                    : `${timeProgress.remainingPercent}% · ${timeProgress.label}`}
                                </span>
                              </div>
                              <div
                                role="progressbar"
                                aria-label={`Tiempo restante para devolución de ${loan.equipment.name}`}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={timeProgress.remainingPercent}
                                className="h-1.5 w-full rounded-full bg-black/[0.08] dark:bg-white/[0.10] overflow-hidden"
                              >
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
                                  style={{
                                    width: `${
                                      timeProgress.isOverdue ? 100 : timeProgress.remainingPercent
                                    }%`,
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[12px]">
                        <div className="px-3 py-2 rounded-[10px] bg-[#f5f5f7] dark:bg-[#23252a]">
                          <span className="block text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">
                            Inicio
                          </span>
                          <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums">
                            {loan.start_date}
                          </span>
                        </div>

                        <div className="px-3 py-2 rounded-[10px] bg-[#f5f5f7] dark:bg-[#23252a]">
                          <span className="block text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">
                            Devolución estimada
                          </span>
                          <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums">
                            {loan.expected_return_date}
                          </span>
                        </div>

                        {loan.actual_return_date && (
                          <div className="px-3 py-2 rounded-[10px] bg-[#eaf7ee] dark:bg-[#30d158]/15">
                            <span className="block text-[11px] text-[#1d7a36] dark:text-[#30d158]">
                              Devuelto
                            </span>
                            <span className="font-medium text-[#1d7a36] dark:text-[#30d158] tabular-nums">
                              {new Date(loan.actual_return_date).toLocaleDateString()}
                            </span>
                          </div>
                        )}
                      </div>

                      {loan.request_reason && (
                        <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] pt-0.5">
                          <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                            Motivo:
                          </span>{' '}
                          {loan.request_reason}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Right: Evidence & Actions */}
                  <div className="flex flex-col justify-between items-stretch lg:items-end border-t lg:border-t-0 lg:border-l border-black/[0.08] dark:border-white/[0.09] pt-4 lg:pt-0 lg:pl-5 gap-3 lg:w-[240px] shrink-0">
                    {loan.status === 'DEVUELTO' && (
                      <div className="w-full bg-[#f5f5f7] dark:bg-[#23252a] p-3.5 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-[#6e6e73] dark:text-[#a1a1a6]">
                            Evaluación
                          </span>
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-3.5 h-3.5 ${
                                  star <= (loan.return_rating || 5)
                                    ? 'text-[#d97706] dark:text-[#ff9f0a] fill-[#d97706] dark:fill-[#ff9f0a]'
                                    : 'text-[#d1d1d6] dark:text-[#48484a]'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        {loan.return_comments && (
                          <p className="text-[12px] text-[#1d1d1f] dark:text-[#f5f5f7] leading-relaxed line-clamp-2">
                            {loan.return_comments}
                          </p>
                        )}

                        {(loan.return_photo_url || loan.checkout_photo_url) && (
                          <button
                            type="button"
                            onClick={() => setEvidenceLoan(loan)}
                            className="w-full h-8 flex items-center justify-center gap-1.5 bg-white hover:bg-[#fafafa] dark:bg-[#2c2e35] dark:hover:bg-[#363840] text-[#1d1d1f] dark:text-[#f5f5f7] border border-black/[0.08] dark:border-white/[0.10] rounded-[8px] text-[12px] font-medium pressable"
                          >
                            <ImageIcon className="w-3.5 h-3.5 text-[#0071e3] dark:text-[#0a84ff]" />
                            <span>Ver evidencia</span>
                          </button>
                        )}
                      </div>
                    )}

                    {isAdmin ? (
                      <div className="w-full space-y-2 mt-auto">
                        {loan.status === 'PENDIENTE' && (
                          <div className="space-y-2">
                            {onOpenQrScanner && (
                              <button
                                type="button"
                                disabled={isUpdating || Boolean(qrCountdown?.isExpired)}
                                onClick={onOpenQrScanner}
                                title="Escanear QR o ingresar código de pedido del estudiante"
                                className="w-full h-9 px-3 bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white font-medium text-[12px] rounded-[10px] inline-flex items-center justify-center gap-1.5 pressable disabled:opacity-50"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                                <span>Validar QR / Código</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleStatusChange(loan.id, 'RECHAZADO')}
                              className="w-full h-9 px-3 bg-[#ffebea] hover:bg-[#ffd8d6] dark:bg-[#ff453a]/16 dark:hover:bg-[#ff453a]/24 text-[#d70015] dark:text-[#ff6961] font-medium text-[12px] rounded-[10px] inline-flex items-center justify-center gap-1 pressable disabled:opacity-50"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>{isUpdating ? '...' : 'Rechazar'}</span>
                            </button>
                          </div>
                        )}

                        {loan.status === 'APROBADO' && (
                          <button
                            type="button"
                            onClick={() => onOpenReturnModal(loan)}
                            className="w-full h-9 px-3.5 bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white font-medium text-[12px] rounded-[10px] inline-flex items-center justify-center gap-1.5 pressable"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span>Registrar devolución</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      loan.status === 'PENDIENTE' && (
                        <div className="w-full space-y-2 mt-auto">
                          {loan.pickup_code && onOpenQrPass && (
                            <button
                              type="button"
                              disabled={Boolean(qrCountdown?.isExpired)}
                              onClick={() => onOpenQrPass(loan)}
                              className="w-full h-9 px-3.5 rounded-[10px] bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] disabled:bg-[#e5e5ea] dark:disabled:bg-[#23252a] disabled:text-[#86868b] dark:disabled:text-[#6e6e73] text-white text-[12px] font-medium inline-flex items-center justify-center gap-1.5 pressable"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              <span>{qrCountdown?.isExpired ? 'QR expirado' : 'Ver código QR'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setCancelTarget(loan)}
                            className="w-full h-9 px-3.5 rounded-[10px] border border-black/[0.10] dark:border-white/[0.12] bg-[#f5f5f7] hover:bg-[#ffebea] dark:bg-[#23252a] dark:hover:bg-[#ff453a]/16 text-[#1d1d1f] hover:text-[#d70015] dark:text-[#f5f5f7] dark:hover:text-[#ff6961] text-[12px] font-medium inline-flex items-center justify-center gap-1.5 pressable transition-colors"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Cancelar solicitud</span>
                          </button>
                        </div>
                      )
                    )}
                  </div>
                </div>
              </article>
            );
          })}

          {filteredLoans.length === 0 && (
            <div className="apple-surface rounded-2xl py-16 px-6 text-center max-w-md mx-auto space-y-2.5">
              <div className="w-11 h-11 rounded-full bg-[#f2f2f7] dark:bg-[#23252a] text-[#6e6e73] dark:text-[#a1a1a6] mx-auto flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
              <h3 className="text-[16px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                Sin registros en esta vista
              </h3>
              <p className="text-[13px] text-[#6e6e73] dark:text-[#a1a1a6]">
                No hay préstamos que coincidan con el filtro o búsqueda actual.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Side-by-Side Photo Evidence Modal */}
      <PhotoEvidenceModal loan={evidenceLoan} onClose={() => setEvidenceLoan(null)} />

      {/* Student Cancel Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancelar solicitud de préstamo"
        description={
          cancelTarget
            ? `¿Deseas cancelar la solicitud ${formatLoanFolio(cancelTarget.id)} para "${cancelTarget.equipment?.name}"?`
            : ''
        }
        confirmLabel="Cancelar solicitud"
        cancelLabel="Mantener"
        destructive
        loading={cancelling}
        onConfirm={confirmCancelLoan}
        onCancel={() => {
          if (!cancelling) setCancelTarget(null);
        }}
      />
    </div>
  );
}
