import 'dotenv/config';
import fs from 'fs/promises';
import path from 'path';
import { sendFileToPrinter, waitForJobCompletion } from '../services/printer/printerService.js';
import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';

async function findFirstDetailsFile() {
  try {
    // Get the latest destination path from TB_MT_PRINTPATHS
    const configQuery = `
      SELECT destination_path
      FROM TB_MT_PRINTPATHS
      WHERE is_active = true
      ORDER BY created_at DESC
      LIMIT 1
    `;
    const configResult = await pgConnectionConfig.query(configQuery);
    
    if (configResult.rows.length === 0) {
      console.log('No active MT print path configuration found');
      return null;
    }
    
    const destinationPath = configResult.rows[0].destination_path;
    console.log('Using destination path from TB_MT_PRINTPATHS:', destinationPath);
    
    try {
      const files = await fs.readdir(destinationPath);
      const mtFiles = files.filter(f => {
        const lower = f.toLowerCase();
        return (lower.startsWith('mt') || lower.startsWith('mx')) && 
               (lower.endsWith('.txt') || lower.endsWith('.xml'));
      });
      
      if (mtFiles.length > 0) {
        const filePath = path.join(destinationPath, mtFiles[0]);
        console.log('Found file in destination folder:', filePath);
        
        // Try to find matching record in DB
        const query = `
          SELECT mt_id, file_name 
          FROM TB_MT_DETAILS 
          WHERE file_path = $1 AND is_printed = 'T'
          LIMIT 1
        `;
        const result = await pgConnectionConfig.query(query, [filePath]);
        const mtId = result.rows.length > 0 ? result.rows[0].mt_id : null;
        
        return {
          filePath: filePath,
          mtId: mtId,
          fileName: mtFiles[0]
        };
      }
    } catch (folderError) {
      console.log('Destination folder read error, falling back to DB query:', folderError.message);
    }
    
    // Fallback: Query database for first unprinted MT file
    const query = `
      SELECT mt_id, file_path, file_name 
      FROM TB_MT_DETAILS 
      WHERE is_printed = 'T'
      ORDER BY created_at ASC
      LIMIT 1
    `;
    const result = await pgConnectionConfig.query(query);
    
    if (result.rows.length === 0) return null;
    
    const mtDetail = result.rows[0];
    return {
      filePath: mtDetail.file_path,
      mtId: mtDetail.mt_id,
      fileName: mtDetail.file_name
    };
  } catch (e) {
    console.error('Error finding files:', e);
    return null;
  }
}

function extractJobIdFromResponse(res) {
  if (!res) return null;
  try {
    if (res['job-attributes-tag'] && res['job-attributes-tag']['job-id']) return res['job-attributes-tag']['job-id'];
    if (res.createJob && res.createJob['job-attributes-tag'] && res.createJob['job-attributes-tag']['job-id']) return res.createJob['job-attributes-tag']['job-id'];
    if (res.sendDocument && res.sendDocument['job-attributes-tag'] && res.sendDocument['job-attributes-tag']['job-id']) return res.sendDocument['job-attributes-tag']['job-id'];
    return null;
  } catch (e) { return null; }
}

async function updatePrintStatusInDb(mtId, isPrinted) {
  try {
    const query = `
      UPDATE TB_MT_DETAILS
      SET is_printed = $1, printed_at = CURRENT_TIMESTAMP
      WHERE mt_id = $2
    `;
    await pgConnectionConfig.query(query, [isPrinted ? 'F' : 'T', mtId]);
  } catch (error) {
    console.error('Error updating print status in DB:', error);
    throw error;
  }
}

async function main() {
  const printerUrl = process.env.PRINTER_URL;
  if (!printerUrl) {
    console.error('PRINTER_URL not set in environment. Add PRINTER_URL to .env or set the env var.');
    process.exitCode = 2;
    return;
  }

  let fileDetails = process.argv[2] 
    ? { filePath: path.resolve(process.argv[2]), mtId: null, fileName: path.basename(process.argv[2]) }
    : await findFirstDetailsFile();
    
  if (!fileDetails) {
    console.error('No pending print jobs found in TB_MT_DETAILS and no path supplied.');
    process.exitCode = 2;
    return;
  }

  console.log('Printing file:', fileDetails.filePath);
  try {
    // Note: some printers reject the 'copies' attribute. Omit it to improve compatibility.
    const res = await sendFileToPrinter({ 
      printerUrl, 
      filePath: fileDetails.filePath, 
      jobName: `Details Print ${fileDetails.fileName}`, 
      autoConvert: true 
    });
    console.log('sendFileToPrinter response:', res);

    const jobId = extractJobIdFromResponse(res);
    if (jobId) {
      console.log('Detected job-id:', jobId, ' — waiting for completion...');
      await waitForJobCompletion(printerUrl, jobId, { intervalMs: 2000, maxAttempts: 30 });
      console.log('Print job completed.');
      
      // Update database if we have an mtId from the database query
      if (fileDetails.mtId) {
        await updatePrintStatusInDb(fileDetails.mtId, true);
        console.log('Updated print status in TB_MT_DETAILS for mt_id:', fileDetails.mtId);
      }
    } else {
      console.log('No job-id found in response; the printer may have accepted a direct Print-Job. Check printer spooler if needed.');
    }
  } catch (err) {
    console.error('Printing failed:', err?.message || err);
    process.exitCode = 3;
  }
}

main();
