import {
  computePickupCountdown,
  formatLoanFolio,
  formatRemainingTime,
  isLoanOverdue,
  parseDueEndOfDayMs,
  parseIsoMs,
} from './dateFormat';

export function buildSystemNotifications(
  { equipment = [], loans = [], activities = [], user },
  nowMs = Date.now()
) {
  if (!user) return [];
  const list = [];

  if (user.role === 'student') {
    if (user.status === 'blocked') {
      list.push({
        id: `notif-suspended-${user.user_id || user.id}`,
        kind: 'suspension',
        title: 'Cuenta sancionada temporalmente',
        message: `Motivo: ${user.suspension_reason || 'Incidencia reportada en préstamo'}. Contacta al laboratorio para reactivarla.`,
        timestamp: new Date(nowMs).toISOString(),
        priority: 'high',
      });
    }

    for (const loan of loans) {
      const folio = formatLoanFolio(loan.id);
      const eqName = loan.equipment?.name || 'Equipo de laboratorio';
      if (loan.status === 'PENDIENTE' && loan.pickup_code) {
        const qrCountdown = computePickupCountdown(loan.qr_expires_at, nowMs);
        list.push({
          id: `notif-qr-pending-${loan.id}`,
          kind: 'reminder',
          title: `Pase QR listo · ${loan.pickup_code}`,
          message: qrCountdown.hasExpiry && !qrCountdown.isExpired
            ? `${eqName}: acude al laboratorio en ${qrCountdown.formatted} min para escanear tu código.`
            : `${eqName}: presenta el código ${loan.pickup_code} en mostrador.`,
          timestamp: loan.request_date,
          loanId: loan.id,
          equipmentId: loan.equipment_id,
          tab: 'my-loans',
          priority: 'high',
        });
      }
      if (loan.status === 'APROBADO') {
        const dueMs = parseDueEndOfDayMs(loan.expected_return_date);
        const diffHours = (dueMs - nowMs) / 3600000;
        if (isLoanOverdue(loan, nowMs)) {
          list.push({
            id: `notif-overdue-${loan.id}`,
            kind: 'reminder',
            title: `Devolución vencida · ${folio}`,
            message: `${eqName}: ${formatRemainingTime(loan.expected_return_date, nowMs)}. Entrégalo cuanto antes.`,
            timestamp: loan.request_date,
            loanId: loan.id,
            equipmentId: loan.equipment_id,
            tab: 'my-loans',
            priority: 'high',
          });
        } else if (diffHours <= 48) {
          list.push({
            id: `notif-due-soon-${loan.id}`,
            kind: 'reminder',
            title: `Recordatorio de devolución · ${folio}`,
            message: `${eqName}: ${formatRemainingTime(loan.expected_return_date, nowMs)}.`,
            timestamp: loan.request_date,
            loanId: loan.id,
            equipmentId: loan.equipment_id,
            tab: 'my-loans',
            priority: 'high',
          });
        } else {
          list.push({
            id: `notif-approved-${loan.id}`,
            kind: 'confirmed',
            title: `Préstamo aprobado · ${folio}`,
            message: `Tu préstamo de ${eqName} está activo hasta el ${loan.expected_return_date}.`,
            timestamp: loan.request_date,
            loanId: loan.id,
            equipmentId: loan.equipment_id,
            tab: 'my-loans',
            priority: 'normal',
          });
        }
      }
    }
  } else {
    for (const loan of loans.filter((l) => l.status === 'PENDIENTE')) {
      const folio = formatLoanFolio(loan.id);
      const codeLabel = loan.pickup_code || folio;
      list.push({
        id: `notif-pending-${loan.id}`,
        kind: 'request',
        title: `Reserva QR activa · ${codeLabel}`,
        message: `${loan.student?.full_name || 'Estudiante'} apartó ${loan.quantity}× ${loan.equipment?.name || 'Equipo'}.`,
        timestamp: loan.request_date,
        loanId: loan.id,
        equipmentId: loan.equipment_id,
        tab: 'my-loans',
        priority: 'normal',
      });
    }

    for (const loan of loans.filter((l) => l.status === 'APROBADO')) {
      if (isLoanOverdue(loan, nowMs)) {
        const folio = formatLoanFolio(loan.id);
        list.push({
          id: `notif-admin-overdue-${loan.id}`,
          kind: 'reminder',
          title: `Préstamo vencido · ${folio}`,
          message: `${loan.student?.full_name || 'Estudiante'} tiene ${loan.equipment?.name || 'equipo'} (${formatRemainingTime(loan.expected_return_date, nowMs)}).`,
          timestamp: loan.request_date,
          loanId: loan.id,
          equipmentId: loan.equipment_id,
          tab: 'my-loans',
          priority: 'high',
        });
      }
    }
  }

  for (const act of activities.slice(0, 8)) {
    if (act.event_type === 'loan_returned' && act.equipment_id) {
      const eq = equipment.find((e) => e.id === act.equipment_id);
      if (eq && eq.available_quantity > 0) {
        list.push({
          id: `notif-avail-${act.id}`,
          kind: 'availability',
          title: `Equipo disponible · ${eq.serial_number || `EQ-${eq.id}`}`,
          message: `${eq.name} ya cuenta con ${eq.available_quantity} ${eq.available_quantity === 1 ? 'unidad disponible' : 'unidades disponibles'}.`,
          timestamp: act.timestamp,
          equipmentId: eq.id,
          tab: 'catalog',
          priority: 'normal',
        });
      }
    }
  }

  return list.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority === 'high' ? -1 : 1;
    return (parseIsoMs(b.timestamp) || 0) - (parseIsoMs(a.timestamp) || 0);
  });
}

export function activityToToast(event, user) {
  if (!event || !user) return null;
  if (event.actor_name === user.full_name) return null;

  if (event.event_type === 'student_suspended' || event.event_type === 'student_reactivated') {
    return {
      type: event.event_type === 'student_suspended' ? 'error' : 'success',
      title: event.title,
      message: event.detail,
    };
  }
  if (event.event_type === 'loan_requested' && user.role === 'admin') {
    return { type: 'info', title: event.title, message: event.detail };
  }
  if (event.event_type === 'loan_approved') {
    return { type: 'success', title: event.title, message: event.detail };
  }
  if (event.event_type === 'loan_returned') {
    return { type: 'success', title: 'Devolución registrada', message: event.detail };
  }
  if (event.event_type === 'loan_cancelled' && user.role === 'admin') {
    return { type: 'info', title: event.title, message: event.detail };
  }
  if (event.event_type === 'loan_expired') {
    return { type: 'error', title: event.title, message: event.detail };
  }
  return null;
}
