import fs from 'fs/promises';
import path from 'path';
import ipp from 'ipp';
import mime from 'mime';
import PDFDocument from 'pdfkit';

const debugLog = (...args) => {
    if (process.env.PRINTER_DEBUG === '1') console.debug('[printerService]', ...args);
};

const MIME_TYPES_BY_EXTENSION = {
    '.pdf': 'application/pdf',
    '.txt': 'text/plain',
    '.xml': 'application/xml',
    '.json': 'application/json',
    '.csv': 'text/csv',
    '.html': 'text/html',
};

const FORMATS_REQUIRING_CONVERSION = ['.txt', '.xml', '.json', '.csv', '.html'];

const execute = (printer, operation, msg) =>
    new Promise((resolve, reject) => {
        printer.execute(operation, msg, (err, res) => {
            if (err) return reject(err);
            resolve(res);
        });
    });

// Convert text-based files to PDF
async function convertTextToPDF(textContent, originalFilePath) {
    return new Promise(async (resolve, reject) => {
        try {
            const chunks = [];
            const doc = new PDFDocument({
                size: 'A4',
                margins: { top: 50, bottom: 50, left: 50, right: 50 }
            });

            doc.on('data', chunk => chunks.push(chunk));
            doc.on('end', () => resolve(Buffer.concat(chunks)));
            doc.on('error', reject);

            // Add header with filename
            doc.fontSize(10)
               .fillColor('#666666')
               .text(path.basename(originalFilePath), { align: 'right' })
               .moveDown(0.5);

            // Add content
            doc.fontSize(10)
               .fillColor('#000000')
               .font('Courier')
               .text(textContent, {
                   width: 495,
                   align: 'left',
                   lineGap: 2
               });

            doc.end();
        } catch (error) {
            reject(error);
        }
    });
}

export const sendFileToPrinter = async ({ printerUrl, filePath, jobName, copies, autoConvert = true }) => {
    const fileExtension = path.extname(filePath).toLowerCase();
    let fileBuffer = await fs.readFile(filePath);
    let mimeType = mime.getType(filePath) || 
                   MIME_TYPES_BY_EXTENSION[fileExtension] || 
                   'application/octet-stream';

    // Auto-convert text-based files to PDF if printer doesn't support them
    if (autoConvert && FORMATS_REQUIRING_CONVERSION.includes(fileExtension)) {
        debugLog(`Converting ${fileExtension} file to PDF for better printer compatibility`);
        try {
            const textContent = fileBuffer.toString('utf8');
            fileBuffer = await convertTextToPDF(textContent, filePath);
            mimeType = 'application/pdf';
            debugLog('Conversion to PDF successful');
        } catch (convErr) {
            debugLog('PDF conversion failed, will attempt direct printing:', convErr.message);
            // Continue with original file if conversion fails
        }
    }

    const printer = ipp.Printer(printerUrl);
    const user = process.env.USERNAME || process.env.USER || 'node';

    const buildPrintJob = (includeDocFormat) => ({
        'operation-attributes-tag': {
            'requesting-user-name': user,
            'job-name': jobName || path.basename(filePath),
            ...(typeof copies !== 'undefined' ? { 'copies': copies } : {}),
            ...(includeDocFormat ? { 'document-format': mimeType } : {}),
        },
        data: fileBuffer,
    });

    try {
        // Preferred: attempt Print-Job with document-format
        debugLog('Attempting Print-Job with document-format:', mimeType);
        const res = await execute(printer, 'Print-Job', buildPrintJob(true));
        debugLog('Print-Job response:', res);
        return res;
    } catch (err) {
        debugLog('Print-Job error:', err?.message || err, err);
        const errMsg = (err && err.message) ? err.message.toLowerCase() : '';

        // If printer complains about document-format, retry without it
        if (errMsg.includes('document-format') || errMsg.includes('unknown attribute')) {
            try {
                debugLog('Retrying Print-Job without document-format');
                const res2 = await execute(printer, 'Print-Job', buildPrintJob(false));
                debugLog('Print-Job (no doc format) response:', res2);
                return res2;
            } catch (err2) {
                debugLog('Print-Job without document-format failed:', err2?.message || err2, err2);
                // fall through to Create-Job + Send-Document fallback
            }
        }

        // Fallback: Create-Job + Send-Document (some printers require this flow)
        try {
            debugLog('Falling back to Create-Job + Send-Document flow');
            const createJobMsg = {
                'operation-attributes-tag': {
                    'requesting-user-name': user,
                    'job-name': jobName || path.basename(filePath),
                    'attributes-charset': 'utf-8',
                    'attributes-natural-language': 'en',
                },
            };
            const createRes = await execute(printer, 'Create-Job', createJobMsg);
            debugLog('Create-Job response:', createRes);

            // extract job-uri or job-id
            const jobUri = createRes?.['job-attributes-tag']?.['job-uri'];
            const jobId = createRes?.['job-attributes-tag']?.['job-id'];

            // prepare send-document message
            const baseSendDocAttrs = {
                'requesting-user-name': user,
                'last-document': true,
                'document-name': jobName || path.basename(filePath),
                'attributes-charset': 'utf-8',
                'attributes-natural-language': 'en',
                ...(mimeType ? { 'document-format': mimeType } : {}),
            };

            let sendRes;
            let tried = [];

            // Strategy 1: if jobUri exists, post Send-Document to jobUri endpoint
            if (jobUri) {
                try {
                    debugLog('Sending document to job-uri endpoint:', jobUri);
                    const jobPrinter = ipp.Printer(jobUri);
                    const sendDocMsg = {
                        'operation-attributes-tag': baseSendDocAttrs,
                        data: fileBuffer,
                    };
                    sendRes = await execute(jobPrinter, 'Send-Document', sendDocMsg);
                    debugLog('Send-Document (job-uri) response:', sendRes);
                    return { createJob: createRes, sendDocument: sendRes };
                } catch (sdErr) {
                    debugLog('Send-Document to job-uri failed:', sdErr?.message || sdErr, sdErr);
                    tried.push('job-uri');
                }
            }

            // Strategy 2: post Send-Document to printer URI with job-id attribute
            if (typeof jobId !== 'undefined') {
                try {
                    debugLog('Sending document to printer with job-id:', jobId);
                    const sendDocMsg = {
                        'operation-attributes-tag': {
                            ...baseSendDocAttrs,
                            'job-id': jobId,
                        },
                        data: fileBuffer,
                    };
                    sendRes = await execute(printer, 'Send-Document', sendDocMsg);
                    debugLog('Send-Document (job-id) response:', sendRes);
                    return { createJob: createRes, sendDocument: sendRes };
                } catch (sdErr2) {
                    debugLog('Send-Document with job-id failed:', sdErr2?.message || sdErr2, sdErr2);
                    tried.push('job-id');
                }
            }

            // Strategy 3: last resort - try Print-Job again (without document-format)
            try {
                debugLog('As last resort, attempt Print-Job without document-format');
                const fallbackRes = await execute(printer, 'Print-Job', buildPrintJob(false));
                debugLog('Print-Job fallback response:', fallbackRes);
                return { createJob: createRes, sendDocument: fallbackRes };
            } catch (finalErr) {
                debugLog('Final Print-Job fallback failed:', finalErr?.message || finalErr, finalErr);
                throw finalErr;
            }
        } catch (fallbackErr) {
            debugLog('Create-Job/Send-Document fallback failed:', fallbackErr?.message || fallbackErr, fallbackErr);
            throw fallbackErr || err;
        }
    }
};

// Poll job until completed or failed
export async function waitForJobCompletion(printerUrl, jobId, { intervalMs = 2000, maxAttempts = 30 } = {}) {
    const printer = ipp.Printer(printerUrl);
    const user = process.env.USERNAME || process.env.USER || 'node';
    const jobStateNames = {
        3: 'pending',
        4: 'pending-held',
        5: 'processing',
        6: 'processing-stopped',
        7: 'canceled',
        8: 'aborted',
        9: 'completed'
    };

    for (let i = 0; i < maxAttempts; i++) {
        const res = await execute(printer, 'Get-Job-Attributes', {
            'operation-attributes-tag': {
                'requesting-user-name': user,
                'job-id': jobId
            }
        });
        
        const state = res?.['job-attributes-tag']?.['job-state'];
        debugLog(`Job ${jobId} state: ${jobStateNames[state] || state} (${state})`);
        
        if (state === 9) {
            debugLog(`Job ${jobId} completed successfully`);
            return true;
        }
        
        if ([7, 8].includes(state)) {
            const stateName = jobStateNames[state] || state;
            throw new Error(`Print job ${jobId} failed: ${stateName}`);
        }
        
        await new Promise(resolve => setTimeout(resolve, intervalMs));
    }
    
    throw new Error(`Timeout waiting for job ${jobId} to complete after ${maxAttempts} attempts`);
}

/**
 * Turn whatever is stored for a printer into a full IPP URL.
 * "192.168.1.22" -> "http://192.168.1.22:631/ipp/print"; full URLs are returned unchanged.
 */
export const normalizePrinterUrl = (value) => {
    const raw = String(value || '').trim();
    if (!raw) return null;
    if (/^(ipps?|https?):\/\//i.test(raw)) return raw;
    const hasPort = /:\d+$/.test(raw);
    return `http://${raw}${hasPort ? '' : ':631'}/ipp/print`;
};
