import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  PackageCheck,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { formatRelativeTime } from '../utils/dateFormat';

function NotificationIcon({ kind }) {
  switch (kind) {
    case 'confirmed':
      return <CheckCircle2 className="w-4 h-4 text-[#0071e3] dark:text-[#0a84ff] shrink-0" aria-hidden="true" />;
    case 'reminder':
      return <Clock className="w-4 h-4 text-[#b25000] dark:text-[#ff9f0a] shrink-0" aria-hidden="true" />;
    case 'availability':
      return <PackageCheck className="w-4 h-4 text-[#1d7a36] dark:text-[#30d158] shrink-0" aria-hidden="true" />;
    case 'suspension':
      return <ShieldAlert className="w-4 h-4 text-[#d70015] dark:text-[#ff453a] shrink-0" aria-hidden="true" />;
    case 'request':
      return <Bell className="w-4 h-4 text-[#0071e3] dark:text-[#0a84ff] shrink-0" aria-hidden="true" />;
    default:
      return <Sparkles className="w-4 h-4 text-[#6e6e73] dark:text-[#a1a1a6] shrink-0" aria-hidden="true" />;
  }
}

export default function NotificationCenter({
  open,
  notifications,
  readIds,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onSelectNotification,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="notif-drawer-scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex justify-end bg-black/30 dark:bg-black/60 backdrop-blur-sm apple-scrim"
          role="dialog"
          aria-modal="true"
          aria-label="Centro de notificaciones"
        >
          <motion.aside
            key="notif-drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', bounce: 0, duration: 0.34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#1e2024] h-full border-l border-black/[0.08] dark:border-white/[0.10] shadow-2xl flex flex-col"
          >
            <div className="px-5 py-4 border-b border-black/[0.08] dark:border-white/[0.09] flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#1d1d1f] dark:text-[#f5f5f7]">
                  Notificaciones
                </h2>
                <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] mt-0.5 tabular-nums">
                  {unreadCount === 0
                    ? 'Todo al día'
                    : `${unreadCount} ${unreadCount === 1 ? 'aviso sin leer' : 'avisos sin leer'}`}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="h-9 px-3 rounded-[9px] text-[12px] font-medium text-[#0071e3] dark:text-[#0a84ff] hover:bg-[#0071e3]/10 dark:hover:bg-[#0a84ff]/15 inline-flex items-center gap-1.5 whitespace-nowrap pressable"
                  >
                    <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Marcar leídas</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar notificaciones"
                  className="w-8 h-8 rounded-full bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#2c2e35] dark:hover:bg-[#363840] text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] flex items-center justify-center pressable"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-black/[0.06] dark:divide-white/[0.07]">
              {notifications.length === 0 ? (
                <div className="py-14 px-8 text-center space-y-2.5">
                  <div className="w-11 h-11 rounded-full bg-[#f2f2f7] dark:bg-[#23252a] text-[#86868b] dark:text-[#8e8e93] mx-auto flex items-center justify-center">
                    <Bell className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <p className="text-[14px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                    Sin notificaciones pendientes
                  </p>
                  <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] leading-relaxed">
                    Aquí aparecerán solicitudes por aprobar, recordatorios de devolución y avisos de disponibilidad.
                  </p>
                </div>
              ) : (
                notifications.map((notif) => {
                  const isRead = readIds.has(notif.id);
                  return (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => {
                        onMarkRead(notif.id);
                        onSelectNotification(notif);
                      }}
                      className={`w-full text-left px-5 py-4 flex items-start gap-3.5 transition-colors hover:bg-[#f5f5f7] dark:hover:bg-white/[0.04] ${
                        isRead
                          ? 'bg-white dark:bg-[#1e2024] opacity-75'
                          : 'bg-[#0071e3]/[0.04] dark:bg-[#0a84ff]/[0.08]'
                      }`}
                    >
                      <div className="mt-0.5">
                        <NotificationIcon kind={notif.kind} />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[13px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] truncate">
                            {notif.title}
                          </p>
                          <span className="text-[11px] text-[#86868b] dark:text-[#8e8e93] whitespace-nowrap shrink-0">
                            {formatRelativeTime(notif.timestamp)}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] leading-relaxed">
                          {notif.message}
                        </p>
                        {!isRead && (
                          <span className="inline-block text-[11px] font-medium text-[#0071e3] dark:text-[#0a84ff]">
                            Ver detalle
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
