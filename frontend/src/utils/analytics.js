import { isLoanOverdue, parseIsoMs } from './dateFormat';

const SPANISH_SHORT_MONTHS = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

const SPANISH_FULL_MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

// Zero violet/indigo: Apple-aligned chart series palette
const CATEGORY_PALETTE = [
  '#0071e3',
  '#0ea5e9',
  '#1d7a36',
  '#d97706',
  '#0d9488',
  '#6e6e73',
];

function toUtcMonthKey(ms) {
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function buildMonthlyLoanUsage(loans, nowMs, monthsCount = 6) {
  const anchor = new Date(nowMs);
  const anchorYear = anchor.getUTCFullYear();
  const anchorMonth = anchor.getUTCMonth();

  const months = [];
  const monthIndexMap = new Map();

  for (let offset = monthsCount - 1; offset >= 0; offset -= 1) {
    const slotDate = new Date(Date.UTC(anchorYear, anchorMonth - offset, 1));
    const year = slotDate.getUTCFullYear();
    const monthIdx = slotDate.getUTCMonth();
    const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
    const shortYear = String(year).slice(-2);
    const point = {
      monthKey,
      shortLabel: `${SPANISH_SHORT_MONTHS[monthIdx]} '${shortYear}`,
      label: `${SPANISH_FULL_MONTHS[monthIdx]} ${year}`,
      totalLoans: 0,
      returnedLoans: 0,
      otherLoans: 0,
      totalUnits: 0,
    };
    months.push(point);
    monthIndexMap.set(monthKey, point);
  }

  for (const loan of loans) {
    const requestedMs = parseIsoMs(loan.request_date);
    if (!Number.isFinite(requestedMs)) continue;
    const key = toUtcMonthKey(requestedMs);
    const bucket = monthIndexMap.get(key);
    if (!bucket) continue;
    bucket.totalLoans += 1;
    bucket.totalUnits += Number(loan.quantity) || 1;
    if (loan.status === 'DEVUELTO') {
      bucket.returnedLoans += 1;
    } else {
      bucket.otherLoans += 1;
    }
  }

  return months;
}

export function computeAdminAnalytics({ equipment = [], loans = [] }, nowMs = Date.now()) {
  const totalStockUnits = equipment.reduce((s, eq) => s + (Number(eq.total_quantity) || 0), 0);
  const availableStockUnits = equipment.reduce(
    (s, eq) => s + (Number(eq.available_quantity) || 0),
    0
  );
  const committedUnits = equipment.reduce(
    (s, eq) =>
      s + Math.max(0, (Number(eq.total_quantity) || 0) - (Number(eq.available_quantity) || 0)),
    0
  );

  const inventoryUtilizationPercent =
    totalStockUnits > 0
      ? Math.min(100, Math.round((committedUnits / totalStockUnits) * 100))
      : 0;

  const pendingCount = loans.filter((l) => l.status === 'PENDIENTE').length;
  const approvedCount = loans.filter((l) => l.status === 'APROBADO').length;
  const returnedCount = loans.filter((l) => l.status === 'DEVUELTO').length;
  const rejectedCount = loans.filter((l) => l.status === 'RECHAZADO').length;
  const cancelledCount = loans.filter((l) => l.status === 'CANCELADO').length;
  const expiredCount = loans.filter((l) => l.status === 'EXPIRADO').length;
  const overdueCount = loans.filter((l) => isLoanOverdue(l, nowMs)).length;

  const equipmentStats = equipment.map((eq) => {
    const eqLoans = loans.filter((l) => l.equipment_id === eq.id);
    const totalReservations = eqLoans.length;
    const totalUnitsRequested = eqLoans.reduce((sum, l) => sum + (Number(l.quantity) || 1), 0);
    const activeLoans = eqLoans.filter(
      (l) => l.status === 'PENDIENTE' || l.status === 'APROBADO'
    ).length;
    const returnedLoans = eqLoans.filter((l) => l.status === 'DEVUELTO').length;
    const totalQty = Number(eq.total_quantity) || 0;
    const availQty = Number(eq.available_quantity) || 0;
    const committedForItem = Math.max(0, totalQty - availQty);
    const utilizationRate =
      totalQty > 0 ? Math.min(100, Math.round((committedForItem / totalQty) * 100)) : 0;

    return {
      equipmentId: eq.id,
      code: eq.serial_number || `EQ-${eq.id}`,
      name: eq.name,
      category: eq.category,
      totalReservations,
      totalUnitsRequested,
      activeLoans,
      returnedLoans,
      totalStock: totalQty,
      availableStock: availQty,
      utilizationRate,
    };
  });

  const topRequestedEquipment = [...equipmentStats].sort(
    (a, b) =>
      b.totalReservations - a.totalReservations ||
      b.totalUnitsRequested - a.totalUnitsRequested ||
      a.name.localeCompare(b.name)
  );

  const categories = Array.from(new Set(equipment.map((e) => e.category).filter(Boolean)));

  const categoryBreakdown = categories.map((category) => {
    const items = equipment.filter((e) => e.category === category);
    const totalUnits = items.reduce((s, i) => s + (Number(i.total_quantity) || 0), 0);
    const available = items.reduce((s, i) => s + (Number(i.available_quantity) || 0), 0);
    const inUseUnits = Math.max(0, totalUnits - available);
    const utilizationPercent =
      totalUnits > 0 ? Math.min(100, Math.round((inUseUnits / totalUnits) * 100)) : 0;
    const reservationsCount = loans.filter((l) => l.equipment?.category === category).length;

    return {
      category,
      totalUnits,
      inUseUnits,
      utilizationPercent,
      reservationsCount,
    };
  });

  const equipmentTypeDistribution = categories
    .map((category, idx) => {
      const items = equipment.filter((e) => e.category === category);
      const totalUnits = items.reduce((s, i) => s + (Number(i.total_quantity) || 0), 0);
      const availableUnits = items.reduce((s, i) => s + (Number(i.available_quantity) || 0), 0);
      const sharePercent =
        totalStockUnits > 0 ? Math.round((totalUnits / totalStockUnits) * 100) : 0;

      return {
        category,
        totalUnits,
        availableUnits,
        modelsCount: items.length,
        sharePercent,
        color: CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length],
      };
    })
    .sort((a, b) => b.totalUnits - a.totalUnits || a.category.localeCompare(b.category));

  const monthlyLoanUsage = buildMonthlyLoanUsage(loans, nowMs, 6);

  const closedOtherCount = rejectedCount + cancelledCount;

  const statusDistribution = [
    { label: 'En préstamo', status: 'APROBADO', count: approvedCount, color: '#0071e3' },
    { label: 'Pendientes', status: 'PENDIENTE', count: pendingCount, color: '#d97706' },
    { label: 'Devueltas', status: 'DEVUELTO', count: returnedCount, color: '#1d7a36' },
    ...(expiredCount > 0
      ? [
          {
            label: 'Expiradas',
            status: 'EXPIRADO',
            count: expiredCount,
            color: '#86868b',
          },
        ]
      : []),
    ...(closedOtherCount > 0
      ? [
          {
            label: 'Rechaz. / Canc.',
            status: 'CERRADO',
            count: closedOtherCount,
            color: '#d70015',
          },
        ]
      : []),
  ];

  return {
    totalLoans: loans.length,
    pendingCount,
    approvedCount,
    returnedCount,
    expiredCount,
    overdueCount,
    closedOtherCount,
    totalStockUnits,
    availableStockUnits,
    inventoryUtilizationPercent,
    equipmentStats,
    topRequestedEquipment,
    categoryBreakdown,
    statusDistribution,
    monthlyLoanUsage,
    equipmentTypeDistribution,
  };
}
