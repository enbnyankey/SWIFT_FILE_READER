// PDF of the table the user is looking at (MX files, MT files).
// Design: "timeline and task report" slide - serif title, coloured header cells, full grid,
// round row markers on the left and progress-style status bars.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';

const FONT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets', 'fonts');
const FONT_FILES = { Body: 'Poppins-Regular.ttf', Medium: 'Poppins-Medium.ttf', Bold: 'Poppins-Bold.ttf' };
const FALLBACK = { Body: 'Body', Medium: 'Medium', Bold: 'Medium' };
const registerFonts = (doc) => {
    for (const [name, file] of Object.entries(FONT_FILES)) {
        const full = path.join(FONT_DIR, file);
        if (fs.existsSync(full)) doc.registerFont(name, full);
        else doc.registerFont(name, FALLBACK[name]);
    }
};

// Muted palette in the app's navy family (the bright orange version was too loud).
const C = {
    accent: '#2B3A67', // deep navy - row markers, record count, corner mark
    header1: '#E6EBF5', // header cells: lightest tints, cycling like the slide
    header2: '#EEF1F6',
    header3: '#E9EBEE',
    headerText: '#27325A',
    ink: '#1f2430',
    text: '#424854',
    muted: '#7b8190',
    grid: '#c3c8d2',
    chip: '#eef0f6',
    rule: '#c9cedb',
    green: '#7BB274',
    greenTrack: '#E7F2E5',
    amber: '#D6A447',
    amberTrack: '#F6EEDA',
    red: '#C4574F',
    redTrack: '#F4E0DD',
};
const HEADER_COLORS = [C.header1, C.header2, C.header3];
const M = 28;
const GUTTER = 0; // no row markers
const MAX_ROWS = 5000;

const fit = (doc, text, width) => {
    let value = String(text ?? '');
    if (doc.widthOfString(value) <= width) return value;
    while (value.length > 1 && doc.widthOfString(`${value}…`) > width) value = value.slice(0, -1);
    return `${value}…`;
};

const statusKind = (value) => {
    const v = String(value || '').toLowerCase();
    if (/(fail|error|reject)/.test(v)) return 'failed';
    if (/(pend|process|wait|queue)/.test(v)) return 'pending';
    if (/(print|success|deliver|moved|complete)/.test(v)) return 'done';
    return 'other';
};
const STATUS_BAR = {
    done: { fill: C.green, track: C.greenTrack, share: 1 },
    pending: { fill: C.amber, track: C.amberTrack, share: 0.6 },
    failed: { fill: C.red, track: C.redTrack, share: 1 },
    other: { fill: '#b8bcc2', track: '#eceef0', share: 0.35 },
};

export const parseTablePayload = (body = {}) => {
    const bad = (m) => Object.assign(new Error(m), { status: 400 });
    const columns = Array.isArray(body.columns) ? body.columns.slice(0, 12) : [];
    const rows = Array.isArray(body.rows) ? body.rows : [];
    if (!columns.length) throw bad('columns are required');
    if (rows.length > MAX_ROWS) throw bad(`Too many rows for one PDF (${rows.length}). Narrow the filters to ${MAX_ROWS} or fewer.`);
    return {
        title: String(body.title || 'Export').slice(0, 120),
        description: String(body.description || '').slice(0, 400),
        subtitle: String(body.subtitle || '').slice(0, 240),
        columns: columns.map((c) => ({
            label: String(c?.label ?? c ?? '').slice(0, 40),
            align: ['right', 'center'].includes(c?.align) ? c.align : 'left',
            weight: Math.min(6, Math.max(0.5, Number(c?.weight) || 1)),
            status: Boolean(c?.status),
        })),
        rows: rows.map((r) => (Array.isArray(r) ? r : []).slice(0, columns.length).map((v) => (v === null || v === undefined ? '' : String(v)))),
        totals: Array.isArray(body.totals) ? body.totals.slice(0, 8).map((t) => String(t).slice(0, 80)) : [],
    };
};

// ── small vector icons (white, drawn inside coloured shapes) ──
const iconDoc = (doc, x, y, s, color = '#ffffff') => {
    doc.save().lineWidth(1).strokeColor(color);
    doc.roundedRect(x, y, s * 0.78, s, 1.5).stroke();
    for (let i = 0; i < 3; i += 1) doc.moveTo(x + s * 0.18, y + s * (0.3 + i * 0.2)).lineTo(x + s * 0.6, y + s * (0.3 + i * 0.2)).stroke();
    doc.restore();
};
const iconList = (doc, x, y, s, color = '#ffffff') => {
    doc.save().lineWidth(1).strokeColor(color).fillColor(color);
    for (let i = 0; i < 3; i += 1) {
        doc.circle(x + s * 0.12, y + s * (0.18 + i * 0.32), s * 0.08).fill();
        doc.moveTo(x + s * 0.32, y + s * (0.18 + i * 0.32)).lineTo(x + s, y + s * (0.18 + i * 0.32)).stroke();
    }
    doc.restore();
};

export const buildTablePdf = (payload) =>
    new Promise((resolve, reject) => {
        const { title, description, subtitle, columns, rows, totals } = payload;
        const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: M, bufferPages: true, info: { Title: title, Author: 'MX File Monitor' } });
        const chunks = [];
        doc.on('data', (c) => chunks.push(c));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);
        registerFonts(doc);

        const W = doc.page.width;
        const H = doc.page.height;
        const tableX = M + GUTTER;
        const tableW = W - M - tableX;
        const generated = new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        const statusCol = columns.findIndex((c) => c.status);

        // ── Title block ──
        doc.font('Bold').fontSize(21).fillColor(C.ink).text(title, M, 26, { width: W - M * 2 - 150 });
        doc.font('Medium').fontSize(8.5).fillColor(C.accent).text(`${rows.length.toLocaleString('en-US')} ${rows.length === 1 ? 'RECORD' : 'RECORDS'}`, M, 34, { width: W - M * 2, align: 'right', characterSpacing: 0.6 });
        doc.font('Body').fontSize(8).fillColor(C.muted).text(`Generated ${generated}`, M, 47, { width: W - M * 2, align: 'right' });
        let y = Math.max(doc.y, 58) + 6;
        const intro = [description, subtitle].filter(Boolean).join('  ');
        if (intro) {
            doc.font('Body').fontSize(8).fillColor(C.muted).text(intro, M, y, { width: W - M * 2 });
            y = doc.y + 4;
        }
        if (totals.length) {
            let x = M;
            doc.font('Medium').fontSize(8).fillColor(C.ink).text('Totals:', x, y + 3, { lineBreak: false });
            x += doc.widthOfString('Totals:') + 8;
            doc.font('Body').fontSize(8);
            totals.forEach((t) => {
                const w = doc.widthOfString(t) + 14;
                if (x + w > W - M) return;
                doc.roundedRect(x, y, w, 15, 7.5).fill(C.chip);
                doc.fillColor(C.accent).text(t, x + 7, y + 4, { lineBreak: false });
                x += w + 6;
            });
            y += 21;
        }
        y += 12;

        // ── Table geometry ──
        const totalWeight = columns.reduce((s, c) => s + c.weight, 0);
        const widths = columns.map((c) => (c.weight / totalWeight) * tableW);
        const xs = widths.reduce((acc, w, i) => [...acc, acc[i] + w], [tableX]);
        const HEAD_H = 36;
        const ROW_H = 38;

        const header = (ty) => {
            columns.forEach((c, i) => {
                const color = HEADER_COLORS[i % HEADER_COLORS.length];
                doc.rect(xs[i], ty, widths[i], HEAD_H).fill(color);
                // Icon only on the first column and on wide columns, so short labels never get squeezed.
                const hasIcon = i === 0 || (i === 1 && widths[i] >= 95);
                doc.font('Medium').fontSize(9);
                const labelW = Math.min(doc.widthOfString(c.label), widths[i] - (hasIcon ? 34 : 10));
                const block = labelW + (hasIcon ? 20 : 0);
                const left = xs[i] + (widths[i] - block) / 2;
                if (hasIcon) {
                    doc.roundedRect(left - 2, ty + 9, 18, 18, 3).fill('#ffffff');
                    (i === 0 ? iconDoc : iconList)(doc, left + 2.5, ty + 12, 11, C.headerText);
                }
                doc.fillColor(C.headerText).text(c.label, left + (hasIcon ? 20 : 0), ty + (HEAD_H - 9) / 2 - 1, { width: labelW + 2, align: 'left', lineBreak: false, ellipsis: true });
            });
            // light header: thin grid lines around the cells
            doc.save().lineWidth(0.7).strokeColor(C.grid);
            xs.forEach((x) => doc.moveTo(x, ty).lineTo(x, ty + HEAD_H).stroke());
            doc.moveTo(tableX, ty).lineTo(tableX + tableW, ty).stroke();
            doc.moveTo(tableX, ty + HEAD_H).lineTo(tableX + tableW, ty + HEAD_H).lineWidth(1).strokeColor('#9aa3b5').stroke();
            doc.restore();
            return ty + HEAD_H;
        };

        const gridForRows = (top, bottom) => {
            doc.save().lineWidth(0.7).strokeColor(C.grid);
            xs.forEach((x) => doc.moveTo(x, top).lineTo(x, bottom).stroke());
            doc.restore();
        };

        y = header(y);
        let pageTop = y;
        if (!rows.length) {
            doc.rect(tableX, y, tableW, ROW_H * 1.5).lineWidth(0.7).stroke(C.grid);
            doc.font('Body').fontSize(10).fillColor(C.muted).text('No records for the selected filters.', tableX, y + ROW_H * 0.6, { width: tableW, align: 'center' });
        }

        rows.forEach((row, ri) => {
            if (y + ROW_H > H - 44) {
                gridForRows(pageTop, y);
                doc.addPage();
                doc.font('Medium').fontSize(11).fillColor(C.ink).text(`${title} (continued)`, M, 24);
                y = header(46);
                pageTop = y;
            }
            const kind = statusCol >= 0 ? statusKind(row[statusCol]) : 'other';

            const cy = y + ROW_H / 2;

            // cells
            columns.forEach((c, i) => {
                const value = row[i] ?? '';
                const x = xs[i];
                const w = widths[i];
                if (i === statusCol) {
                    const bar = STATUS_BAR[kind];
                    const bw = w - 16;
                    const bx = x + 8;
                    const by = cy - 7;
                    doc.roundedRect(bx, by, bw, 14, 7).fill(bar.track);
                    const fw = Math.max(26, bw * bar.share);
                    doc.roundedRect(bx, by, fw, 14, 7).fill(bar.fill);
                    if (bar.share < 1) doc.circle(bx + fw - 3, cy, 3).lineWidth(1).fillAndStroke('#ffffff', bar.fill);
                    // label centred on the whole bar so it is never cut short
                    doc.font('Medium').fontSize(7).fillColor(kind === 'failed' ? '#ffffff' : C.ink);
                    doc.text(fit(doc, value, bw - 10), bx, cy - 4.4, { width: bw, align: 'center', lineBreak: false });
                } else if (i === 0) {
                    doc.font('Medium').fontSize(8).fillColor(C.ink);
                    const opts = { width: w - 12, align: 'center', lineGap: -1.5 };
                    const h = Math.min(doc.heightOfString(value, opts), 26);
                    doc.text(value, x + 6, cy - h / 2 + 1, { ...opts, height: 26, ellipsis: true });
                } else {
                    doc.font('Body').fontSize(7.5).fillColor(C.text);
                    const opts = { width: w - 12, align: c.align, lineGap: -1.5 };
                    const h = Math.min(doc.heightOfString(value || ' ', opts), 24);
                    doc.text(value, x + 6, cy - h / 2 + 1, { ...opts, height: 24, ellipsis: true });
                }
            });
            doc.moveTo(tableX, y + ROW_H).lineTo(tableX + tableW, y + ROW_H).lineWidth(0.7).stroke(C.grid);
            y += ROW_H;
        });
        if (rows.length) gridForRows(pageTop, y);
        // light orange rule under the table, like the slide's bottom edge
        doc.moveTo(tableX, y + 1.5).lineTo(tableX + tableW, y + 1.5).lineWidth(1.2).stroke(C.rule);

        // ── Footer on every page ──
        const range = doc.bufferedPageRange();
        for (let i = range.start; i < range.start + range.count; i += 1) {
            doc.switchToPage(i);
            doc.page.margins.bottom = 0;
            doc.font('Body').fontSize(7).fillColor(C.muted)
                .text(`This report was generated by MX File Monitor on ${generated}. Confidential - for internal use.`, M, H - 22, { width: W - M * 2, align: 'center', lineBreak: false });
            doc.text(`Page ${i - range.start + 1} of ${range.count}`, M, H - 22, { width: W - M * 2 - 40, align: 'right', lineBreak: false });
        }
        doc.end();
    });
