import React, { useEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';
import { BarChart3, Download, PieChart as PieChartIcon } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { computeAdminAnalytics } from '../utils/analytics';

function MonthlyUsageTooltip({ active, payload }) {
  const item = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
  if (!item) return null;

  return (
    <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#1e2024] px-3.5 py-2.5 shadow-lg text-[12px] space-y-1.5">
      <p className="font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">{item.label}</p>
      <div className="space-y-1 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-5 text-[#6e6e73] dark:text-[#a1a1a6]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-[#0071e3] dark:bg-[#0a84ff]" aria-hidden="true" />
            Solicitudes totales
          </span>
          <span className="font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
            {item.totalLoans}
          </span>
        </div>
        <div className="flex items-center justify-between gap-5 text-[#6e6e73] dark:text-[#a1a1a6]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[2px] bg-[#1d7a36] dark:bg-[#30d158]" aria-hidden="true" />
            Devueltos
          </span>
          <span className="font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
            {item.returnedLoans}
          </span>
        </div>
        <div className="flex items-center justify-between gap-5 pt-1 border-t border-black/[0.06] dark:border-white/[0.08] text-[#86868b] dark:text-[#8e8e93]">
          <span>Unidades solicitadas</span>
          <span>{item.totalUnits} u.</span>
        </div>
      </div>
    </div>
  );
}

function TypeDistributionTooltip({ active, payload }) {
  const item = active && payload && payload.length > 0 ? payload[0]?.payload : undefined;
  if (!item) return null;

  return (
    <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#1e2024] px-3.5 py-2.5 shadow-lg text-[12px] space-y-1">
      <div className="flex items-center gap-2">
        <span
          className="h-2.5 w-2.5 rounded-[2px] shrink-0"
          style={{ backgroundColor: item.color }}
          aria-hidden="true"
        />
        <p className="font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">{item.category}</p>
      </div>
      <p className="font-mono tabular-nums text-[#6e6e73] dark:text-[#a1a1a6]">
        {item.totalUnits} unidades ({item.sharePercent}%)
      </p>
      <p className="font-mono tabular-nums text-[#86868b] dark:text-[#8e8e93]">
        {item.modelsCount} {item.modelsCount === 1 ? 'modelo' : 'modelos'} ·{' '}
        {item.availableUnits} disp.
      </p>
    </div>
  );
}

export default function AdminAnalytics({
  equipmentList = [],
  loans = [],
  user,
  onOpenExport,
  isDark = false,
}) {
  const [hoveredEquipId, setHoveredEquipId] = useState(null);
  const prefersReducedMotion = useReducedMotion();

  const analytics = useMemo(
    () => computeAdminAnalytics({ equipment: equipmentList, loans }),
    [equipmentList, loans]
  );

  const [animatedPercent, setAnimatedPercent] = useState(() =>
    analytics.inventoryUtilizationPercent
  );
  const prevPercentRef = useRef(0);

  useEffect(() => {
    const target = analytics.inventoryUtilizationPercent;
    if (prefersReducedMotion) {
      prevPercentRef.current = target;
      return undefined;
    }

    const from = prevPercentRef.current;
    const controls = animate(from, target, {
      duration: 0.85,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        setAnimatedPercent(Math.round(latest));
      },
      onComplete: () => {
        prevPercentRef.current = target;
        setAnimatedPercent(target);
      },
    });

    return () => controls.stop();
  }, [analytics.inventoryUtilizationPercent, prefersReducedMotion]);

  const shownPercent = prefersReducedMotion
    ? analytics.inventoryUtilizationPercent
    : animatedPercent;

  const maxReservations = Math.max(
    1,
    ...analytics.topRequestedEquipment.map((r) => r.totalReservations)
  );

  const totalDistributionCount = Math.max(
    1,
    analytics.statusDistribution.reduce((acc, s) => acc + s.count, 0)
  );

  const totalHistoricWindowLoans = analytics.monthlyLoanUsage.reduce(
    (sum, m) => sum + m.totalLoans,
    0
  );

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset =
    circumference - (analytics.inventoryUtilizationPercent / 100) * circumference;

  const primaryBarColor = isDark ? '#0a84ff' : '#0071e3';
  const returnedBarColor = isDark ? '#30d158' : '#1d7a36';
  const axisColor = isDark ? '#a1a1a6' : '#6e6e73';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Operate Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-display text-[#1d1d1f] dark:text-[#f5f5f7]">
            Analíticas del laboratorio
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
            Demanda por instrumento, histórico mensual de préstamos y distribución del inventario.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenExport}
          className="h-10 px-4 rounded-[10px] bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white text-[13px] font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap pressable shrink-0"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Exportar CSV / PDF</span>
        </button>
      </div>

      {/* Hairline KPI Strip */}
      <div className="apple-surface rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-black/[0.06] dark:divide-white/[0.08] overflow-hidden">
        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">
            Utilización del inventario
          </p>
          <p className="text-[22px] font-semibold text-[#0071e3] dark:text-[#0a84ff] tabular-nums mt-0.5">
            {analytics.inventoryUtilizationPercent}%
          </p>
          <p className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6] tabular-nums mt-0.5">
            {analytics.totalStockUnits - analytics.availableStockUnits} de {analytics.totalStockUnits}{' '}
            u. prestadas
          </p>
        </div>

        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">
            Solicitudes pendientes
          </p>
          <p className="text-[22px] font-semibold text-[#b25000] dark:text-[#ff9f0a] tabular-nums mt-0.5">
            {analytics.pendingCount}
          </p>
          <p className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6] mt-0.5">
            Requieren aprobación
          </p>
        </div>

        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">
            Solicitudes totales
          </p>
          <p className="text-[22px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums mt-0.5">
            {analytics.totalLoans}
          </p>
          <p className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6] tabular-nums mt-0.5">
            {analytics.returnedCount} completadas
          </p>
        </div>

        <div className="px-5 py-3.5">
          <p className="text-[12px] font-medium text-[#6e6e73] dark:text-[#a1a1a6]">
            Préstamos activos
          </p>
          <p className="text-[22px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] tabular-nums mt-0.5">
            {analytics.approvedCount}
          </p>
          <p className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6] tabular-nums mt-0.5">
            {analytics.overdueCount} vencidos ahora
          </p>
        </div>
      </div>

      {/* Recharts Control Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Historical Loan Usage BarChart */}
        <div className="lg:col-span-7 min-w-0 apple-surface rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="h-9 w-9 rounded-[10px] bg-[#0071e3]/10 dark:bg-[#0a84ff]/15 flex items-center justify-center shrink-0">
                <BarChart3 className="w-4 h-4 text-[#0071e3] dark:text-[#0a84ff]" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-[16px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                  Uso histórico de préstamos por mes
                </h2>
                <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] mt-0.5">
                  Evolución de solicitudes registradas y devoluciones en los últimos 6 meses
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[12px] shrink-0">
              <span className="inline-flex items-center gap-1.5 text-[#6e6e73] dark:text-[#a1a1a6]">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#0071e3] dark:bg-[#0a84ff]" aria-hidden="true" />
                Totales
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#6e6e73] dark:text-[#a1a1a6]">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#1d7a36] dark:bg-[#30d158]" aria-hidden="true" />
                Devueltos
              </span>
              <span className="font-mono tabular-nums text-[#86868b] dark:text-[#8e8e93]">
                ({totalHistoricWindowLoans})
              </span>
            </div>
          </div>

          <div className="h-[260px] w-full min-w-0">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={analytics.monthlyLoanUsage}
                margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
                barGap={4}
                barCategoryGap="24%"
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={axisColor}
                  strokeOpacity={0.2}
                />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  width={34}
                  tick={{ fontSize: 11, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={<MonthlyUsageTooltip />}
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)' }}
                />
                <Bar
                  dataKey="totalLoans"
                  name="Solicitudes totales"
                  fill={primaryBarColor}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={!prefersReducedMotion}
                />
                <Bar
                  dataKey="returnedLoans"
                  name="Devueltos"
                  fill={returnedBarColor}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={!prefersReducedMotion}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Equipment Category Distribution Donut */}
        <div className="lg:col-span-5 min-w-0 apple-surface rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="h-9 w-9 rounded-[10px] bg-[#0ea5e9]/12 flex items-center justify-center shrink-0">
                <PieChartIcon className="w-4 h-4 text-[#0ea5e9]" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-[16px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                  Distribución por categoría
                </h2>
                <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] mt-0.5">
                  Proporción de unidades registradas por área
                </p>
              </div>
            </div>
            <span className="text-[12px] font-mono tabular-nums text-[#6e6e73] dark:text-[#a1a1a6] shrink-0">
              {equipmentList.length} mod.
            </span>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-5 my-auto">
            <div className="relative h-[200px] w-[200px] shrink-0">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={analytics.equipmentTypeDistribution}
                    dataKey="totalUnits"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={84}
                    paddingAngle={3}
                    stroke="none"
                    isAnimationActive={!prefersReducedMotion}
                  >
                    {analytics.equipmentTypeDistribution.map((entry) => (
                      <Cell key={entry.category} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<TypeDistributionTooltip />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[22px] font-bold font-mono tabular-nums text-[#1d1d1f] dark:text-[#f5f5f7]">
                  {analytics.totalStockUnits}
                </span>
                <span className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">Unidades</span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5">
              {analytics.equipmentTypeDistribution.map((entry) => (
                <div
                  key={entry.category}
                  className="flex items-center justify-between gap-3 text-[12px]"
                >
                  <span className="inline-flex items-center gap-2 min-w-0 text-[#1d1d1f] dark:text-[#f5f5f7]">
                    <span
                      className="h-2.5 w-2.5 rounded-[2px] shrink-0"
                      style={{ backgroundColor: entry.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium">{entry.category}</span>
                    <span className="text-[#86868b] dark:text-[#8e8e93] font-mono">
                      ({entry.modelsCount})
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-[#1d1d1f] dark:text-[#f5f5f7] font-medium shrink-0">
                    {entry.totalUnits} u.{' '}
                    <span className="text-[#86868b] dark:text-[#8e8e93]">
                      · {entry.sharePercent}%
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Equipment Demand + Status Ring */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 apple-surface rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
                Número de reservas por equipo
              </h2>
              <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] mt-0.5">
                Comparativa acumulada de solicitudes registradas por instrumento
              </p>
            </div>
            <span className="text-[12px] font-mono tabular-nums text-[#6e6e73] dark:text-[#a1a1a6]">
              Total: {analytics.totalLoans}
            </span>
          </div>

          <div className="space-y-3.5" role="list" aria-label="Gráfico de reservas por equipo">
            {analytics.topRequestedEquipment.slice(0, 8).map((row) => {
              const widthPct = Math.round((row.totalReservations / maxReservations) * 100);
              const isHovered = hoveredEquipId === row.equipmentId;
              return (
                <div
                  key={row.equipmentId}
                  role="listitem"
                  onMouseEnter={() => setHoveredEquipId(row.equipmentId)}
                  onMouseLeave={() => setHoveredEquipId(null)}
                  className="space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-3 text-[12px]">
                    <span className="font-medium text-[#1d1d1f] dark:text-[#f5f5f7] truncate">
                      <span className="font-mono text-[#86868b] dark:text-[#8e8e93] mr-2">
                        {row.code}
                      </span>
                      {row.name}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] shrink-0">
                      {row.totalReservations}{' '}
                      <span className="font-normal text-[#86868b] dark:text-[#8e8e93]">
                        ({row.totalUnitsRequested} u.)
                      </span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                      style={{
                        width: `${Math.max(widthPct, row.totalReservations > 0 ? 6 : 0)}%`,
                        transformOrigin: 'left center',
                      }}
                      className={`h-full rounded-full transition-colors duration-200 ${
                        isHovered
                          ? 'bg-[#0077ed] dark:bg-[#409cff]'
                          : 'bg-[#0071e3] dark:bg-[#0a84ff]'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Utilization Ring & Category Breakdown */}
        <div className="lg:col-span-5 apple-surface rounded-2xl p-5 sm:p-6 space-y-6">
          <div>
            <h2 className="text-[16px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
              Ocupación y estado de solicitudes
            </h2>
            <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] mt-0.5">
              Capacidad comprometida por categoría y estado operativo
            </p>
          </div>

          <div className="flex items-center gap-6">
            <div className="relative h-32 w-32 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 128 128" className="h-32 w-32 -rotate-90" aria-hidden="true">
                <circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  className="stroke-black/[0.07] dark:stroke-white/[0.10]"
                  strokeWidth="12"
                />
                <motion.circle
                  cx="64"
                  cy="64"
                  r={radius}
                  fill="none"
                  className="stroke-[#0071e3] dark:stroke-[#0a84ff]"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  initial={{ strokeDashoffset: circumference }}
                  animate={{ strokeDashoffset: strokeOffset }}
                  transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[20px] font-bold font-mono tabular-nums text-[#1d1d1f] dark:text-[#f5f5f7]">
                  {shownPercent}%
                </span>
                <span className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">Ocupado</span>
              </div>
            </div>

            <div className="flex-1 space-y-2">
              {analytics.statusDistribution.map((item) => {
                const share = Math.round((item.count / totalDistributionCount) * 100);
                return (
                  <div key={item.status} className="flex items-center justify-between text-[12px]">
                    <span className="inline-flex items-center gap-2 text-[#1d1d1f] dark:text-[#f5f5f7]">
                      <span
                        className="h-2.5 w-2.5 rounded-[2px] shrink-0"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                    <span className="font-mono tabular-nums text-[#1d1d1f] dark:text-[#f5f5f7] font-medium">
                      {item.count}{' '}
                      <span className="text-[#86868b] dark:text-[#8e8e93]">({share}%)</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-black/[0.06] dark:border-white/[0.08] pt-4 space-y-3">
            <p className="text-[12px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
              Por categoría
            </p>
            {analytics.categoryBreakdown.map((cat) => (
              <div key={cat.category} className="space-y-1">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-[#1d1d1f] dark:text-[#f5f5f7] truncate pr-2">
                    {cat.category}
                  </span>
                  <span className="font-mono tabular-nums text-[#6e6e73] dark:text-[#a1a1a6] shrink-0">
                    {cat.inUseUnits}/{cat.totalUnits} u. · {cat.utilizationPercent}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1d1d1f] dark:bg-[#f5f5f7] transition-all duration-300"
                    style={{ width: `${cat.utilizationPercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top Requested Equipment Table */}
      <div className="apple-surface rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">
            Equipos más solicitados
          </h2>
          <span className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6]">
            Ordenado por demanda
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f9f9fb] dark:bg-[#1c1e22] border-b border-black/[0.08] dark:border-white/[0.08] text-[11px] font-semibold text-[#6e6e73] dark:text-[#a1a1a6] uppercase tracking-[0.04em]">
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">Equipo</th>
                <th className="py-3 px-4">Categoría</th>
                <th className="py-3 px-4 text-right">Solicitudes</th>
                <th className="py-3 px-4 text-right">Unidades pedidas</th>
                <th className="py-3 px-4 text-right">Stock actual</th>
                <th className="py-3 px-4 text-right">Utilización</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.06] dark:divide-white/[0.07] text-[13px]">
              {analytics.topRequestedEquipment.map((row, index) => (
                <tr
                  key={row.equipmentId}
                  className="hover:bg-[#f5f5f7]/70 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <td className="py-3 px-4 font-mono text-[12px] text-[#86868b] dark:text-[#8e8e93] tabular-nums">
                    {String(index + 1).padStart(2, '0')}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">{row.name}</p>
                    <p className="text-[11px] font-mono text-[#6e6e73] dark:text-[#a1a1a6]">
                      {row.code}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-[12px] text-[#6e6e73] dark:text-[#a1a1a6]">
                    {row.category}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[12px] font-semibold tabular-nums text-[#1d1d1f] dark:text-[#f5f5f7]">
                    {row.totalReservations}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[12px] tabular-nums text-[#6e6e73] dark:text-[#a1a1a6]">
                    {row.totalUnitsRequested}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[12px] tabular-nums text-[#6e6e73] dark:text-[#a1a1a6]">
                    {row.availableStock} / {row.totalStock}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[12px] font-semibold tabular-nums text-[#0071e3] dark:text-[#0a84ff]">
                    {row.utilizationRate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
