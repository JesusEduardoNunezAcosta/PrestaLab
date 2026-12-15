import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { computeAdminAnalytics } from './analytics';
import { filterLoansByMonth, formatMonthLabel } from './exportReports';
import { formatDateOnly, formatLoanFolio, formatShortDateTime } from './dateFormat';

export function triggerBlobDownload(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    if (link.parentNode) {
      link.parentNode.removeChild(link);
    }
  }, 1000);
  return url;
}

export function downloadCsvFile(filename, csvContent) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = triggerBlobDownload(filename, blob);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 60000);
}

function getDocLastAutoTableY(doc, fallback) {
  const val = doc.lastAutoTable?.finalY;
  return typeof val === 'number' ? val : fallback;
}

function drawEquipmentDemandChartImage(rows) {
  if (typeof document === 'undefined') return null;
  const width = 920;
  const height = 430;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#1d1d1f';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Demanda y reservas por instrumento', 28, 38);

  ctx.fillStyle = '#6e6e73';
  ctx.font = '15px sans-serif';
  ctx.fillText('Solicitudes registradas (azul) vs. unidades solicitadas (celeste)', 28, 62);

  const items = rows.slice(0, 6);
  const maxVal = Math.max(
    1,
    ...items.map((r) => Math.max(r.totalReservations, r.totalUnitsRequested))
  );

  const startY = 98;
  const rowGap = 52;
  const barMaxWidth = 490;

  items.forEach((item, idx) => {
    const y = startY + idx * rowGap;

    ctx.fillStyle = '#1d1d1f';
    ctx.font = 'bold 15px sans-serif';
    const shortName = item.name.length > 26 ? `${item.name.slice(0, 25)}…` : item.name;
    ctx.fillText(shortName, 28, y + 14);

    ctx.fillStyle = '#6e6e73';
    ctx.font = '13px monospace';
    ctx.fillText(`${item.code} · Util. ${item.utilizationRate}%`, 28, y + 32);

    const barX = 305;
    ctx.fillStyle = '#f2f2f7';
    ctx.fillRect(barX, y + 4, barMaxWidth, 12);
    ctx.fillRect(barX, y + 20, barMaxWidth, 10);

    const resW = Math.max(
      item.totalReservations > 0 ? 12 : 0,
      Math.round((item.totalReservations / maxVal) * barMaxWidth)
    );
    ctx.fillStyle = '#0071e3';
    ctx.fillRect(barX, y + 4, resW, 12);

    const unitsW = Math.max(
      item.totalUnitsRequested > 0 ? 12 : 0,
      Math.round((item.totalUnitsRequested / maxVal) * barMaxWidth)
    );
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(barX, y + 20, unitsW, 10);

    ctx.fillStyle = '#1d1d1f';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(
      `${item.totalReservations} sol. / ${item.totalUnitsRequested} u.`,
      barX + barMaxWidth + 14,
      y + 22
    );
  });

  ctx.fillStyle = '#0071e3';
  ctx.fillRect(28, height - 28, 14, 14);
  ctx.fillStyle = '#1d1d1f';
  ctx.font = '14px sans-serif';
  ctx.fillText('Solicitudes', 50, height - 16);

  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(160, height - 28, 14, 14);
  ctx.fillStyle = '#1d1d1f';
  ctx.font = '14px sans-serif';
  ctx.fillText('Unidades pedidas', 182, height - 16);

  return canvas.toDataURL('image/jpeg', 0.92);
}

function drawStatusAndCategoryChartImage({
  utilizationPercent,
  statusDistribution,
  categoryBreakdown,
}) {
  if (typeof document === 'undefined') return null;
  const width = 920;
  const height = 430;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#1d1d1f';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Estado de préstamos y ocupación por categoría', 28, 38);

  ctx.fillStyle = '#6e6e73';
  ctx.font = '15px sans-serif';
  ctx.fillText('Distribución del periodo y capacidad ocupada por área', 28, 62);

  const cx = 148;
  const cy = 205;
  const outerR = 88;
  const innerR = 54;
  const total = statusDistribution.reduce((s, d) => s + d.count, 0);

  if (total === 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, (outerR + innerR) / 2, 0, Math.PI * 2);
    ctx.strokeStyle = '#e5e5ea';
    ctx.lineWidth = outerR - innerR;
    ctx.stroke();
  } else {
    let angle = -Math.PI / 2;
    for (const seg of statusDistribution) {
      if (seg.count <= 0) continue;
      const slice = (seg.count / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, (outerR + innerR) / 2, angle, angle + slice);
      ctx.strokeStyle = seg.color;
      ctx.lineWidth = outerR - innerR;
      ctx.stroke();
      angle += slice;
    }
  }

  ctx.fillStyle = '#1d1d1f';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${utilizationPercent}%`, cx, cy + 4);
  ctx.fillStyle = '#6e6e73';
  ctx.font = '13px sans-serif';
  ctx.fillText('OCUPADO', cx, cy + 25);
  ctx.textAlign = 'left';

  const ly = 326;
  const lx = 36;
  statusDistribution.forEach((seg, i) => {
    const colX = lx + (i % 2) * 150;
    const rowY = ly + Math.floor(i / 2) * 28;
    ctx.fillStyle = seg.color;
    ctx.fillRect(colX, rowY, 12, 12);
    ctx.fillStyle = '#1d1d1f';
    ctx.font = '13px sans-serif';
    ctx.fillText(`${seg.label}: ${seg.count}`, colX + 18, rowY + 11);
  });

  ctx.fillStyle = '#e5e5ea';
  ctx.fillRect(365, 92, 2, 305);

  ctx.fillStyle = '#1d1d1f';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('Utilización por categoría', 396, 118);

  const catStartY = 148;
  const catGap = 50;
  const trackW = 470;

  categoryBreakdown.slice(0, 5).forEach((cat, idx) => {
    const y = catStartY + idx * catGap;
    ctx.fillStyle = '#1d1d1f';
    ctx.font = 'bold 15px sans-serif';
    const catName = cat.category.length > 26 ? `${cat.category.slice(0, 25)}…` : cat.category;
    ctx.fillText(catName, 396, y + 12);

    ctx.fillStyle = '#6e6e73';
    ctx.font = '14px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(
      `${cat.inUseUnits}/${cat.totalUnits} u. (${cat.utilizationPercent}%)`,
      396 + trackW,
      y + 12
    );
    ctx.textAlign = 'left';

    ctx.fillStyle = '#e5e5ea';
    ctx.fillRect(396, y + 22, trackW, 13);

    const fillW = Math.round((cat.utilizationPercent / 100) * trackW);
    ctx.fillStyle = cat.utilizationPercent >= 75 ? '#d97706' : '#0071e3';
    ctx.fillRect(396, y + 22, fillW, 13);
  });

  return canvas.toDataURL('image/jpeg', 0.92);
}

function drawKpiCard(doc, x, y, w, h, accent, title, value, subtitle) {
  doc.setFillColor(245, 245, 247);
  doc.setDrawColor(229, 229, 234);
  doc.roundedRect(x, y, w, h, 6, 6, 'FD');

  doc.setFillColor(accent[0], accent[1], accent[2]);
  doc.roundedRect(x, y, w, 4, 2, 2, 'F');

  doc.setTextColor(110, 110, 115);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(title, x + 10, y + 19);

  doc.setTextColor(29, 29, 31);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(value, x + 10, y + 40);

  doc.setTextColor(110, 110, 115);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(subtitle, x + 10, y + 54);
}

export function generatePdfReport({
  dataset,
  monthKey,
  equipment = [],
  loans = [],
  users = [],
  generatedBy,
}) {
  const filteredLoans = filterLoansByMonth(loans, monthKey);
  const analytics = computeAdminAnalytics({ equipment, loans: filteredLoans });

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 36;
  const usableWidth = pageWidth - marginX * 2;

  const datasetLabel =
    dataset === 'combined'
      ? 'Reporte Integral Mensual'
      : dataset === 'loans'
        ? 'Reporte Detallado de Préstamos'
        : 'Reporte Ejecutivo de Inventario';

  doc.setFillColor(29, 29, 31);
  doc.rect(0, 0, pageWidth, 74, 'F');
  doc.setFillColor(0, 113, 227);
  doc.rect(0, 74, pageWidth, 4, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(`PrestaLab — ${datasetLabel}`, marginX, 32);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(209, 209, 214);
  const periodLabel = formatMonthLabel(monthKey);
  doc.text(
    `Periodo: ${periodLabel}  ·  Coordinación: ${generatedBy}  ·  Emitido: ${formatShortDateTime(new Date().toISOString())}`,
    marginX,
    53
  );

  let cursorY = 96;

  const students = users.filter((u) => u.role !== 'admin');
  const blockedUsers = students.filter((u) => u.status === 'blocked');
  const photoDocumentedLoans = filteredLoans.filter(
    (l) => Boolean(l.return_photo_url || l.checkout_photo_url)
  ).length;
  const outOfStockModels = equipment.filter((e) => (e.available_quantity || 0) === 0).length;

  const cardGap = 10;
  const cardW = (usableWidth - cardGap * 4) / 5;
  const cardH = 64;

  drawKpiCard(
    doc,
    marginX,
    cursorY,
    cardW,
    cardH,
    [0, 113, 227],
    'Utilización global',
    `${analytics.inventoryUtilizationPercent}%`,
    `${analytics.totalStockUnits - analytics.availableStockUnits} de ${analytics.totalStockUnits} u. en préstamo`
  );
  drawKpiCard(
    doc,
    marginX + (cardW + cardGap),
    cursorY,
    cardW,
    cardH,
    [29, 122, 54],
    'Solicitudes del periodo',
    String(analytics.totalLoans),
    `${analytics.returnedCount} devueltas · ${analytics.approvedCount} en uso`
  );
  drawKpiCard(
    doc,
    marginX + (cardW + cardGap) * 2,
    cursorY,
    cardW,
    cardH,
    [217, 119, 6],
    'Cola operativa',
    `${analytics.pendingCount} pend.`,
    `${analytics.approvedCount} activas · ${analytics.overdueCount} vencidas`
  );
  drawKpiCard(
    doc,
    marginX + (cardW + cardGap) * 3,
    cursorY,
    cardW,
    cardH,
    [14, 165, 233],
    'Evidencia fotográfica',
    String(photoDocumentedLoans),
    `${outOfStockModels} modelos sin stock`
  );
  drawKpiCard(
    doc,
    marginX + (cardW + cardGap) * 4,
    cursorY,
    cardW,
    cardH,
    [215, 0, 21],
    'Cuentas sancionadas',
    String(blockedUsers.length),
    `${students.length} estudiantes registrados`
  );

  cursorY += cardH + 18;

  const leftChartImg = drawEquipmentDemandChartImage(analytics.topRequestedEquipment);
  const rightChartImg = drawStatusAndCategoryChartImage({
    utilizationPercent: analytics.inventoryUtilizationPercent,
    statusDistribution: analytics.statusDistribution,
    categoryBreakdown: analytics.categoryBreakdown,
  });

  const chartGap = 14;
  const chartW = (usableWidth - chartGap) / 2;
  const chartH = Math.round(chartW * (430 / 920));

  if (leftChartImg && rightChartImg) {
    doc.setDrawColor(229, 229, 234);
    doc.roundedRect(marginX, cursorY, chartW, chartH, 6, 6, 'S');
    doc.addImage(
      leftChartImg,
      'JPEG',
      marginX + 2,
      cursorY + 2,
      chartW - 4,
      chartH - 4,
      undefined,
      'FAST'
    );

    doc.roundedRect(marginX + chartW + chartGap, cursorY, chartW, chartH, 6, 6, 'S');
    doc.addImage(
      rightChartImg,
      'JPEG',
      marginX + chartW + chartGap + 2,
      cursorY + 2,
      chartW - 4,
      chartH - 4,
      undefined,
      'FAST'
    );

    cursorY += chartH + 20;
  }

  if (cursorY > pageHeight - 150) {
    doc.addPage();
    cursorY = 42;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(29, 29, 31);
  doc.text('Ranking de demanda y utilización por instrumento', marginX, cursorY);
  cursorY += 8;

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [
      [
        '#',
        'Serie',
        'Instrumento',
        'Categoría',
        'Solicitudes',
        'Unidades',
        'Stock disp./total',
        'Utilización',
      ],
    ],
    body: analytics.topRequestedEquipment.map((r, i) => [
      String(i + 1).padStart(2, '0'),
      r.code,
      r.name,
      r.category,
      String(r.totalReservations),
      String(r.totalUnitsRequested),
      `${r.availableStock} / ${r.totalStock}`,
      `${r.utilizationRate}%`,
    ]),
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [0, 113, 227], textColor: 255 },
    alternateRowStyles: { fillColor: [245, 245, 247] },
  });

  cursorY = getDocLastAutoTableY(doc, cursorY + 80) + 24;

  if (dataset === 'combined' || dataset === 'loans') {
    if (cursorY > pageHeight - 130) {
      doc.addPage();
      cursorY = 42;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(29, 29, 31);
    doc.text(`Detalle operativo de préstamos (${filteredLoans.length})`, marginX, cursorY);
    cursorY += 8;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [
        [
          'Folio',
          'Equipo',
          'Estudiante',
          'Motivo',
          'Cant.',
          'Solicitud',
          'Devolución',
          'Evidencia',
          'Estado',
          'Comentarios',
        ],
      ],
      body:
        filteredLoans.length > 0
          ? filteredLoans.map((l) => {
              const photoTag = l.return_photo_url
                ? 'Con foto'
                : 'Sin foto';
              const notes = l.return_comments || l.admin_notes || '—';
              return [
                formatLoanFolio(l.id),
                l.equipment?.name || `Equipo #${l.equipment_id}`,
                `${l.student?.full_name || 'Estudiante'} (${l.student?.student_id_number || l.student?.email || ''})`,
                l.request_reason || '—',
                String(l.quantity),
                formatShortDateTime(l.request_date),
                l.actual_return_date
                  ? formatShortDateTime(l.actual_return_date)
                  : formatDateOnly(l.expected_return_date),
                photoTag,
                l.status,
                notes,
              ];
            })
          : [['—', 'Sin solicitudes registradas en este periodo', '—', '—', '0', '—', '—', '—', '—', '—']],
      styles: { fontSize: 7.8, cellPadding: 4.5, overflow: 'linebreak' },
      columnStyles: {
        0: { cellWidth: 48 },
        4: { cellWidth: 32, halign: 'right' },
        7: { cellWidth: 52 },
        8: { cellWidth: 58 },
      },
      headStyles: { fillColor: [29, 29, 31], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 245, 247] },
    });

    cursorY = getDocLastAutoTableY(doc, cursorY + 80) + 24;
  }

  if (dataset === 'combined' || dataset === 'inventory') {
    if (cursorY > pageHeight - 130) {
      doc.addPage();
      cursorY = 42;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(29, 29, 31);
    doc.text(`Inventario completo de laboratorio (${equipment.length} modelos)`, marginX, cursorY);
    cursorY += 8;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [
        [
          'Serie',
          'Instrumento',
          'Categoría',
          'Ubicación',
          'Especificaciones',
          'Disp. / Total',
          'En préstamo',
          'Estado',
        ],
      ],
      body: equipment.map((eq) => [
        eq.serial_number || `EQ-${eq.id}`,
        eq.name,
        eq.category,
        eq.location,
        eq.specifications || eq.description || '—',
        `${eq.available_quantity} / ${eq.total_quantity}`,
        String(Math.max(0, (eq.total_quantity || 0) - (eq.available_quantity || 0))),
        eq.available_quantity > 0 ? 'Disponible' : 'Agotado',
      ]),
      styles: { fontSize: 7.8, cellPadding: 4.5, overflow: 'linebreak' },
      columnStyles: {
        0: { cellWidth: 64 },
        5: { cellWidth: 58, halign: 'right' },
        6: { cellWidth: 54, halign: 'right' },
      },
      headStyles: { fillColor: [29, 29, 31], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 245, 247] },
    });

    cursorY = getDocLastAutoTableY(doc, cursorY + 80) + 24;
  }

  if (students.length > 0 && dataset !== 'inventory') {
    if (cursorY > pageHeight - 120) {
      doc.addPage();
      cursorY = 42;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(29, 29, 31);
    doc.text(
      `Control de cuentas de estudiantes (${students.length} registrados · ${blockedUsers.length} sancionados)`,
      marginX,
      cursorY
    );
    cursorY += 8;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['Matrícula', 'Estudiante', 'Correo', 'Estado', 'Motivo de sanción / notas']],
      body: students.map((u) => [
        u.student_id_number || '—',
        u.full_name,
        u.email,
        u.status === 'blocked' ? 'Sancionado' : 'Activo',
        u.status === 'blocked' ? u.suspension_reason || 'Sanción administrativa' : 'Sin incidencias',
      ]),
      styles: { fontSize: 8, cellPadding: 4.5 },
      headStyles: { fillColor: [58, 58, 60], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 245, 247] },
    });
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(110, 110, 115);
    doc.text(
      `PrestaLab · Coordinación de Laboratorios · ${periodLabel}`,
      marginX,
      pageHeight - 18
    );
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 18, {
      align: 'right',
    });
  }

  const suffix = monthKey === 'all' ? 'historico' : monthKey;
  const filename = `prestalab-reporte-${dataset}-${suffix}.pdf`;
  const rawBlob = doc.output('blob');
  const blob =
    rawBlob.type === 'application/pdf'
      ? rawBlob
      : new Blob([rawBlob], { type: 'application/pdf' });
  const blobUrl = triggerBlobDownload(filename, blob);

  return {
    filename,
    blob,
    blobUrl,
    chartImages: {
      demandChartUrl: leftChartImg,
      statusChartUrl: rightChartImg,
    },
  };
}
