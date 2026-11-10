import ipp from 'ipp';
import { normalizePrinterUrl } from '../services/printer/printerService.js';
import { pgConnectionConfig } from "../utilities/pgConnectionConfig.js";
import { encrypt, decrypt } from "../utilities/encryptionService.js";
import fs from "fs/promises";
import dotenv from "dotenv";
import path from "path";

export const getLatestPrinterId = async (req, res, pgConnection) => {
  try {
    const result = await pgConnection.query(`
      SELECT printer_id, printer_name, printer_ip, printer_model, is_default, created_at
      FROM tb_printers
      ORDER BY printer_id DESC
      LIMIT 1
    `);

    if (!result.rows.length) {
      return res
        .status(404)
        .json({ errorMessage: "No printers found in tb_printers." });
    }

    return res.status(200).json({
      printer: result.rows[0],
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ errorMessage: error.message });
  }
};

export const getAllPrinters = async (req, res, pgConnection) => {
  try {
    const result = await pgConnection.query(`   
            SELECT
                printer_id,
                printer_name, printer_ip,
                is_default, created_at  
            FROM tb_printers
            ORDER BY printer_id DESC
        `);
    return res.status(200).json({ printers: result.rows });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ errorMessage: error.message });
  }
};

export const getPrinterById = async (req, res, pgConnection) => {
  const { printerId } = req.params;
  try {
    const result = await pgConnection.query(
      `
            SELECT
                printer_id,
                printer_name, printer_ip,                              
                is_default, created_at  
            FROM tb_printers
            WHERE printer_id = $1
        `,
      [printerId],
    );
    if (!result.rows.length) {
      return res.status(404).json({ errorMessage: "Printer not found." });
    }
    return res.status(200).json({ printer: result.rows[0] });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ errorMessage: error.message });
  }
};

export const addNewPrinter = async (req, res, pgConnection) => {
  try {
    const { printerName, printerUrl, printer_model, isDefault } = req.body;
    if (!printerName) {
      return res.status(400).json({ errorMessage: "printerName is required." });
    }
    const query = ` 
            INSERT INTO tb_printers (
                printer_name, printer_ip, printer_model, is_default, created_at
            )
            VALUES ($1, $2, $3, $4, NOW())
            RETURNING printer_id, printer_name, printer_ip, printer_model, is_default, created_at
        `;
    const values = [
      printerName,
      printerUrl || "",
      printer_model || "",
      isDefault || false,
    ];
    const result = await pgConnection.query(query, values);
    return res.status(201).json({
      message: "Printer added successfully",
      printer: result.rows[0],
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ errorMessage: error.message });
  }
};

export const deletePrinterById = async (req, res, pgConnection) => {
  const { printerId } = req.params;
  try {
    const deleteQuery = `
          DELETE FROM tb_printers
          WHERE printer_id = $1
          RETURNING *;
        `;
    const result = await pgConnection.query(deleteQuery, [printerId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Printer not found" });
    }
    return res.status(200).json({ message: "Printer deleted successfully" });
  } catch (error) {
    console.error("Error deleting printer:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getLastTwoPrinters = async (req, res, pgConnection) => {
  try {
    // SELECT * so the query works whether or not tb_printers has a `status` column
    // (naming a missing column made this fail, and the Setup page showed no printers).
    const result = await pgConnection.query(`
      SELECT *
      FROM tb_printers
      ORDER BY printer_id DESC
      LIMIT 2
    `);

    // An empty list is a normal state, not an error.

    return res.status(200).json({
      printers: result.rows,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ errorMessage: error.message });
  }
};

export const getPrintersForInternalUse = async (pgConnection) => {
  try {
    const result = await pgConnection.query(`
            SELECT
                printer_id,
                printer_name,
                printer_ip,
                printer_model,
                is_default,
                created_at
            FROM tb_printers
            ORDER BY printer_id DESC
        `);
    return result.rows;
  } catch (error) {
    console.error("Error fetching printers for internal use:", error);
    throw error;
  }
};

export const updatePrinter = async (req, res, pgConnection) => {
  const { printerId } = req.params;
  try {
    const { printerName, printerUrl, printer_model, isDefault } = req.body;
    if (!printerName || !String(printerName).trim()) {
      return res.status(400).json({ errorMessage: "printerName is required." });
    }
    const result = await pgConnection.query(
      `
        UPDATE tb_printers
        SET printer_name = $1, printer_ip = $2, printer_model = $3, is_default = $4
        WHERE printer_id = $5
        RETURNING printer_id, printer_name, printer_ip, printer_model, is_default, created_at
      `,
      [String(printerName).trim(), printerUrl || "", printer_model || "", Boolean(isDefault), printerId],
    );
    if (!result.rows.length) {
      return res.status(404).json({ errorMessage: "Printer not found." });
    }
    return res.status(200).json({ message: "Printer updated successfully", printer: result.rows[0] });
  } catch (error) {
    console.error("Error updating printer:", error);
    return res.status(500).json({ errorMessage: error.message });
  }
};


/**
 * Check that the SERVER can reach a printer over IPP (the same way print jobs are sent).
 * Body: { printerUrl } — a full IPP URL or just an IP/host.
 */
export const testPrinterConnection = async (req, res) => {
  const printerUrl = normalizePrinterUrl(req.body?.printerUrl);
  if (!printerUrl) {
    return res.status(400).json({ errorMessage: 'Enter a printer address to test.' });
  }

  const timeoutMs = 8000;
  try {
    const response = await Promise.race([
      new Promise((resolve, reject) => {
        ipp.Printer(printerUrl).execute(
          'Get-Printer-Attributes',
          {
            'operation-attributes-tag': {
              'requested-attributes': ['printer-name', 'printer-make-and-model', 'printer-state', 'printer-state-message'],
            },
          },
          (error, result) => (error ? reject(error) : resolve(result)),
        );
      }),
      new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error('No response from the printer'), { code: 'ETIMEDOUT' })), timeoutMs)),
    ]);

    const attrs = response?.['printer-attributes-tag'] || {};
    return res.status(200).json({
      reachable: true,
      printerUrl,
      printerName: attrs['printer-name'] || null,
      model: attrs['printer-make-and-model'] || null,
      state: attrs['printer-state'] || null,
      stateMessage: attrs['printer-state-message'] || null,
      ippStatus: response?.statusCode || null,
    });
  } catch (error) {
    const code = error?.code || '';
    const hints = {
      ETIMEDOUT: 'The printer did not answer in time. Check the IP address, that the printer is on, and that a firewall is not blocking port 631.',
      ECONNREFUSED: 'The printer refused the connection on this port. IPP may be disabled on the printer, or it uses a different port or path.',
      EHOSTUNREACH: 'The server cannot reach this address. It is probably on a different network than the server.',
      ENETUNREACH: 'The server has no route to this network.',
      ENOTFOUND: 'The printer name could not be resolved. Try the IP address instead.',
    };
    return res.status(502).json({
      reachable: false,
      printerUrl,
      errorMessage: `Couldn't reach the printer at ${printerUrl}${code ? ` (${code})` : ''}. ${hints[code] || error?.message || ''}`.trim(),
    });
  }
};

// ─────────── Print a real test page (Setup > Automation > Print test page) ───────────
export const printTestPage = async (req, res) => {
  const printerUrl = normalizePrinterUrl(req.body?.printerUrl);
  if (!printerUrl) return res.status(400).json({ errorMessage: 'Enter a printer address first.' });
  const { default: PDFDocument } = await import('pdfkit');
  const { sendFileToPrinter } = await import('../services/printer/printerService.js');
  const os = await import('os');
  const file = path.join(os.tmpdir(), `mxfm-test-page-${Date.now()}.pdf`);
  try {
    const printedAt = new Date();
    const by = req.auth?.username || 'admin';
    // One A4 page: big title, details, and a box to check the print quality.
    const buffer = await new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 56, info: { Title: 'MX File Monitor - printer test page' } });
      const chunks = [];
      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      doc.rect(56, 56, doc.page.width - 112, 6).fill('#000083');
      doc.fillColor('#111827').font('Helvetica-Bold').fontSize(26).text('Printer test page', 56, 86);
      doc.font('Helvetica').fontSize(12).fillColor('#4b5563').text('MX File Monitor', 56, 122);
      doc.moveDown(2).fillColor('#111827').fontSize(12);
      const rows = [
        ['Printer address', printerUrl],
        ['Printed at', printedAt.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'medium' })],
        ['Requested by', by],
        ['Server', os.hostname()],
      ];
      let y = 170;
      rows.forEach(([k, v]) => {
        doc.font('Helvetica-Bold').text(k, 56, y, { width: 150 });
        doc.font('Helvetica').text(String(v), 210, y, { width: doc.page.width - 266 });
        y += 24;
      });
      doc.font('Helvetica').fontSize(11).fillColor('#374151').text(
        'If you can read this page clearly, the printer is set up correctly and MX File Monitor can print payment advices to it.',
        56, y + 16, { width: doc.page.width - 112 },
      );
      doc.rect(56, y + 70, doc.page.width - 112, 1).fill('#d1d5db');
      doc.end();
    });
    await fs.writeFile(file, buffer);
    const result = await sendFileToPrinter({ printerUrl, filePath: file, jobName: 'MX File Monitor test page', autoConvert: false });
    const jobId = result?.['job-attributes-tag']?.['job-id'] ?? null;
    console.log(`[PRINTER] Test page sent to ${printerUrl} by ${by}${jobId ? ` (job #${jobId})` : ''}`);
    return res.status(200).json({ printed: true, printerUrl, jobId, status: result?.statusCode || null });
  } catch (error) {
    console.error(`[PRINTER] Test page to ${printerUrl} failed:`, error?.message || error);
    return res.status(502).json({ printed: false, printerUrl, errorMessage: `The test page could not be printed on ${printerUrl}: ${error?.message || error}` });
  } finally {
    fs.unlink(file).catch(() => {});
  }
};
