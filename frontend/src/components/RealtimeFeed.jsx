import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Radio, Users } from 'lucide-react';
import {
  computePickupCountdown,
  formatLoanFolio,
  formatRelativeTime,
  formatRemainingTime,
  isLoanOverdue,
} from '../utils/dateFormat';

export default function RealtimeFeed({
  wsStatus,
  presenceCount = 1,
  connectedUsers = [],
  loans = [],
  activities = [],
  user,
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const hasPendingQr = loans.some((l) => l.status === 'PENDIENTE' && l.qr_expires_at);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), hasPendingQr ? 1000 : 15000);
    return () => window.clearInterval(timer);
  }, [hasPendingQr]);

  const isAdmin = user?.role === 'admin';
  const liveLoans = loans.filter(
    (l) => l.status === 'PENDIENTE' || l.status === 'APROBADO'
  );

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Operate Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-display text-[#1d1d1f] dark:text-[#f5f5f7]">
            Seguimiento en tiempo real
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
            Sincronización instantánea de solicitudes, aprobaciones y devoluciones entre sesiones activas.
          </p>
        </div>

        <div className="apple-surface flex flex-wrap items-center gap-3.5 text-[12px] text-[#1d1d1f] dark:text-[#f5f5f7] rounded-xl px-4 py-2.5 self-start sm:self-auto">
          <span className="inline-flex items-center gap-2 font-medium">
            <span
              className={`h-2 w-2 rounded-full ${
                wsStatus === 'connected'
                  ? 'bg-[#1d7a36] dark:bg-[#30d158]'
                  : wsStatus === 'connecting'
                    ? 'bg-[#d97706] dark:bg-[#ff9f0a]'
                    : 'bg-[#d70015] dark:bg-[#ff453a]'
              }`}
              aria-hidden="true"
            />
            <span>
              {wsStatus === 'connected'
                ? 'En vivo vía WebSocket'
                : wsStatus === 'connecting'
                  ? 'Conectando...'
                  : 'Reconectando...'}
            </span>
          </span>
          <span aria-hidden="true" className="text-black/[0.15] dark:text-white/[0.18]">
            |
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[#6e6e73] dark:text-[#a1a1a6]">
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {presenceCount} {presenceCount === 1 ? 'sesión conectada' : 'sesiones conectadas'}
            </span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Active Bench Monitor */}
        <div className="lg:col-span-7 apple-surface rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
              {isAdmin ? 'Equipos actualmente comprometidos' : 'Tus préstamos y solicitudes activas'}
            </h2>
            <span className="font-mono text-[12px] tabular-nums text-[#6e6e73] dark:text-[#a1a1a6]">
              {liveLoans.length} {liveLoans.length === 1 ? 'activo' : 'activos'}
            </span>
          </div>

          {liveLoans.length === 0 ? (
            <div className="p-10 text-center text-[13px] text-[#6e6e73] dark:text-[#a1a1a6]">
              No hay préstamos o solicitudes pendientes en este momento.
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
              {liveLoans.map((loan) => {
                const overdue = isLoanOverdue(loan, nowMs);
                const qrCountdown =
                  loan.status === 'PENDIENTE' && loan.qr_expires_at
                    ? computePickupCountdown(loan.qr_expires_at, nowMs)
                    : null;
                return (
                  <div
                    key={loan.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[12px] text-[#6e6e73] dark:text-[#a1a1a6]">
                        <span className="font-mono">
                          {loan.pickup_code || formatLoanFolio(loan.id)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">
                          {loan.student?.full_name || user?.full_name}
                        </span>
                      </div>
                      <p className="text-[14px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] mt-0.5 truncate">
                        {loan.equipment?.name}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span
                        className={`text-[12px] font-mono tabular-nums ${
                          overdue || qrCountdown?.tone === 'urgent' || qrCountdown?.tone === 'expired'
                            ? 'text-[#d70015] dark:text-[#ff6961] font-semibold'
                            : 'text-[#6e6e73] dark:text-[#a1a1a6]'
                        }`}
                      >
                        {loan.status === 'APROBADO'
                          ? formatRemainingTime(loan.expected_return_date, nowMs)
                          : qrCountdown?.hasExpiry
                            ? `QR ${qrCountdown.formatted}`
                            : `Entrega est. ${loan.expected_return_date}`}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          loan.status === 'PENDIENTE'
                            ? 'bg-[#fff4e5] dark:bg-[#ff9f0a]/15 text-[#b25000] dark:text-[#ffb340]'
                            : overdue
                              ? 'bg-[#ffebea] dark:bg-[#ff453a]/15 text-[#d70015] dark:text-[#ff6961]'
                              : 'bg-[#0071e3]/10 dark:bg-[#0a84ff]/18 text-[#0071e3] dark:text-[#409cff]'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            loan.status === 'PENDIENTE'
                              ? 'bg-[#d97706] dark:bg-[#ff9f0a]'
                              : overdue
                                ? 'bg-[#d70015] dark:bg-[#ff453a]'
                                : 'bg-[#0071e3] dark:bg-[#0a84ff]'
                          }`}
                        />
                        {loan.status === 'PENDIENTE'
                          ? 'Pendiente'
                          : overdue
                            ? 'Vencido'
                            : 'En préstamo'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Chronological Feed */}
        <div className="lg:col-span-5 apple-surface rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
              Flujo de eventos
            </h2>
            <Radio className="w-4 h-4 text-[#0071e3] dark:text-[#0a84ff]" aria-hidden="true" />
          </div>

          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07] max-h-[520px] overflow-y-auto">
            {activities.length === 0 ? (
              <div className="p-10 text-center text-[13px] text-[#6e6e73] dark:text-[#a1a1a6]">
                Sin movimientos registrados todavía. Realiza o actualiza una solicitud para verlo en vivo.
              </div>
            ) : (
              activities.map((act) => (
                <motion.div
                  key={act.id}
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2 }}
                  className="px-5 py-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] truncate">
                      {act.title}
                    </p>
                    <span className="text-[11px] font-mono tabular-nums text-[#86868b] dark:text-[#8e8e93] whitespace-nowrap shrink-0">
                      {formatRelativeTime(act.timestamp, nowMs)}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] leading-relaxed">
                    {act.detail}
                  </p>
                  <p className="text-[11px] text-[#86868b] dark:text-[#8e8e93]">
                    Por {act.actor_name} · {act.actor_role === 'admin' ? 'Administrador' : 'Estudiante'}
                  </p>
                </motion.div>
              ))
            )}
          </div>

          {connectedUsers.length > 0 && (
            <div className="px-5 py-3 bg-[#f9f9fb] dark:bg-[#1c1e22] border-t border-black/[0.06] dark:border-white/[0.08] text-[12px] text-[#6e6e73] dark:text-[#a1a1a6]">
              Conectados: {connectedUsers.map((u) => u.name).join(', ')}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
