// Settlement-style PDF of the outgoing payments report (A4 landscape), built with pdfkit.
// Layout mirrors the Reports page: header with seal, gradient banner, summary grouped by currency, transactions.
import PDFDocument from 'pdfkit';

const C = {
    navy: '#000083', ink: '#0f172a', text: '#334155', muted: '#64748b', faint: '#94a3b8', line: '#e2e8f0',
    zebra: '#f8fafc', soft: '#eef1fb', mx: '#1d3fd8', mt: '#7c3aed', purple: '#7c3aed', blue: '#2563eb',
    green: '#10b981', greenText: '#047857', amber: '#f59e0b', amberText: '#b45309',
};
const M = 36;
const NO_CURRENCY = 'Not specified';
const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const int = (n) => Number(n || 0).toLocaleString('en-US');
const fmtDateTime = (iso) => new Date(iso).toISOString().replace('T', ' ').slice(0, 16);
const fmtDay = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
const dmy = (iso) => { const [y, m, d] = iso.slice(0, 10).split('-'); return `${d}/${m}/${y}`; };

const fit = (doc, text, width) => {
    let value = String(text ?? '');
    if (doc.widthOfString(value) <= width) return value;
    while (value.length > 1 && doc.widthOfString(`${value}…`) > width) value = value.slice(0, -1);
    return `${value}…`;
};

const TITLES = { all: 'Outgoing Payments (MX & MT) Summary', mx: 'Outgoing MX Payments Summary', mt: 'Outgoing MT Payments Summary' };

const COLUMNS = [
    { key: 'createdAt', label: 'Date / time', width: 76, map: (r) => fmtDateTime(r.createdAt) },
    { key: 'system', label: 'Sys', width: 28 },
    { key: 'messageType', label: 'Type', width: 52 },
    { key: 'fileName', label: 'File name', width: 146 },
    { key: 'reference', label: 'Reference', width: 102 },
    { key: 'senderName', label: 'Sender', width: 104 },
    { key: 'receiverName', label: 'Receiver', width: 104 },
    { key: 'amount', label: 'Amount', width: 70, align: 'right', map: (r) => money(r.amount) },
    { key: 'currency', label: 'Ccy', width: 32, map: (r) => (r.currency === NO_CURRENCY ? '—' : r.currency) },
    { key: 'status', label: 'Status', width: 56 },
];

// Round seal like the one on the Reports page
const drawSeal = (doc, cx, cy, r, centre, date) => {
    doc.save();
    doc.circle(cx, cy, r).lineWidth(1.4).stroke(C.navy);
    doc.circle(cx, cy, r - 4).lineWidth(0.6).stroke(C.navy);
    doc.font('Helvetica-Bold').fontSize(5.6).fillColor(C.navy);
    // Place each letter by its real width so the ring reads evenly.
    const label = 'MX FILE MONITOR \u2022 SETTLEMENT \u2022 ';
    const radius = r - 9;
    const gap = 0.6; // extra tracking per letter, in points
    const widths = label.split('').map((ch) => doc.widthOfString(ch) + gap);
    const scale = (2 * Math.PI * radius) / widths.reduce((a, b) => a + b, 0);
    let travelled = 0;
    label.split('').forEach((ch, i) => {
        const w = widths[i] * scale;
        const angle = ((travelled + w / 2) / radius) - Math.PI / 2;
        travelled += w;
        const x = cx + Math.cos(angle) * radius;
        const y = cy + Math.sin(angle) * radius;
        doc.save().translate(x, y).rotate((angle * 180) / Math.PI + 90)
            .text(ch, -doc.widthOfString(ch) / 2, -2.2, { lineBreak: false }).restore();
    });
    doc.font('Helvetica-Bold').fontSize(9).fillColor(C.navy).text(centre, cx - r, cy - 7, { width: r * 2, align: 'center', lineBreak: false });
    doc.font('Helvetica').fontSize(5.5).fillColor(C.navy).text(date, cx - r, cy + 4, { width: r * 2, align: 'center', lineBreak: false });
    doc.restore();
};

export const buildReportPdf = ({ meta, summary, rows }) =>
    new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: M, bufferPages: true, info: { Title: TITLES[meta.system] || TITLES.all, Author: 'MX File Monitor' } });
        const chunks = [];
        doc.on('data', (c) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        const W = doc.page.width;
        const H = doc.page.height;
        const contentW = W - M * 2;

        // ── Header: eyebrow, title, subtitle, seal ──
        doc.font('Helvetica-Bold').fontSize(7.5).fillColor(C.navy).text('SETTLEMENT REPORT', M, 34, { characterSpacing: 1.2 });
        doc.font('Helvetica-Bold').fontSize(20).fillColor(C.ink).text(TITLES[meta.system] || TITLES.all, M, 46);
        doc.font('Helvetica').fontSize(8.5).fillColor(C.muted)
            .text(`Grouped by currency  ·  source: ${meta.system === 'mt' ? 'MT details' : meta.system === 'mx' ? 'MX details' : 'MX & MT details'}  ·  ${meta.statusLabel}`, M, 72);
        drawSeal(doc, W - M - 30, 58, 28, meta.system === 'all' ? 'MX·MT' : meta.system.toUpperCase(), dmy(meta.to));
        doc.moveTo(M, 96).lineTo(W - M, 96).lineWidth(0.6).stroke(C.line);

        // ── Gradient banner ──
        const bannerY = 108;
        const grad = doc.linearGradient(M, bannerY, W - M, bannerY);
        grad.stop(0, C.purple).stop(1, C.blue);
        doc.roundedRect(M, bannerY, contentW, 36, 6).fill(grad);
        doc.font('Helvetica-Bold').fontSize(11.5).fillColor('#ffffff').text('Summary report of outgoing payments', M + 16, bannerY + 13);
        doc.font('Helvetica').fontSize(7.5).fillColor('#e0e7ff')
            .text(`Session date: ${meta.from === meta.to ? dmy(meta.from) : `${dmy(meta.from)} – ${dmy(meta.to)}`}`, W - M - 236, bannerY + 9, { width: 220, align: 'right' })
            .text(`Generated on: ${dmy(meta.generatedAt)} ${fmtDateTime(meta.generatedAt).slice(11)} UTC`, W - M - 236, bannerY + 20, { width: 220, align: 'right' });

        // ── Summary grouped by currency ──
        let y = bannerY + 52;
        const sumCols = [
            { label: 'CURRENCY', x: 12, width: 150, align: 'left' },
            { label: 'NO. OF FILES', x: 170, width: 90, align: 'right' },
            { label: 'MX', x: 270, width: 70, align: 'right' },
            { label: 'MT', x: 350, width: 70, align: 'right' },
            { label: 'PRINTED', x: 430, width: 80, align: 'right' },
            { label: 'PENDING', x: 520, width: 80, align: 'right' },
            { label: 'TOTAL AMOUNT', x: contentW - 172, width: 160, align: 'right' },
        ];
        doc.rect(M, y, contentW, 20).fill(C.soft);
        doc.font('Helvetica-Bold').fontSize(7).fillColor(C.navy);
        sumCols.forEach((col) => doc.text(col.label, M + col.x, y + 7, { width: col.width, align: col.align, lineBreak: false }));
        y += 20;
        if (!summary.byCurrency.length) {
            doc.font('Helvetica').fontSize(9).fillColor(C.muted).text('No records for the selected filters.', M, y + 14, { width: contentW, align: 'center' });
            y += 40;
        }
        summary.byCurrency.forEach((c, i) => {
            if (i % 2 === 1) doc.rect(M, y, contentW, 24).fill(C.zebra);
            const none = c.currency === NO_CURRENCY;
            const cells = [none ? 'No currency' : c.currency, int(c.count), int(c.mx), int(c.mt), int(c.printed), int(c.pending), none && !c.total ? '—' : money(c.total)];
            cells.forEach((value, ci) => {
                const col = sumCols[ci];
                const bold = ci === 0 || ci === 6;
                doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5).fillColor(none && ci === 0 ? C.faint : bold ? C.ink : C.text)
                    .text(value, M + col.x, y + 8.5, { width: col.width, align: col.align, lineBreak: false });
            });
            doc.moveTo(M, y + 24).lineTo(M + contentW, y + 24).lineWidth(0.4).stroke(C.line);
            y += 24;
        });
        if (summary.byCurrency.length) {
            doc.rect(M, y, contentW, 26).fill(C.navy);
            const totals = ['TOTAL', int(summary.totalFiles), int(summary.mxFiles), int(summary.mtFiles), int(summary.printed), int(summary.pending)];
            totals.forEach((value, ci) => {
                const col = sumCols[ci];
                doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#ffffff').text(value, M + col.x, y + 9.5, { width: col.width, align: col.align, lineBreak: false });
            });
            const amounts = summary.byCurrency.filter((c) => c.currency !== NO_CURRENCY || c.total).map((c) => `${c.currency} ${money(c.total)}`);
            doc.font('Helvetica-Bold').fontSize(8).fillColor('#ffffff')
                .text(fit(doc, amounts.length === 1 ? money(summary.byCurrency.find((c) => c.currency !== NO_CURRENCY)?.total) : amounts.join('  ·  '), sumCols[6].width + 120), M + sumCols[6].x - 120, y + 9.5, { width: sumCols[6].width + 120, align: 'right', lineBreak: false });
            y += 26;
        }
        if (summary.failedTransfers) {
            doc.font('Helvetica').fontSize(7.5).fillColor(C.muted).text(`Failed transfers in this period: ${int(summary.failedTransfers)} (not included above).`, M, y + 6);
            y += 14;
        }

        // ── Transactions ──
        // Roomy rows so each line reads clearly (was 14–17pt).
        const rowH = 24;
        const tableHeader = (ty) => {
            doc.rect(M, ty, contentW, 22).fill(C.navy);
            let x = M + 6;
            doc.font('Helvetica-Bold').fontSize(7).fillColor('#ffffff');
            COLUMNS.forEach((col) => {
                doc.text(col.label.toUpperCase(), x, ty + 8, { width: col.width - 6, align: col.align || 'left', lineBreak: false });
                x += col.width;
            });
            return ty + 22;
        };

        y += 18;
        if (y + 80 > H - 48) {
            doc.addPage();
            y = 50;
        }
        doc.font('Helvetica-Bold').fontSize(11).fillColor(C.ink).text('Transactions', M, y);
        doc.font('Helvetica').fontSize(7.5).fillColor(C.muted).text(`${int(rows.length)} file${rows.length === 1 ? '' : 's'} · newest first`, M + 78, y + 2.5);
        y += 18;


        if (!rows.length) {
            doc.roundedRect(M, y, contentW, 50, 6).lineWidth(0.8).dash(3, { space: 3 }).stroke(C.line).undash();
            doc.font('Helvetica').fontSize(9).fillColor(C.muted).text('No records for the selected filters.', M, y + 20, { width: contentW, align: 'center' });
        } else {
            y = tableHeader(y);
            rows.forEach((row, i) => {
                if (y + rowH > H - 48) {
                    doc.addPage();
                    doc.font('Helvetica-Bold').fontSize(7).fillColor(C.navy).text('SETTLEMENT REPORT', M, 22, { characterSpacing: 1.2 });
                    doc.font('Helvetica').fontSize(8).fillColor(C.muted).text(`${TITLES[meta.system] || TITLES.all}  ·  ${fmtDay(meta.from)} – ${fmtDay(meta.to)}  ·  continued`, M, 22, { width: contentW, align: 'right' });
                    y = tableHeader(40);
                }
                if (i % 2 === 1) doc.rect(M, y, contentW, rowH).fill(C.zebra);
                let x = M + 6;
                const textY = y + (rowH - 7.5) / 2 + 0.5;
                COLUMNS.forEach((col) => {
                    const raw = col.map ? col.map(row) : row[col.key];
                    if (col.key === 'status') {
                        const printed = row.status === 'Printed';
                        doc.circle(x + 3, y + rowH / 2, 2.4).fill(printed ? C.green : C.amber);
                        doc.font('Helvetica-Bold').fontSize(7.5).fillColor(printed ? C.greenText : C.amberText).text(row.status, x + 9, textY, { lineBreak: false });
                    } else {
                        const bold = col.key === 'amount' || col.key === 'fileName';
                        doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.5)
                            .fillColor(col.key === 'system' ? (row.system === 'MX' ? C.mx : C.mt) : bold ? C.ink : C.text);
                        doc.text(fit(doc, raw, col.width - 8), x, textY, { width: col.width - 6, align: col.align || 'left', lineBreak: false });
                    }
                    x += col.width;
                });
                doc.moveTo(M, y + rowH).lineTo(M + contentW, y + rowH).lineWidth(0.4).stroke(C.line);
                y += rowH;
            });
        }

        // ── Footer on every page ──
        const range = doc.bufferedPageRange();
        for (let i = 0; i < range.count; i++) {
            doc.switchToPage(range.start + i);
            doc.page.margins.bottom = 0;
            const fy = H - 30;
            doc.moveTo(M, fy - 6).lineTo(W - M, fy - 6).lineWidth(0.5).stroke(C.line);
            doc.font('Helvetica').fontSize(7).fillColor(C.faint).text('MX File Monitor  ·  Settlement report  ·  Confidential', M, fy, { lineBreak: false });
            doc.text(`Page ${i + 1} of ${range.count}`, W - M - 100, fy, { width: 100, align: 'right', lineBreak: false });
        }

        doc.end();
    });
