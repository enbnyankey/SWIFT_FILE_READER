import express from 'express';
import { buildReport } from '../services/reports/reportData.js';
import { buildReportPdf } from '../services/reports/pdfReport.js';
import { buildReportXlsx } from '../services/reports/xlsxReport.js';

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

export default reportsRoute;
