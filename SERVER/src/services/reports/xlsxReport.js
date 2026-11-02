// Builds a styled .xlsx workbook (Summary + Files sheets) without extra packages.
// An .xlsx file is a zip of XML parts; this writes those parts and zips them with Node's zlib.
import zlib from 'zlib';

// ─────────── Minimal zip writer (deflate) ───────────
const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        table[n] = c >>> 0;
    }
    return table;
})();
const crc32 = (buf) => {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
};

const zip = (files) => {
    const locals = [];
    const centrals = [];
    let offset = 0;
    const now = new Date();
    const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xffff;
    const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;

    for (const { name, content } of files) {
        const nameBuf = Buffer.from(name, 'utf8');
        const data = Buffer.from(content, 'utf8');
        const compressed = zlib.deflateRawSync(data);
        const crc = crc32(data);

        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4); // version needed
        local.writeUInt16LE(0x0800, 6); // UTF-8 names
        local.writeUInt16LE(8, 8); // deflate
        local.writeUInt16LE(dosTime, 10);
        local.writeUInt16LE(dosDate, 12);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(compressed.length, 18);
        local.writeUInt32LE(data.length, 22);
        local.writeUInt16LE(nameBuf.length, 26);
        local.writeUInt16LE(0, 28);
        locals.push(local, nameBuf, compressed);

        const central = Buffer.alloc(46);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(20, 4);
        central.writeUInt16LE(20, 6);
        central.writeUInt16LE(0x0800, 8);
        central.writeUInt16LE(8, 10);
        central.writeUInt16LE(dosTime, 12);
        central.writeUInt16LE(dosDate, 14);
        central.writeUInt32LE(crc, 16);
        central.writeUInt32LE(compressed.length, 20);
        central.writeUInt32LE(data.length, 24);
        central.writeUInt16LE(nameBuf.length, 28);
        central.writeUInt32LE(offset, 42);
        centrals.push(central, nameBuf);

        offset += local.length + nameBuf.length + compressed.length;
    }

    const centralBuf = Buffer.concat(centrals);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(files.length, 8);
    end.writeUInt16LE(files.length, 10);
    end.writeUInt32LE(centralBuf.length, 12);
    end.writeUInt32LE(offset, 16);
    return Buffer.concat([...locals, centralBuf, end]);
};

// ─────────── Sheet helpers ───────────
const escapeXml = (value) =>
    String(value ?? '')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const columnLetter = (index) => {
    let n = index + 1;
    let letters = '';
    while (n > 0) {
        const rem = (n - 1) % 26;
        letters = String.fromCharCode(65 + rem) + letters;
        n = Math.floor((n - 1) / 26);
    }
    return letters;
};

const excelDate = (iso) => (Date.parse(iso) - Date.UTC(1899, 11, 30)) / 86400000;

// Style ids (see styles.xml below)
const S = { header: 1, amount: 2, datetime: 3, title: 4, bold: 5, muted: 6, integer: 7, label: 8, zebra: 9, zebraAmount: 10, zebraDate: 11, printed: 12, pending: 13, printedZebra: 14, pendingZebra: 15, headerRight: 16, section: 17 };

const cell = (ref, value, style = 0, type = 'auto') => {
    if (value === null || value === undefined || value === '') return `<c r="${ref}" s="${style}"/>`;
    if (type === 'number' || (type === 'auto' && typeof value === 'number')) {
        return `<c r="${ref}" s="${style}"><v>${Number.isFinite(value) ? value : 0}</v></c>`;
    }
    return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
};

const sheetXml = ({ rows, widths, freezeHeaderRow = false, autoFilter = null }) => {
    const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
    const views = freezeHeaderRow
        ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
        : '<sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>';
    const body = rows
        .map((cells, r) => {
            const rowHeight = (!Array.isArray(cells) && cells.height) || 22;
            const height = ` ht="${rowHeight}" customHeight="1"`;
            const content = (Array.isArray(cells) ? cells : cells.values || [])
                .map((c, i) => (c === undefined ? '' : cell(`${columnLetter(i)}${r + 1}`, c.v, c.s, c.t)))
                .join('');
            return `<row r="${r + 1}"${height}>${content}</row>`;
        })
        .join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${views}<sheetFormatPr defaultRowHeight="22" customHeight="1"/><cols>${cols}</cols><sheetData>${body}</sheetData>${autoFilter ? `<autoFilter ref="${autoFilter}"/>` : ''}</worksheet>`;
};

const V = '<alignment vertical="center" indent="1"/>';
const VR = '<alignment horizontal="right" vertical="center" indent="1"/>';
const VL = '<alignment horizontal="left" vertical="center" indent="1"/>';
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="yyyy-mm-dd hh:mm"/></numFmts>
<fonts count="8">
<font><sz val="11"/><color rgb="FF1E293B"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="18"/><color rgb="FF000083"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/><family val="2"/></font>
<font><sz val="10"/><color rgb="FF64748B"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FF047857"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FFB45309"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="12"/><color rgb="FF000083"/><name val="Calibri"/><family val="2"/></font>
</fonts>
<fills count="4">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF000083"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF5F7FC"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left/><right/><top/><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="18">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1">${V}</xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1">${VR}</xf>
<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1">${VL}</xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">${V}</xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="3" fontId="3" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1">${VR}</xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">${V}</xf>
<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1">${V}</xf>
<xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1">${VR}</xf>
<xf numFmtId="165" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1">${VL}</xf>
<xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">${V}</xf>
<xf numFmtId="0" fontId="6" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1">${V}</xf>
<xf numFmtId="0" fontId="5" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${V}</xf>
<xf numFmtId="0" fontId="6" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${V}</xf>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1">${VR}</xf>
<xf numFmtId="0" fontId="7" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const fmtDate = (iso) => new Date(iso).toISOString().replace('T', ' ').slice(0, 16);

export const buildReportXlsx = ({ meta, summary, rows }) => {
    // Summary sheet
    const summaryRows = [
        { height: 36, values: [{ v: 'Outgoing Payments Summary', s: S.title }] },
        [{ v: `SETTLEMENT REPORT · Grouped by currency · ${meta.systemLabel} · ${meta.statusLabel}`, s: S.muted }],
        [{ v: `Period: ${meta.from} to ${meta.to}`, s: S.muted }],
        [{ v: `Generated: ${fmtDate(meta.generatedAt)} UTC`, s: S.muted }],
        { height: 14, values: [] },
        { height: 26, values: [{ v: 'Overview', s: S.section }] },
        { height: 26, values: [{ v: 'Metric', s: S.header }, { v: 'Value', s: S.headerRight }] },
        [{ v: 'Total files', s: S.label }, { v: summary.totalFiles, s: S.integer }],
        [{ v: 'MX files', s: S.label }, { v: summary.mxFiles, s: S.integer }],
        [{ v: 'MT files', s: S.label }, { v: summary.mtFiles, s: S.integer }],
        [{ v: 'Printed', s: S.label }, { v: summary.printed, s: S.integer }],
        [{ v: 'Pending print', s: S.label }, { v: summary.pending, s: S.integer }],
        [{ v: 'Failed transfers', s: S.label }, { v: summary.failedTransfers, s: S.integer }],
        [{ v: 'Print rate (%)', s: S.label }, { v: summary.printRate, s: S.amount }],
        { height: 14, values: [] },
        { height: 26, values: [{ v: 'Summary grouped by currency', s: S.section }] },
        {
            height: 26,
            values: ['Currency', 'Files', 'MX', 'MT', 'Printed', 'Pending', 'Total amount'].map((h, i) => ({ v: h, s: i === 0 ? S.header : S.headerRight })),
        },
        ...summary.byCurrency.map((c) => [
            { v: c.currency === 'Not specified' ? 'No currency' : c.currency, s: S.bold },
            { v: c.count, s: S.integer },
            { v: c.mx, s: S.integer },
            { v: c.mt, s: S.integer },
            { v: c.printed, s: S.integer },
            { v: c.pending, s: S.integer },
            { v: c.total, s: S.amount },
        ]),
        [
            { v: 'TOTAL', s: S.bold },
            { v: summary.totalFiles, s: S.integer },
            { v: summary.mxFiles, s: S.integer },
            { v: summary.mtFiles, s: S.integer },
            { v: summary.printed, s: S.integer },
            { v: summary.pending, s: S.integer },
            { v: '', s: S.label },
        ],
    ];

    // Files sheet
    const header = ['Date / time', 'System', 'Message type', 'File name', 'Reference', 'Sender', 'Sender account', 'Receiver', 'Receiver account', 'Amount', 'Currency', 'Status', 'Printed at'];
    const fileRows = [
        { height: 28, values: header.map((h) => ({ v: h, s: h === 'Amount' ? S.headerRight : S.header })) },
        ...rows.map((row, i) => {
            const zebra = i % 2 === 1;
            const base = zebra ? S.zebra : S.label;
            return [
                { v: excelDate(row.createdAt), s: zebra ? S.zebraDate : S.datetime, t: 'number' },
                { v: row.system, s: base },
                { v: row.messageType, s: base },
                { v: row.fileName, s: base },
                { v: row.reference, s: base },
                { v: row.senderName, s: base },
                { v: row.senderAccount, s: base },
                { v: row.receiverName, s: base },
                { v: row.receiverAccount, s: base },
                { v: row.amount, s: zebra ? S.zebraAmount : S.amount, t: 'number' },
                { v: row.currency, s: base },
                { v: row.status, s: row.status === 'Printed' ? (zebra ? S.printedZebra : S.printed) : zebra ? S.pendingZebra : S.pending },
                row.printedAt ? { v: excelDate(row.printedAt), s: zebra ? S.zebraDate : S.datetime, t: 'number' } : { v: '', s: base },
            ];
        }),
    ];
    const lastCol = columnLetter(header.length - 1);

    const files = [
        {
            name: '[Content_Types].xml',
            content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
        },
        {
            name: '_rels/.rels',
            content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
        },
        {
            name: 'xl/workbook.xml',
            content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Summary" sheetId="1" r:id="rId1"/><sheet name="Files" sheetId="2" r:id="rId2"/></sheets>${rows.length ? `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="1" hidden="1">Files!$A$1:$${lastCol}$${rows.length + 1}</definedName></definedNames>` : ''}</workbook>`,
        },
        {
            name: 'xl/_rels/workbook.xml.rels',
            content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
        },
        { name: 'xl/styles.xml', content: STYLES },
        { name: 'xl/worksheets/sheet1.xml', content: sheetXml({ rows: summaryRows, widths: [30, 14, 12, 12, 14, 14, 22] }) },
        {
            name: 'xl/worksheets/sheet2.xml',
            content: sheetXml({
                rows: fileRows,
                widths: [20, 10, 15, 42, 26, 32, 22, 32, 22, 18, 11, 13, 20],
                freezeHeaderRow: true,
                autoFilter: rows.length ? `A1:${lastCol}${rows.length + 1}` : null,
            }),
        },
    ];
    return zip(files);
};
