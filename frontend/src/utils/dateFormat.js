/**
 * Date/time formatting and loan deadline progress helpers for PrestaLab.
 */

export function formatLoanFolio(id) {
  const num = Number(id);
  if (!Number.isFinite(num)) return String(id || 'PR-0000');
  return `PR-${String(num).padStart(4, '0')}`;
}

export function parseIsoMs(isoString) {
  if (!isoString) return NaN;
  const raw = String(isoString).trim();
  if (!raw) return NaN;
  // FastAPI datetime.utcnow() may omit trailing Z
  const normalized =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(raw) ? `${raw}Z` : raw;
  return Date.parse(normalized);
}

export function parseDueEndOfDayMs(dateStr) {
  if (!dateStr) return NaN;
  const clean = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [y, m, d] = clean.split('-').map(Number);
    return new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
  }
  return parseIsoMs(clean);
}

export function parseStartOfDayMs(dateStr) {
  if (!dateStr) return NaN;
  const clean = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [y, m, d] = clean.split('-').map(Number);
    return new Date(y, m - 1, d, 0, 0, 0, 0).getTime();
  }
  return parseIsoMs(clean);
}

export function formatShortDateTime(isoString) {
  const ms = parseIsoMs(isoString);
  if (!Number.isFinite(ms)) return '—';
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function formatDateOnly(dateStr) {
  if (!dateStr) return '—';
  const clean = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [y, m, d] = clean.split('-').map(Number);
    return new Intl.DateTimeFormat('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(y, m - 1, d));
  }
  const ms = parseIsoMs(clean);
  if (!Number.isFinite(ms)) return clean;
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(ms));
}

export function formatRelativeTime(isoString, nowMs = Date.now()) {
  const target = parseIsoMs(isoString);
  if (!Number.isFinite(target)) return '';
  const diffSec = Math.round((nowMs - target) / 1000);
  if (diffSec < 45) return 'Hace un momento';
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.round(diffHours / 24);
  return `Hace ${diffDays} d`;
}

export function isLoanOverdue(loan, nowMs = Date.now()) {
  if (!loan || loan.status !== 'APROBADO') return false;
  const dueMs = parseDueEndOfDayMs(loan.expected_return_date);
  return Number.isFinite(dueMs) && dueMs < nowMs;
}

export function formatRemainingTime(dueDateStr, nowMs = Date.now()) {
  const dueMs = parseDueEndOfDayMs(dueDateStr);
  if (!Number.isFinite(dueMs)) return 'Sin fecha';

  const diffMs = dueMs - nowMs;
  const todayMidnight = new Date(nowMs);
  todayMidnight.setHours(0, 0, 0, 0);

  if (diffMs < 0) {
    const overdueHours = Math.max(1, Math.round(Math.abs(diffMs) / 3600000));
    const overdueDays = Math.floor(overdueHours / 24);
    if (overdueDays >= 1) {
      return `Vencido hace ${overdueDays} ${overdueDays === 1 ? 'día' : 'días'}`;
    }
    return `Vencido hace ${overdueHours} h`;
  }

  const totalHours = Math.floor(diffMs / 3600000);
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days >= 1) {
    return `${days}d ${hours}h restantes`;
  }
  const mins = Math.max(1, Math.round((diffMs % 3600000) / 60000));
  return totalHours > 0 ? `${totalHours}h ${mins}m restantes` : `${mins}m restantes`;
}

export function computeLoanTimeProgress(loan, nowMs = Date.now()) {
  const startMs = parseStartOfDayMs(loan?.start_date) || parseIsoMs(loan?.request_date);
  const dueMs = parseDueEndOfDayMs(loan?.expected_return_date);

  if (!Number.isFinite(dueMs)) {
    return {
      remainingPercent: 0,
      isOverdue: false,
      tone: 'attention',
      label: 'Sin fecha límite',
    };
  }

  const remainingMs = dueMs - nowMs;
  if (remainingMs <= 0) {
    return {
      remainingPercent: 0,
      isOverdue: true,
      tone: 'overdue',
      label: formatRemainingTime(loan.expected_return_date, nowMs),
    };
  }

  const totalWindowMs =
    Number.isFinite(startMs) && dueMs > startMs ? dueMs - startMs : Math.max(1, remainingMs);
  const rawPct = Math.round((remainingMs / totalWindowMs) * 100);
  const remainingPercent = Math.max(2, Math.min(100, rawPct));

  let tone = 'healthy';
  if (remainingPercent <= 25 || remainingMs <= 24 * 60 * 60 * 1000) {
    tone = 'urgent';
  } else if (remainingPercent < 55) {
    tone = 'attention';
  }

  return {
    remainingPercent,
    isOverdue: false,
    tone,
    label: formatRemainingTime(loan.expected_return_date, nowMs),
  };
}

export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computePickupCountdown(qrExpiresAt, nowMs = Date.now(), totalMinutes = 15) {
  const expiresMs = parseIsoMs(qrExpiresAt);
  if (!Number.isFinite(expiresMs)) {
    return {
      hasExpiry: false,
      isExpired: false,
      remainingMs: 0,
      formatted: '--:--',
      percentRemaining: 0,
      tone: 'healthy',
    };
  }

  const remainingMs = Math.max(0, expiresMs - nowMs);
  if (remainingMs <= 0) {
    return {
      hasExpiry: true,
      isExpired: true,
      remainingMs: 0,
      formatted: '00:00',
      percentRemaining: 0,
      tone: 'expired',
    };
  }

  const totalSec = Math.ceil(remainingMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const totalWindowMs = Math.max(60 * 1000, (Number(totalMinutes) || 15) * 60 * 1000);
  const percentRemaining = Math.max(2, Math.min(100, Math.round((remainingMs / totalWindowMs) * 100)));

  let tone = 'healthy';
  if (remainingMs <= 2 * 60 * 1000) {
    tone = 'urgent';
  } else if (remainingMs <= 5 * 60 * 1000) {
    tone = 'warning';
  }

  return {
    hasExpiry: true,
    isExpired: false,
    remainingMs,
    formatted,
    percentRemaining,
    tone,
  };
}
