const PDFDocument = require('pdfkit');
const path = require('path');
const fs = require('fs');

const COLORS = {
  primary: '#003366',
  accent: '#FFD700',
  headerBg: '#003366',
  tableHeader: '#1a3a5c',
  tableRowAlt: '#f0f4f8',
  border: '#cccccc',
  text: '#1a1a1a',
  lightText: '#555555',
  white: '#ffffff',
};

function generateCertificatePDF(certData) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true });
    const buffers = [];

    doc.on('data', (chunk) => buffers.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(buffers)));
    doc.on('error', reject);

    const W = doc.page.width;
    const H = doc.page.height;
    const MARGIN = 40;
    const CONTENT_W = W - MARGIN * 2;

    // ── Header band ──────────────────────────────────────────────
    doc.rect(0, 0, W, 80).fill(COLORS.headerBg);

    // Logo placeholder (PK text logo)
    doc
      .fillColor(COLORS.white)
      .fontSize(22)
      .font('Helvetica-Bold')
      .text('PK', MARGIN, 20, { width: 60, align: 'center' });
    doc
      .fillColor(COLORS.accent)
      .fontSize(8)
      .font('Helvetica')
      .text('protokimica', MARGIN, 44, { width: 60, align: 'center' });

    // Title (centered in the space between logo and metadata box)
    doc
      .fillColor(COLORS.white)
      .fontSize(15)
      .font('Helvetica-Bold')
      .text('CERTIFICADO DE ANÁLISIS', 120, 32, { width: W - 120 - 175, align: 'center' });

    // Metadata box top-right
    const metaX = W - 165;
    doc.fillColor(COLORS.white).fontSize(7).font('Helvetica');
    doc.text(`Código: AP-F-06`, metaX, 18);
    doc.text(`Fecha: ${formatDate(new Date())}`, metaX, 30);
    doc.text(`Versión: 08`, metaX, 42);
    doc.text(`Página: 1 de 1`, metaX, 54);

    // NIT
    doc
      .fillColor(COLORS.text)
      .fontSize(8)
      .font('Helvetica')
      .text('NIT: 890.922.294-4', MARGIN, 90);

    // ── Product name ─────────────────────────────────────────────
    doc
      .fillColor(COLORS.primary)
      .fontSize(14)
      .font('Helvetica-Bold')
      .text(certData.producto || 'PRODUCTO', MARGIN, 110, { align: 'center', width: CONTENT_W });

    // ── Info fields ───────────────────────────────────────────────
    let y = 138;

    function infoRow(label, value) {
      const labelText = `${label}: `;
      doc.fontSize(9).font('Helvetica-Bold');
      const labelW = doc.widthOfString(labelText);
      const valueText = value || '—';
      const valueW = CONTENT_W - labelW;

      // Calcular altura según el valor (puede tener varias líneas)
      doc.font('Helvetica');
      const valueH = doc.heightOfString(valueText, { width: valueW });
      const rowH = Math.max(14, valueH + 2);

      doc.fillColor(COLORS.primary).font('Helvetica-Bold').text(labelText, MARGIN, y, { continued: false, width: labelW });
      doc.fillColor(COLORS.text).font('Helvetica').text(valueText, MARGIN + labelW, y, { width: valueW });
      y += rowH;
    }

    infoRow('Código PK', certData.codigo_pk || '');
    infoRow('Número Lote de Protokimica SAS', certData.lote_protokimica || '');
    infoRow('Número lote del Fabricante', certData.lote_fabricante || '');
    infoRow('Proveedor / Fabricante', certData.proveedor || '');
    infoRow('Fecha de Fabricación', certData.fecha_fabricacion || '');
    infoRow('Fecha de vencimiento (DD/MM/AA)', certData.fecha_vencimiento || '');

    y += 6;

    // ── Section title ─────────────────────────────────────────────
    doc.rect(MARGIN, y, CONTENT_W, 18).fill(COLORS.tableHeader);
    doc
      .fillColor(COLORS.white)
      .fontSize(9)
      .font('Helvetica-Bold')
      .text('ESPECIFICACIONES DEL PRODUCTO', MARGIN, y + 4, { align: 'center', width: CONTENT_W });
    y += 22;

    // ── Parameters table ──────────────────────────────────────────
    const cols = [
      { label: 'PARÁMETRO', width: CONTENT_W * 0.28 },
      { label: 'UNIDAD', width: CONTENT_W * 0.10 },
      { label: 'REQUISITO', width: CONTENT_W * 0.22 },
      { label: 'MÉTODO', width: CONTENT_W * 0.17 },
      { label: 'RESULTADOS', width: CONTENT_W * 0.23 },
    ];

    // Table header
    doc.rect(MARGIN, y, CONTENT_W, 16).fill(COLORS.tableHeader);
    let cx = MARGIN;
    cols.forEach((col) => {
      doc
        .fillColor(COLORS.white)
        .fontSize(7.5)
        .font('Helvetica-Bold')
        .text(col.label, cx + 3, y + 4, { width: col.width - 6, align: 'center' });
      cx += col.width;
    });
    y += 16;

    // Table rows
    const params = certData.parametros || [];
    params.forEach((param, i) => {
      const rowH = estimateRowHeight(doc, param, cols);
      const isAlt = i % 2 === 1;
      doc.rect(MARGIN, y, CONTENT_W, rowH).fill(isAlt ? COLORS.tableRowAlt : COLORS.white);

      // Border
      doc.rect(MARGIN, y, CONTENT_W, rowH).stroke(COLORS.border);

      cx = MARGIN;
      const values = [param.nombre, param.unidad, param.requisito, param.metodo, param.resultado];
      values.forEach((val, j) => {
        doc
          .fillColor(COLORS.text)
          .fontSize(7.5)
          .font('Helvetica')
          .text(val || '-', cx + 3, y + 3, {
            width: cols[j].width - 6,
            align: j === 0 ? 'left' : 'center',
            lineGap: 1,
          });
        cx += cols[j].width;
      });

      y += rowH;
    });

    y += 12;

    // ── Signatures ────────────────────────────────────────────────
    function signLine(label, name) {
      doc
        .fillColor(COLORS.primary)
        .fontSize(8.5)
        .font('Helvetica-Bold')
        .text(`${label}: `, MARGIN, y, { continued: true });
      doc.fillColor(COLORS.text).font('Helvetica').text(name || '');
      y += 14;
    }

    signLine(
      'Revisado por analista de Aseguramiento',
      certData.revisado_por || 'Diego A Higuita R.'
    );
    signLine(
      'Aprobado Por Supervisor de Aseguramiento',
      certData.aprobado_por || 'Catherine Tobón'
    );

    y += 8;

    // ── Legal note ────────────────────────────────────────────────
    const note =
      'Nota: Los resultados reportados en el presente certificado son tomados de la información suministrada por nuestro proveedor, por lo tanto, se fundamenta en sus técnicas de análisis. Esta información no exime al comprador de realizar sus propios análisis.';
    doc
      .fillColor(COLORS.lightText)
      .fontSize(6.5)
      .font('Helvetica-Oblique')
      .text(note, MARGIN, y, { width: CONTENT_W, align: 'justify' });

    // ── Footer ────────────────────────────────────────────────────
    doc.rect(0, H - 40, W, 40).fill(COLORS.headerBg);
    doc
      .fillColor(COLORS.white)
      .fontSize(6.5)
      .font('Helvetica')
      .text(
        'Productos Químicos al por Mayor y al Detal – Artículos para Laboratorio y Reactivos\nDirección: Cra. 52 No 6 Sur | Medellín – Colombia  PBX: (+57) (4) 444-8787\nE-mail: servicioalcliente@protokimica.com  Web: www.protokimica.com',
        MARGIN,
        H - 36,
        { align: 'center', width: CONTENT_W }
      );

    doc.end();
  });
}

function estimateRowHeight(doc, param, cols) {
  doc.fontSize(7.5).font('Helvetica');
  const values = [param.nombre, param.unidad, param.requisito, param.metodo, param.resultado];
  let maxH = 12;
  values.forEach((val, j) => {
    const h = doc.heightOfString(val || '-', { width: cols[j].width - 6 });
    if (h > maxH) maxH = h;
  });
  return Math.max(16, maxH + 6);
}

function formatDate(d) {
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

module.exports = { generateCertificatePDF };
