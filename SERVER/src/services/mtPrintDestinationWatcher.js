import fs from 'fs';
import path from 'path';
import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';
import { normalizePrinterUrl } from './printer/printerService.js';
import { publishEvent } from '../utilities/liveEvents.js';

/**
 * MT Print Destination Watcher
 * Monitors destination folders for MT files and automatically prints them
 */
class MTPrintDestinationWatcher {
  constructor() {
    this.watchers = new Map();
    this.isInitialized = false;
    this.processedFiles = new Set(); // Track processed files to avoid duplicates
  }

  /**
   * Initialize and start watching MT destination folders
   */
  async initialize() {
    if (this.isInitialized) {
      console.log('[MT-PRINT-WATCHER] Destination watcher already initialized');
      return;
    }

    // Check if auto-print is enabled via environment variable
    const autoPrintEnabled = process.env.ENABLE_MT_AUTO_PRINT === 'true';
    
    if (!autoPrintEnabled) {
      console.log('[MT-PRINT-WATCHER] ℹ️  MT auto-print is disabled (set ENABLE_MT_AUTO_PRINT=true in .env to enable)');
      return;
    }

    try {
      console.log('[MT-PRINT-WATCHER] Starting MT Print Destination Watcher initialization...');
      
      // Get all active MT path configurations
      const query = `
        SELECT 
          print_path_id,
          configuration_name,
          destination_path
        FROM TB_MT_PRINTPATHS
        WHERE is_active = true
      `;

      const result = await pgConnectionConfig.query(query);
      
      console.log(`[MT-PRINT-WATCHER] Database query returned ${result.rows.length} active configurations`);

      if (result.rows.length === 0) {
        console.log('[MT-PRINT-WATCHER] ℹ️  No active MT path configurations found in database');
        console.log('[MT-PRINT-WATCHER] Please create a configuration in TB_MT_PRINTPATHS with is_active = true');
        return;
      }

      console.log('[MT-PRINT-WATCHER] Found active configurations:');
      result.rows.forEach(config => {
        console.log(`  - ${config.configuration_name}: ${config.destination_path}`);
      });

      // Start watching each destination folder
      for (const config of result.rows) {
        this.watchDestinationFolder(config);
      }

      this.isInitialized = true;
      console.log(`\n✓ [MT-PRINT-WATCHER] MT Print Destination Watcher initialized successfully, watching ${result.rows.length} destination folder(s)\n`);
    } catch (error) {
      console.error('[MT-PRINT-WATCHER] ✗ Error initializing MT Print Destination Watcher:', error);
    }
  }

  /**
   * Watch a destination folder for new MT files
   */
  watchDestinationFolder(config) {
    const { print_path_id, configuration_name, destination_path } = config;

    console.log(`[MT-PRINT-WATCHER] Setting up auto-print watcher for: ${configuration_name}`);
    console.log(`[MT-PRINT-WATCHER]   Destination Path: ${destination_path}`);
    if (!fs.existsSync(destination_path)) {
      console.error(`[MT-PRINT-WATCHER] ✗ Destination folder does NOT exist: ${destination_path}`);
      console.error(`[MT-PRINT-WATCHER]   Please create this folder and try again`);
      return;
    }

    console.log(`[MT-PRINT-WATCHER] ✓ Destination folder exists`);

    try {
      const watcher = fs.watch(destination_path, async (eventType, filename) => {
        console.log(`[MT-PRINT-WATCHER] [${configuration_name}] Event: ${eventType} - ${filename}`);
        
        if (eventType === 'change' || eventType === 'rename') {
          // Small delay to ensure file is fully written
          setTimeout(async () => {
            await this.processMTFileForPrinting(config, filename);
          }, 500);
        }
      });

      // A disconnected share or deleted folder emits 'error'; unhandled, it crashed the server.
      watcher.on('error', (error) => {
        console.error(`[MT-PRINT-WATCHER] Watcher error on ${destination_path} (${configuration_name}): ${error.message}`);
        try {
          watcher.close();
        } catch (_) {
          // already closed
        }
        this.watchers.delete(print_path_id);
      });

      this.watchers.set(print_path_id, watcher);
      console.log(`[MT-PRINT-WATCHER] ✓ Watching destination folder for auto-print: ${configuration_name}\n`);
    } catch (error) {
      console.error(`[MT-PRINT-WATCHER] ✗ Error watching folder ${destination_path}:`, error);
    }
  }

  /**
   * Check if file is MT file and trigger printing
   */
  async processMTFileForPrinting(config, filename) {
    if (!filename) return;

    const { destination_path, configuration_name } = config;
    const filePath = path.join(destination_path, filename);
    const fileKey = `${configuration_name}:${filename}`;

    try {
      // Avoid processing the same file multiple times
      if (this.processedFiles.has(fileKey)) {
        console.log(`[MT-PRINT-WATCHER] File already processed in this session, skipping: ${filename}`);
        return;
      }

      console.log(`\n[MT-PRINT-WATCHER] File event detected: ${filename}`);

      // Check if file still exists
      if (!fs.existsSync(filePath)) {
        console.log(`[MT-PRINT-WATCHER] File no longer exists: ${filePath}`);
        return;
      }

      // Check file extension - only process MT files
      const ext = path.extname(filename).toLowerCase();
      if (!['.txt', '.mt'].includes(ext)) {
        console.log(`[MT-PRINT-WATCHER] Not an MT file (${ext}), skipping`);
        return;
      }

      // Check if it's a file (not directory)
      const stats = fs.statSync(filePath);
      if (!stats.isFile()) {
        console.log(`[MT-PRINT-WATCHER] Not a file, skipping`);
        return;
      }

      console.log(`[MT-PRINT-WATCHER] MT file detected: ${filename}`);

      // Mark file as being processed
      this.processedFiles.add(fileKey);
      // Keep the duplicate-guard from growing forever on a long-running server.
      if (this.processedFiles.size > 5000) {
        this.processedFiles.delete(this.processedFiles.values().next().value);
      }

      // Wait for file to be fully written
      const isReady = await this.waitForFileReady(filePath);
      
      if (!isReady) {
        console.log(`[MT-PRINT-WATCHER] File did not stabilize, skipping: ${filename}`);
        return;
      }

      console.log(`[MT-PRINT-WATCHER] File ready. Triggering auto-print for: ${filename}`);

      // Trigger printing via internal logic
      await this.printMTFileInternal(config, filePath, filename);

    } catch (error) {
      console.error(`[MT-PRINT-WATCHER] Error processing file ${filename}:`, error);
    }
  }

  /**
   * Wait for file size to stabilize (file fully written)
   */
  async waitForFileReady(filePath, maxAttempts = 10, delay = 1000) {
    let lastSize = 0;
    let sameCount = 0;

    console.log(`[MT-PRINT-WATCHER] Checking file size stability...`);

    for (let i = 0; i < maxAttempts; i++) {
      try {
        const stats = fs.statSync(filePath);
        const currentSize = stats.size;
        console.log(`[MT-PRINT-WATCHER] Check ${i + 1}/${maxAttempts}: ${currentSize} bytes`);

        if (currentSize === lastSize && currentSize > 0) {
          sameCount++;
          if (sameCount >= 2) {
            console.log(`[MT-PRINT-WATCHER] File size stable. Ready to print.`);
            return true;
          }
        } else {
          sameCount = 0;
          lastSize = currentSize;
        }

        await new Promise(resolve => setTimeout(resolve, delay));
      } catch (error) {
        if (i === maxAttempts - 1) throw error;
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    console.log(`[MT-PRINT-WATCHER] File ready (timeout)`);
    return true;
  }

  /**
   * Print MT file internally (without HTTP request)
   */
  async printMTFileInternal(config, filePath, fileName) {
    try {
      const fs = await import('fs/promises');
      const { initiatePrintJob } = await import('../utilities/printJobInitiator.js');
      const { generateMtPrintFile } = await import('../services/conversions/mtPrintTemplateGenerator.js');

      // Get printer URL from database or config+
      let printerUrl;

      try {
        const printerResult = await pgConnectionConfig.query(
          'SELECT printer_ip FROM TB_PRINTERS WHERE is_active = true ORDER BY printer_id DESC LIMIT 1'
        );
        if (printerResult.rows.length > 0) {
          printerUrl = normalizePrinterUrl(printerResult.rows[0].printer_ip);
          console.log(`[MT-PRINT-WATCHER] Got printer URL from DB: ${printerUrl}`);
        }
      } catch (dbError) {
        console.warn('[MT-PRINT-WATCHER] Could not fetch printer URL from database:', dbError.message);
      }

      // Fallback to environment variable
      if (!printerUrl) {
        printerUrl = normalizePrinterUrl(process.env.PRINTER_URL);
      }

      if (!printerUrl) {
        console.error(`[MT-PRINT-WATCHER] Printer URL not configured. Cannot print ${fileName}`);
        publishEvent({ level: 'warning', system: 'MT', fileName, title: 'MT print skipped', message: `${fileName}: no printer is set up for ${config?.configuration_name || 'this folder'}. Add one on the Setup page.` });
        return;
      }

      console.log(`[MT-PRINT-WATCHER] Starting print job for: ${fileName}`);
      console.log(`[MT-PRINT-WATCHER] Printer URL: ${printerUrl}`);

      // Read MT file content
      const mtContent = await fs.readFile(filePath, 'utf8');

      // Generate printable template
      let printFilePath = filePath;
      try {
        const outputDir = new URL('.', import.meta.url).pathname.replace(/\\/g, '/').slice(0, -1);
        const printResult = await generateMtPrintFile(mtContent, { outputDir: path.join(process.cwd(), 'tmp_printouts') });
        printFilePath = printResult.filePath;
        console.log(`[MT-PRINT-WATCHER] Generated printable for ${fileName}: ${printFilePath}`);
      } catch (genError) {
        console.warn(`[MT-PRINT-WATCHER] Could not generate printable for ${fileName}:`, genError.message);
        // Continue with original file if template generation fails
      }

      // Initiate print job
      const printResult = await initiatePrintJob({
        printerUrl,
        filePath: printFilePath,
        jobName: `MT Auto-Print - ${fileName}`,
        copies: 1,
        waitForCompletion: false,
      });

      console.log(`[MT-PRINT-WATCHER] ✓ Auto-print job initiated for ${fileName}. Job ID: ${printResult.jobId}`);
      publishEvent({ level: 'success', system: 'MT', fileName, title: 'MT file printed', message: `${fileName} sent to the printer${printResult.jobId ? ` (job #${printResult.jobId})` : ''}` });

      // Try to update database
      try {
        const updateResult = await pgConnectionConfig.query(
          `UPDATE TB_MT_DETAILS 
           SET is_printed = 'F',
               printed_at = CURRENT_TIMESTAMP,
               print_job_id = $1,
               print_attempt_count = print_attempt_count + 1
           WHERE file_name = $2 AND is_printed = 'T'
           RETURNING mt_id, file_name`,
          [printResult.jobId, fileName]
        );

        if (updateResult.rows.length > 0) {
          console.log(`[MT-PRINT-WATCHER] Database updated for ${fileName}`);
        }
      } catch (dbErr) {
        console.warn(`[MT-PRINT-WATCHER] Could not update database for ${fileName}:`, dbErr.message);
      }

    } catch (error) {
      console.error(`[MT-PRINT-WATCHER] Error printing ${fileName}:`, error);
      publishEvent({ level: 'error', system: 'MT', fileName, title: 'MT print failed', message: `${fileName}: ${error?.message || error}` });
    }
  }

  /**
   * Stop all watchers
   */
  stop() {
    for (const [id, watcher] of this.watchers.entries()) {
      watcher.close();
      console.log(`[MT-PRINT-WATCHER] Stopped watching configuration ${id}`);
    }
    this.watchers.clear();
    this.isInitialized = false;
  }

  /**
   * Restart watchers
   */
  async restart() {
    this.stop();
    await this.initialize();
  }
}

// Export singleton instance
export default new MTPrintDestinationWatcher();
