// Manual (on-demand) printing of a single MX or MT file — the fallback when auto-print fails.
// Uses the same steps as auto-print: build the printable advice, send it over IPP, mark the record printed.
import fs from 'fs/promises';
import path from 'path';
import { pgConnectionConfig } from '../../utilities/pgConnectionConfig.js';
import { initiatePrintJob } from '../../utilities/printJobInitiator.js';
import { generateMxPrintFile } from '../conversions/mt103ToMxConverter.js';
import { generateMtPrintFile } from '../conversions/mtPrintTemplateGenerator.js';
import { getPrintPathForInternalUse } from '../../controllers/tbPrintPathsController.js';
import { normalizePrinterUrl } from './printerService.js';

const httpError = (status, message) => Object.assign(new Error(message), { status });
const PRINT_OUTPUT_DIR = path.join(process.cwd(), 'tmp_printouts');

/** The printer marked "In use" in Setup (most recently added), else PRINTER_URL from .env. */
const resolvePrinter = async () => {
    try {
        const result = await pgConnectionConfig.query(
            'SELECT printer_name, printer_ip FROM tb_printers ORDER BY printer_id DESC LIMIT 1',
        );
        const row = result.rows[0];
        const url = normalizePrinterUrl(row?.printer_ip);
        if (url) return { url, name: row.printer_name };
    } catch (error) {
        console.warn('[MANUAL-PRINT] Could not load printers:', error.message);
    }
    const fallback = normalizePrinterUrl(process.env.PRINTER_URL);
    if (fallback) return { url: fallback, name: 'PRINTER_URL (.env)' };
    throw httpError(400, 'No printer is configured. Add one in Setup > Printers.');
};

/** First existing path among the candidates. */
const findFile = async (fileName, candidates) => {
    const tried = [];
    for (const candidate of candidates) {
        if (!candidate) continue;
        const full = path.extname(candidate) ? candidate : path.join(candidate, fileName);
        if (tried.includes(full)) continue;
        tried.push(full);
        try {
            await fs.access(full);
            return full;
        } catch (_) {
            // try the next location
        }
    }
    throw httpError(404, `Couldn't find ${fileName} on the server. Looked in: ${tried.join(' | ') || 'no known folders'}`);
};

const sendToPrinter = async (printablePath, jobName) => {
    const printer = await resolvePrinter();
    try {
        const job = await initiatePrintJob({ printerUrl: printer.url, filePath: printablePath, jobName, copies: 1, waitForCompletion: false });
        return { printer, job };
    } catch (error) {
        throw httpError(502, `${error.message} — use Setup > Printers > Test to check the connection.`);
    }
};

export const printMxFileById = async (mxId) => {
    const found = await pgConnectionConfig.query('SELECT mx_id, file_name, file_path FROM TB_MX_DETAILS WHERE mx_id = $1', [mxId]);
    const record = found.rows[0];
    if (!record) throw httpError(404, 'MX file not found.');

    let config = null;
    try {
        config = await getPrintPathForInternalUse(pgConnectionConfig);
    } catch (_) {
        // folders unknown — rely on the stored file path
    }
    const filePath = await findFile(record.file_name, [
        record.file_path,
        config?.destinationPath,
        config?.backupPath,
        path.join(process.cwd(), 'printed_backups'),
    ]);

    const xml = await fs.readFile(filePath, 'utf8');
    let printablePath;
    try {
        ({ filePath: printablePath } = await generateMxPrintFile(xml, { outputDir: PRINT_OUTPUT_DIR }));
    } catch (error) {
        throw httpError(422, `Couldn't build the printable advice for ${record.file_name}: ${error.message}`);
    }

    const { printer, job } = await sendToPrinter(printablePath, `MX Advice ${record.file_name} (manual)`);
    await pgConnectionConfig.query(
        `UPDATE TB_MX_DETAILS
         SET is_printed = 'F', printed_at = CURRENT_TIMESTAMP, print_job_id = $1,
             print_attempt_count = COALESCE(print_attempt_count, 0) + 1
         WHERE mx_id = $2`,
        [job.jobId ?? null, record.mx_id],
    );
    console.log(`[MANUAL-PRINT] MX ${record.file_name} sent to ${printer.url} (job ${job.jobId ?? 'n/a'})`);
    return { fileName: record.file_name, printer: printer.name, printerUrl: printer.url, jobId: job.jobId ?? null, status: job.status };
};

export const printMtFileById = async (mtId) => {
    const found = await pgConnectionConfig.query('SELECT mt_id, file_name, file_path FROM TB_MT_DETAILS WHERE mt_id = $1', [mtId]);
    const record = found.rows[0];
    if (!record) throw httpError(404, 'MT file not found.');

    let folders = [];
    try {
        const configs = await pgConnectionConfig.query(
            'SELECT destination_path, backup_path FROM TB_MT_PRINTPATHS WHERE is_active = true',
        );
        folders = configs.rows.flatMap((row) => [row.destination_path, row.backup_path]);
    } catch (_) {
        // folders unknown — rely on the stored file path
    }
    const filePath = await findFile(record.file_name, [record.file_path, ...folders, path.join(process.cwd(), 'printed_backups')]);

    const content = await fs.readFile(filePath, 'utf8');
    let printablePath = filePath;
    try {
        ({ filePath: printablePath } = await generateMtPrintFile(content, { outputDir: PRINT_OUTPUT_DIR }));
    } catch (error) {
        console.warn(`[MANUAL-PRINT] Printable template failed for ${record.file_name}, printing the raw file:`, error.message);
    }

    const { printer, job } = await sendToPrinter(printablePath, `MT Print ${record.file_name} (manual)`);
    await pgConnectionConfig.query(
        `UPDATE TB_MT_DETAILS
         SET is_printed = 'F', printed_at = CURRENT_TIMESTAMP, print_job_id = $1,
             print_attempt_count = COALESCE(print_attempt_count, 0) + 1
         WHERE mt_id = $2`,
        [job.jobId ?? null, record.mt_id],
    );
    console.log(`[MANUAL-PRINT] MT ${record.file_name} sent to ${printer.url} (job ${job.jobId ?? 'n/a'})`);
    return { fileName: record.file_name, printer: printer.name, printerUrl: printer.url, jobId: job.jobId ?? null, status: job.status };
};

/** Express handler factory: (req, res) for a given print function. */
export const manualPrintHandler = (printFn) => async (req, res) => {
    try {
        const result = await printFn(req.params.id);
        return res.status(200).json({ message: `Sent ${result.fileName} to ${result.printer}`, ...result });
    } catch (error) {
        console.error('[MANUAL-PRINT] Failed:', error.message);
        return res.status(error.status || 500).json({ errorMessage: error.message });
    }
};
