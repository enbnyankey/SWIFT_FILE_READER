import express from 'express';
import { buildReport } from '../services/reports/reportData.js';
import { buildReportPdf } from '../services/reports/pdfReport.js';
import { buildReportXlsx } from '../services/reports/xlsxReport.js';
import { buildTablePdf, parseTablePayload } from '../services/reports/tablePdf.js';

const reportsRoute = express.Router();

const sendError = (res, error) => {
    console.error('[REPORTS]', error.message);
    res.status(error.status || 500).json({ errorMessage: error.message });
};

// GET /reports/data?system=all|mx|mt&from=YYYY-MM-DD&to=YYYY-MM-DD&status=all|printed|pending
reportsRoute.get('/data', async (req, res) => {
    try {
        res.json({ data: await buildReport(req.query) });
    } catch (error) {
        sendError(res, error);
    }
});

// GET /reports/export?format=pdf|xlsx&... (same filters as /data)
reportsRoute.get('/export', async (req, res) => {
    try {
        const format = String(req.query.format || 'pdf').toLowerCase();
        if (!['pdf', 'xlsx'].includes(format)) {
            return res.status(400).json({ errorMessage: 'format must be pdf or xlsx' });
        }
        const report = await buildReport(req.query);
        const { from, to, system } = report.meta;
        const fileName = `outgoing-payments-${system}-${from}${from === to ? '' : `_to_${to}`}.${format}`;
        const body = format === 'pdf' ? await buildReportPdf(report) : buildReportXlsx(report);
        res.setHeader('Content-Type', format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        res.setHeader('Content-Length', body.length);
        return res.end(body);
    } catch (error) {
        return sendError(res, error);
    }
});

// POST /reports/table-pdf  { title, subtitle, columns: [{ label, align, weight, status }], rows: [[...]], totals: [...] }
// PDF of the table currently shown on a page (MX files, MT files), with the page's own filters applied.
reportsRoute.post('/table-pdf', express.json({ limit: '15mb' }), async (req, res) => {
    try {
        const payload = parseTablePayload(req.body);
        const body = await buildTablePdf(payload);
        const safe = payload.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'export';
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${safe}-${new Date().toISOString().slice(0, 10)}.pdf"`);
        res.setHeader('Content-Length', body.length);
        return res.end(body);
    } catch (error) {
        return sendError(res, error);
    }
});

export default reportsRoute;
