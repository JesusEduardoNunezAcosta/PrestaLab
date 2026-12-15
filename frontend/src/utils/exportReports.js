import { computeAdminAnalytics } from './analytics';
import { formatLoanFolio, parseIsoMs } from './dateFormat';

export function escapeCsvCell(value) {
  const raw = value === undefined || value === null ? '' : String(value);
  // Neutralize CSV Formula Injection (CWE-1236) in Excel / LibreOffice Calc
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function filterLoansByMonth(loans, monthKey) {
  if (!monthKey || monthKey === 'all') {
    return [...loans];
  }
  return loans.filter((loan) => {
    const raw = String(loan.request_date || '');
    return raw.slice(0, 7) === monthKey;
  });
}

export function formatMonthLabel(monthKey) {
  if (!monthKey || monthKey === 'all') return 'Histórico completo';
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  if (!year || !month) return monthKey;
  const date = new Date(Date.UTC(year, month - 1, 15));
  return new Intl.DateTimeFormat('es-MX', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function buildLoansCsv(loans) {
  const headers = [
    'Folio',
    'Codigo Pedido',
    'Estado',
    'Serie',
    'Equipo',
    'Categoria',
    'Cantidad',
    'Estudiante',
    'Matricula',
    'Correo',
    'Motivo',
    'Fecha Solicitud',
    'Fecha Inicio',
    'Fecha Devolucion Estimada',
    'Fecha Devolucion Real',
    'Calificacion',
    'Comentarios',
  ];

  const rows = loans.map((l) => [
    formatLoanFolio(l.id),
    l.pickup_code || '',
    l.status,
    l.equipment?.serial_number || `EQ-${l.equipment_id}`,
    l.equipment?.name || '',
    l.equipment?.category || '',
    l.quantity,
    l.student?.full_name || '',
    l.student?.student_id_number || '',
    l.student?.email || '',
    l.request_reason || '',
    l.request_date || '',
    l.start_date || '',
    l.expected_return_date || '',
    l.actual_return_date || '',
    l.return_rating ?? '',
    l.return_comments || '',
  ]);

  const lines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildInventoryCsv(equipment) {
  const headers = [
    'Serie',
    'Nombre',
    'Categoria',
    'Ubicacion',
    'Stock Total',
    'Stock Disponible',
    'Estado Operativo',
    'Especificaciones',
    'Descripcion',
  ];

  const rows = equipment.map((eq) => [
    eq.serial_number || `EQ-${eq.id}`,
    eq.name,
    eq.category,
    eq.location,
    eq.total_quantity,
    eq.available_quantity,
    eq.available_quantity > 0 ? 'Disponible' : 'Agotado',
    eq.specifications || '',
    eq.description || '',
  ]);

  const lines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(','));
  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildMonthlyCombinedCsv({ equipment = [], loans = [] }, monthKey) {
  const filteredLoans = filterLoansByMonth(loans, monthKey);
  const analytics = computeAdminAnalytics({ equipment, loans: filteredLoans });

  const summaryRows = [
    ['Reporte Mensual de Coordinacion - PrestaLab', formatMonthLabel(monthKey)],
    ['Utilizacion de inventario (%)', `${analytics.inventoryUtilizationPercent}%`],
    [
      'Unidades disponibles / totales',
      `${analytics.availableStockUnits} / ${analytics.totalStockUnits}`,
    ],
    ['Solicitudes en el periodo', analytics.totalLoans],
    ['Solicitudes pendientes', analytics.pendingCount],
    ['Prestamos activos', analytics.approvedCount],
    ['Prestamos devueltos', analytics.returnedCount],
  ]
    .map((r) => r.map(escapeCsvCell).join(','))
    .join('\r\n');

  const loansSection = buildLoansCsv(filteredLoans).replace(/^\uFEFF/, '');
  const inventorySection = buildInventoryCsv(equipment).replace(/^\uFEFF/, '');

  return `\uFEFF${summaryRows}\r\n\r\nPRESTAMOS DEL PERIODO\r\n${loansSection}\r\n\r\nINVENTARIO ACTUAL\r\n${inventorySection}`;
}

export function buildSimplifiedPrintReportData({
  dataset,
  monthKey,
  equipment = [],
  loans = [],
  generatedBy,
  nowMs,
}) {
  const filteredLoans = filterLoansByMonth(loans, monthKey).sort(
    (a, b) => (parseIsoMs(b.request_date) || 0) - (parseIsoMs(a.request_date) || 0)
  );
  const analytics = computeAdminAnalytics({ equipment, loans: filteredLoans }, nowMs);

  const title =
    dataset === 'combined'
      ? 'Reporte Simplificado de Préstamos e Inventario'
      : dataset === 'loans'
        ? 'Reporte Simplificado de Préstamos'
        : 'Reporte Simplificado de Inventario';

  return {
    title,
    periodLabel: formatMonthLabel(monthKey),
    dataset,
    generatedBy,
    summary: {
      totalLoans: analytics.totalLoans,
      returnedCount: analytics.returnedCount,
      activeCount: analytics.approvedCount,
      pendingCount: analytics.pendingCount,
      overdueCount: analytics.overdueCount,
      utilizationPercent: analytics.inventoryUtilizationPercent,
      availableUnits: analytics.availableStockUnits,
      totalStockUnits: analytics.totalStockUnits,
    },
    loans: dataset === 'inventory' ? [] : filteredLoans,
    equipment: dataset === 'loans' ? [] : [...equipment],
  };
}
