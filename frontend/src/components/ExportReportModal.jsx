import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Printer,
  X,
} from 'lucide-react';
import {
  buildInventoryCsv,
  buildLoansCsv,
  buildMonthlyCombinedCsv,
  buildSimplifiedPrintReportData,
  filterLoansByMonth,
} from '../utils/exportReports';
import { formatDateOnly, formatLoanFolio, formatShortDateTime } from '../utils/dateFormat';
import { downloadCsvFile, generatePdfReport } from '../utils/pdfReport';

export default function ExportReportModal({
  open,
  onClose,
  user,
  equipment = [],
  loans = [],
  users = [],
}) {
  const [periodMode, setPeriodMode] = useState('month');
  const [monthKey, setMonthKey] = useState(() => new Date().toISOString().slice(0, 7));
  const [dataset, setDataset] = useState('combined');
  const [feedback, setFeedback] = useState('');
  const [exportError, setExportError] = useState('');
  const [generatedPdf, setGeneratedPdf] = useState(null);
  const [showPdfPreview, setShowPdfPreview] = useState(false);
  const [issuedLabel, setIssuedLabel] = useState(() =>
    formatShortDateTime(new Date().toISOString())
  );

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    return () => {
      if (generatedPdf?.blobUrl) {
        URL.revokeObjectURL(generatedPdf.blobUrl);
      }
    };
  }, [generatedPdf?.blobUrl]);

  const effectiveMonth = periodMode === 'all' ? 'all' : monthKey;
  const matchedLoansCount = filterLoansByMonth(loans, effectiveMonth).length;

  const resetPreview = () => {
    setFeedback('');
    setExportError('');
    setGeneratedPdf(null);
    setShowPdfPreview(false);
  };

  const handleExportCsv = () => {
    setExportError('');
    setGeneratedPdf(null);
    setShowPdfPreview(false);
    try {
      const suffix = effectiveMonth === 'all' ? 'historico' : effectiveMonth;
      if (dataset === 'loans') {
        downloadCsvFile(
          `prestalab-prestamos-${suffix}.csv`,
          buildLoansCsv(filterLoansByMonth(loans, effectiveMonth))
        );
      } else if (dataset === 'inventory') {
        downloadCsvFile(
          `prestalab-inventario-${suffix}.csv`,
          buildInventoryCsv(equipment)
        );
      } else {
        downloadCsvFile(
          `prestalab-reporte-mensual-${suffix}.csv`,
          buildMonthlyCombinedCsv({ equipment, loans }, effectiveMonth)
        );
      }
      setFeedback('Archivo CSV generado y descargado correctamente.');
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'No se pudo generar el archivo CSV.'
      );
    }
  };

  const handleExportPdf = () => {
    setExportError('');
    try {
      const result = generatePdfReport({
        dataset,
        monthKey: effectiveMonth,
        equipment,
        loans,
        users,
        generatedBy: user?.full_name || 'Administrador',
      });

      setGeneratedPdf((prev) => {
        if (prev?.blobUrl && prev.blobUrl !== result.blobUrl) {
          URL.revokeObjectURL(prev.blobUrl);
        }
        return {
          filename: result.filename,
          blobUrl: result.blobUrl,
          chartImages: result.chartImages,
        };
      });
      setFeedback('Reporte PDF visual con gráficos generado.');
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'No se pudo generar el reporte PDF.'
      );
    }
  };

  const printReport = useMemo(
    () =>
      buildSimplifiedPrintReportData({
        dataset,
        monthKey: effectiveMonth,
        equipment,
        loans,
        generatedBy: user?.full_name || 'Administrador',
      }),
    [dataset, effectiveMonth, equipment, loans, user?.full_name]
  );

  const handlePrintSimplified = () => {
    setExportError('');
    setGeneratedPdf(null);
    setShowPdfPreview(false);
    setIssuedLabel(formatShortDateTime(new Date().toISOString()));
    setFeedback('Vista de impresión / PDF simplificado lista.');
    window.requestAnimationFrame(() => {
      window.print();
    });
  };

  if (typeof document === 'undefined') return null;

  return (
    <>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              key="export-modal-scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onClose}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/35 dark:bg-black/60 backdrop-blur-sm apple-scrim overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="export-modal-title"
            >
              <motion.div
                key="export-modal-panel"
                initial={{ opacity: 0, scale: 0.96, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 12 }}
                transition={{ type: 'spring', bounce: 0, duration: 0.32 }}
                onClick={(e) => e.stopPropagation()}
                className={`w-full ${
                  showPdfPreview && generatedPdf ? 'max-w-3xl' : 'max-w-xl'
                } bg-white dark:bg-[#1e2024] rounded-[20px] border border-black/[0.08] dark:border-white/[0.10] shadow-2xl max-h-[92vh] overflow-y-auto my-auto transition-[max-width] duration-200`}
              >
                <div className="px-6 py-4 border-b border-black/[0.08] dark:border-white/[0.09] flex items-center justify-between gap-4">
                  <div>
                    <h2
                      id="export-modal-title"
                      className="text-[19px] font-bold tracking-[-0.02em] text-[#1d1d1f] dark:text-[#f5f5f7]"
                    >
                      Exportar reporte de coordinación
                    </h2>
                    <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] mt-0.5">
                      Descarga préstamos e inventario en formato CSV o PDF con gráficas.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Cerrar ventana de exportación"
                    className="w-8 h-8 rounded-full bg-[#f2f2f7] hover:bg-[#e5e5ea] dark:bg-[#2c2e35] dark:hover:bg-[#363840] text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7] flex items-center justify-center shrink-0 pressable"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="p-6 space-y-5">
                  <div className="space-y-2">
                    <p className="text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                      Contenido del reporte
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {[
                        { id: 'combined', label: 'Integral mensual' },
                        { id: 'loans', label: 'Solo préstamos' },
                        { id: 'inventory', label: 'Solo inventario' },
                      ].map((opt) => {
                        const active = dataset === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setDataset(opt.id);
                              resetPreview();
                            }}
                            className={`h-10 px-3 rounded-[10px] border text-[12px] font-medium transition-colors pressable ${
                              active
                                ? 'border-[#0071e3] dark:border-[#0a84ff] bg-[#0071e3]/10 dark:bg-[#0a84ff]/16 text-[#0071e3] dark:text-[#409cff]'
                                : 'border-black/[0.08] dark:border-white/[0.10] bg-[#f5f5f7] dark:bg-[#23252a] text-[#1d1d1f] dark:text-[#f5f5f7] hover:bg-[#ebebef] dark:hover:bg-[#2c2e35]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {dataset !== 'inventory' && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="report-month-input"
                          className="text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7]"
                        >
                          Periodo mensual
                        </label>
                        <div className="flex items-center gap-1 p-1 bg-black/[0.05] dark:bg-white/[0.08] rounded-[10px]">
                          {[
                            { id: 'month', label: 'Mes específico' },
                            { id: 'all', label: 'Todo' },
                          ].map((mode) => {
                            const active = periodMode === mode.id;
                            return (
                              <button
                                key={mode.id}
                                type="button"
                                onClick={() => {
                                  setPeriodMode(mode.id);
                                  resetPreview();
                                }}
                                className={`relative px-3 py-1 rounded-[7px] text-[12px] font-medium pressable ${
                                  active
                                    ? 'text-[#1d1d1f] dark:text-[#f5f5f7]'
                                    : 'text-[#6e6e73] dark:text-[#a1a1a6] hover:text-[#1d1d1f] dark:hover:text-[#f5f5f7]'
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="export-period-switch"
                                    transition={{ type: 'spring', bounce: 0, duration: 0.28 }}
                                    aria-hidden="true"
                                    className="absolute inset-0 rounded-[7px] bg-white dark:bg-[#2c2e35] shadow-xs"
                                  />
                                )}
                                <span className="relative z-10">{mode.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {periodMode === 'month' && (
                        <input
                          id="report-month-input"
                          type="month"
                          value={monthKey}
                          onChange={(e) => {
                            setMonthKey(e.target.value);
                            resetPreview();
                          }}
                          className="w-full h-10 px-3.5 rounded-[10px] border border-black/[0.10] dark:border-white/[0.12] bg-[#f5f5f7] dark:bg-[#23252a] text-[13px] font-mono text-[#1d1d1f] dark:text-[#f5f5f7] focus:outline-none focus:border-[#0071e3] dark:focus:border-[#0a84ff]"
                        />
                      )}

                      <p className="text-[12px] text-[#6e6e73] dark:text-[#a1a1a6] tabular-nums">
                        {matchedLoansCount}{' '}
                        {matchedLoansCount === 1 ? 'préstamo incluido' : 'préstamos incluidos'} ·{' '}
                        {equipment.length} equipos en catálogo
                      </p>
                    </div>
                  )}

                  {exportError && (
                    <p
                      role="alert"
                      className="text-[12px] font-medium text-[#d70015] dark:text-[#ff6961]"
                    >
                      {exportError}
                    </p>
                  )}

                  {feedback && (
                    <div
                      role="status"
                      className="rounded-xl border border-[#1d7a36]/20 dark:border-[#30d158]/25 bg-[#eaf7ee] dark:bg-[#30d158]/12 px-4 py-3 text-[12px] space-y-2.5"
                    >
                      <p className="font-semibold text-[#1d7a36] dark:text-[#30d158]">
                        {feedback}
                      </p>

                      {generatedPdf && (
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={generatedPdf.blobUrl}
                            download={generatedPdf.filename}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#2c2e35] text-[#1d1d1f] dark:text-[#f5f5f7] font-medium hover:bg-[#fafafa] dark:hover:bg-[#363840] transition-colors"
                          >
                            <Download className="w-3.5 h-3.5 text-[#0071e3] dark:text-[#0a84ff]" aria-hidden="true" />
                            <span>Descargar ({generatedPdf.filename})</span>
                          </a>

                          <a
                            href={generatedPdf.blobUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white font-medium transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Abrir en nueva pestaña</span>
                          </a>

                          <button
                            type="button"
                            onClick={() => setShowPdfPreview((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#2c2e35] text-[#1d1d1f] dark:text-[#f5f5f7] font-medium hover:bg-[#fafafa] dark:hover:bg-[#363840] transition-colors"
                          >
                            {showPdfPreview ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Ocultar vista previa</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Vista previa visual</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {generatedPdf && showPdfPreview && (
                        <div className="pt-1 space-y-3 rounded-xl border border-black/[0.08] dark:border-white/[0.10] bg-white dark:bg-[#1e2024] p-3.5 text-[#1d1d1f] dark:text-[#f5f5f7]">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.06] dark:border-white/[0.08] pb-2.5">
                            <h3 className="text-[13px] font-semibold">{printReport.title}</h3>
                            <p className="text-[11px] font-mono text-[#6e6e73] dark:text-[#a1a1a6]">
                              {printReport.periodLabel} · {printReport.generatedBy}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div className="rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-[#f5f5f7] dark:bg-[#23252a] px-2.5 py-2">
                              <p className="text-[10px] text-[#6e6e73] dark:text-[#a1a1a6]">
                                Préstamos
                              </p>
                              <p className="text-[14px] font-bold tabular-nums">
                                {printReport.summary.totalLoans}
                              </p>
                            </div>
                            <div className="rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-[#f5f5f7] dark:bg-[#23252a] px-2.5 py-2">
                              <p className="text-[10px] text-[#6e6e73] dark:text-[#a1a1a6]">
                                Devueltos
                              </p>
                              <p className="text-[14px] font-bold tabular-nums">
                                {printReport.summary.returnedCount}
                              </p>
                            </div>
                            <div className="rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-[#f5f5f7] dark:bg-[#23252a] px-2.5 py-2">
                              <p className="text-[10px] text-[#6e6e73] dark:text-[#a1a1a6]">
                                En uso / Pend.
                              </p>
                              <p className="text-[14px] font-bold tabular-nums">
                                {printReport.summary.activeCount} / {printReport.summary.pendingCount}
                              </p>
                            </div>
                            <div className="rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-[#f5f5f7] dark:bg-[#23252a] px-2.5 py-2">
                              <p className="text-[10px] text-[#6e6e73] dark:text-[#a1a1a6]">
                                Utilización
                              </p>
                              <p className="text-[14px] font-bold tabular-nums">
                                {printReport.summary.utilizationPercent}%
                              </p>
                            </div>
                          </div>

                          {(generatedPdf.chartImages.demandChartUrl ||
                            generatedPdf.chartImages.statusChartUrl) && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {generatedPdf.chartImages.demandChartUrl && (
                                <img
                                  src={generatedPdf.chartImages.demandChartUrl}
                                  alt="Gráfica de demanda por instrumento"
                                  className="w-full rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-white"
                                />
                              )}
                              {generatedPdf.chartImages.statusChartUrl && (
                                <img
                                  src={generatedPdf.chartImages.statusChartUrl}
                                  alt="Gráfica de ocupación por categoría"
                                  className="w-full rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-white"
                                />
                              )}
                            </div>
                          )}

                          <p className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6] tabular-nums">
                            Incluye {printReport.loans.length} préstamos y {printReport.equipment.length}{' '}
                            modelos de inventario en tablas detalladas.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="h-11 px-3.5 rounded-[10px] border border-black/[0.08] dark:border-white/[0.12] bg-[#f5f5f7] dark:bg-[#23252a] hover:bg-[#e5e5ea] dark:hover:bg-[#2c2e35] text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] inline-flex items-center justify-center gap-2 pressable whitespace-nowrap"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-[#1d7a36] dark:text-[#30d158] shrink-0" aria-hidden="true" />
                      <span>Descargar CSV</span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePrintSimplified}
                      className="h-11 px-3.5 rounded-[10px] border border-black/[0.08] dark:border-white/[0.12] bg-[#f5f5f7] dark:bg-[#23252a] hover:bg-[#e5e5ea] dark:hover:bg-[#2c2e35] text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] inline-flex items-center justify-center gap-2 pressable whitespace-nowrap"
                    >
                      <Printer className="w-4 h-4 text-[#6e6e73] dark:text-[#a1a1a6] shrink-0" aria-hidden="true" />
                      <span>Imprimir / Simple</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportPdf}
                      className="h-11 px-3.5 rounded-[10px] bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-white text-[12px] font-medium inline-flex items-center justify-center gap-2 pressable whitespace-nowrap"
                    >
                      <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Descargar PDF</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {open &&
        createPortal(
          <div
            id="prestalab-print-portal"
            className="hidden print:block bg-white text-[#1d1d1f] p-2 space-y-5"
          >
            <header className="border-b-2 border-[#1d1d1f] pb-3 flex items-start justify-between gap-4 print-avoid-break">
              <div>
                <h1 className="text-xl font-bold text-[#1d1d1f]">{printReport.title}</h1>
                <p className="text-[12px] text-[#6e6e73] mt-0.5">
                  PrestaLab · Coordinación de Laboratorios
                </p>
              </div>
              <div className="text-right text-[11px] text-[#6e6e73] font-mono space-y-0.5">
                <p>Periodo: {printReport.periodLabel}</p>
                <p>Responsable: {printReport.generatedBy}</p>
                <p>Emitido: {issuedLabel}</p>
              </div>
            </header>

            <section className="grid grid-cols-4 gap-3 print-avoid-break">
              <div className="border border-[#d1d1d6] rounded-lg p-2.5">
                <p className="text-[10px] uppercase tracking-wide text-[#6e6e73]">Préstamos</p>
                <p className="text-lg font-bold tabular-nums text-[#1d1d1f]">
                  {printReport.summary.totalLoans}
                </p>
              </div>
              <div className="border border-[#d1d1d6] rounded-lg p-2.5">
                <p className="text-[10px] uppercase tracking-wide text-[#6e6e73]">Devueltos</p>
                <p className="text-lg font-bold tabular-nums text-[#1d1d1f]">
                  {printReport.summary.returnedCount}
                </p>
              </div>
              <div className="border border-[#d1d1d6] rounded-lg p-2.5">
                <p className="text-[10px] uppercase tracking-wide text-[#6e6e73]">
                  En préstamo / Pend.
                </p>
                <p className="text-lg font-bold tabular-nums text-[#1d1d1f]">
                  {printReport.summary.activeCount} / {printReport.summary.pendingCount}
                </p>
              </div>
              <div className="border border-[#d1d1d6] rounded-lg p-2.5">
                <p className="text-[10px] uppercase tracking-wide text-[#6e6e73]">Utilización</p>
                <p className="text-lg font-bold tabular-nums text-[#1d1d1f]">
                  {printReport.summary.utilizationPercent}% ({printReport.summary.availableUnits}/
                  {printReport.summary.totalStockUnits} disp.)
                </p>
              </div>
            </section>

            {printReport.dataset !== 'inventory' && (
              <section className="space-y-2">
                <h2 className="text-sm font-bold text-[#1d1d1f]">
                  Detalle de préstamos ({printReport.loans.length})
                </h2>
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="border-b border-[#8e8e93] bg-[#f5f5f7] text-[#1d1d1f]">
                      <th className="py-1.5 px-2">Folio</th>
                      <th className="py-1.5 px-2">Equipo</th>
                      <th className="py-1.5 px-2">Estudiante</th>
                      <th className="py-1.5 px-2 text-right">Cant.</th>
                      <th className="py-1.5 px-2">Solicitado</th>
                      <th className="py-1.5 px-2">Devolución</th>
                      <th className="py-1.5 px-2">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e5ea]">
                    {printReport.loans.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-3 px-2 text-center text-[#6e6e73]">
                          Sin préstamos registrados para el periodo seleccionado.
                        </td>
                      </tr>
                    ) : (
                      printReport.loans.map((loan) => (
                        <tr key={loan.id}>
                          <td className="py-1.5 px-2 font-mono">{formatLoanFolio(loan.id)}</td>
                          <td className="py-1.5 px-2 font-medium">{loan.equipment?.name}</td>
                          <td className="py-1.5 px-2">
                            {loan.student?.full_name}{' '}
                            {loan.student?.student_id_number && (
                              <span className="font-mono text-[#6e6e73]">
                                ({loan.student.student_id_number})
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 px-2 text-right font-mono">{loan.quantity}</td>
                          <td className="py-1.5 px-2 font-mono">
                            {formatShortDateTime(loan.request_date)}
                          </td>
                          <td className="py-1.5 px-2 font-mono">
                            {loan.actual_return_date
                              ? formatShortDateTime(loan.actual_return_date)
                              : formatDateOnly(loan.expected_return_date)}
                          </td>
                          <td className="py-1.5 px-2 font-medium">{loan.status}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>
            )}

            {printReport.dataset !== 'loans' && (
              <section className="space-y-2">
                <h2 className="text-sm font-bold text-[#1d1d1f]">
                  Resumen de inventario ({printReport.equipment.length} modelos)
                </h2>
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="border-b border-[#8e8e93] bg-[#f5f5f7] text-[#1d1d1f]">
                      <th className="py-1.5 px-2">Serie</th>
                      <th className="py-1.5 px-2">Instrumento</th>
                      <th className="py-1.5 px-2">Categoría</th>
                      <th className="py-1.5 px-2">Ubicación</th>
                      <th className="py-1.5 px-2 text-right">Disp. / Total</th>
                      <th className="py-1.5 px-2">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e5e5ea]">
                    {printReport.equipment.map((eq) => (
                      <tr key={eq.id}>
                        <td className="py-1.5 px-2 font-mono">
                          {eq.serial_number || `EQ-${eq.id}`}
                        </td>
                        <td className="py-1.5 px-2 font-medium">{eq.name}</td>
                        <td className="py-1.5 px-2">{eq.category}</td>
                        <td className="py-1.5 px-2">{eq.location}</td>
                        <td className="py-1.5 px-2 text-right font-mono">
                          {eq.available_quantity} / {eq.total_quantity}
                        </td>
                        <td className="py-1.5 px-2">
                          {eq.available_quantity > 0 ? 'Disponible' : 'Agotado'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            <footer className="pt-2 border-t border-[#d1d1d6] text-[10px] text-[#6e6e73] flex items-center justify-between">
              <span>PrestaLab · Gestión de Préstamos de Laboratorio</span>
              <span>Versión simplificada para impresión / PDF</span>
            </footer>
          </div>,
          document.body
        )}
    </>
  );
}
