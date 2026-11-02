import 'dotenv/config';
import path from 'path';
import fs from 'fs/promises';
import { generateMxPrintFile } from '../services/conversions/mt103ToMxConverter.js';
import { sendFileToPrinter, waitForJobCompletion } from '../services/printer/printerService.js';
import { getPrintersForInternalUse } from './tbPrinterController.js';

async function processFile(mxPath, printerUrl) {
  console.log('\n=== Processing:', mxPath, '===');
  const xml = await fs.readFile(mxPath, 'utf8');

  // Generate printable text file
  const outDir = path.join(process.cwd(), 'tmp_printouts');
  const { filePath, textContent, details } = await generateMxPrintFile(xml, { outputDir: outDir });
  console.log('Generated printable file:', filePath);
  console.log('\nPreview:\n', textContent.slice(0, 800));

  // Print if PRINTER_URL configured
  if (!printerUrl) {
    console.log('PRINTER_URL not set. Generated file saved but not printed.');
    return;
  }

  console.log('Sending to printer:', printerUrl);
  try {
    const res = await sendFileToPrinter({ printerUrl, filePath, jobName: `MX Print ${path.basename(filePath)}` });
    console.log('Printer response:', res);

    // Try to extract job id and wait
    const jobId = res?.['job-attributes-tag']?.['job-id'] || res?.createJob?.['job-attributes-tag']?.['job-id'] || res?.sendDocument?.['job-attributes-tag']?.['job-id'];
    if (jobId) {
      console.log('Detected job-id:', jobId, ' — waiting for completion...');
      await waitForJobCompletion(printerUrl, jobId, { intervalMs: 2000, maxAttempts: 30 });
      console.log('Job completed.');
    } else {
      console.log('No job-id returned. Check printer spooler for the job.');
    }
  } catch (err) {
    console.error('Printing failed:', err?.message || err);
    throw err;
  }
}

async function main() {
  const mxArg = process.argv[2];
  const printerUrl = process.env.PRINTER_URL;

  // If specific file provided via command line, process only that file
  if (mxArg) {
    const mxPath = path.resolve(mxArg);
    await processFile(mxPath, printerUrl);
    return;
  }

  // Otherwise, process all XML files in the source folder
  const getPathConfig = await getPrintersForInternalUse(pg)
  const sourceFolder = process.env.AUTO_START_SOURCE_PATH || process.cwd();
  console.log('Scanning source folder for XML files:', sourceFolder);

  const files = await fs.readdir(sourceFolder);
  const xmlFiles = files.filter(file => file.toLowerCase().endsWith('.xml'));

  if (xmlFiles.length === 0) {
    console.log('No XML files found in source folder.');
    return;
  }

  console.log(`Found ${xmlFiles.length} XML file(s):`, xmlFiles);

  // Process each XML file
  for (const xmlFile of xmlFiles) {
    const mxPath = path.join(sourceFolder, xmlFile);
    try {
      await processFile(mxPath, printerUrl);
    } catch (err) {
      console.error(`Failed to process ${xmlFile}:`, err?.message || err);
      // Continue with next file instead of stopping
    }
  }

  console.log('\n=== All files processed ===');
}

main().catch(err => {
  console.error('generate-and-print error:', err?.message || err);
  process.exit(1);
});
