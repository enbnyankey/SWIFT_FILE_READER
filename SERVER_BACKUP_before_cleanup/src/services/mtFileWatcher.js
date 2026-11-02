import fs from 'fs';
import path from 'path';
import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';

/**
 * MT File Watcher Service
 * Monitors source folders for MT files and automatically processes them
 */
class MTFileWatcher {
  constructor() {
    this.watchers = new Map();
    this.isInitialized = false;
  }

  /**
   * Initialize and start watching MT source folders
   */
  async initialize() {
    if (this.isInitialized) {
      console.log('[WATCHER] MT File Watcher already initialized');
      return;
    }

    try {
      console.log('[WATCHER] Starting MT File Watcher initialization...');
      
      // Get all active MT path configurations
      const query = `
        SELECT 
          print_path_id,
          configuration_name,
          source_path,
          destination_path,
          allowed_extensions
        FROM TB_MT_PRINTPATHS
        WHERE is_active = true
      `;

      const result = await pgConnectionConfig.query(query);
      
      console.log(`[WATCHER] Database query returned ${result.rows.length} active configurations`);

      if (result.rows.length === 0) {
        console.log('[WATCHER] ⚠️  No active MT path configurations found in database');
        console.log('[WATCHER] Please create a configuration in TB_MT_PRINTPATHS with is_active = true');
        return;
      }

      console.log('[WATCHER] Found active configurations:');
      result.rows.forEach(config => {
        console.log(`  - ${config.configuration_name}: ${config.source_path}`);
      });

      // Start watching each source folder, then process files already present
      for (const config of result.rows) {
        this.watchSourceFolder(config);
        // fs.watch only fires on NEW changes — existing files must be scanned once at startup
        console.log(`[WATCHER] Scanning existing files in: ${config.source_path}`);
        await this.processMTFilesInternal(config.configuration_name);
      }

      this.isInitialized = true;
      console.log(`\n✓ [WATCHER] MT File Watcher initialized successfully, watching ${result.rows.length} source folder(s)\n`);
    } catch (error) {
      console.error('[WATCHER] ✗ Error initializing MT File Watcher:', error);
    }
  }

  /**
   * Watch a source folder for new MT files
   */
  watchSourceFolder(config) {
    const { print_path_id, configuration_name, source_path, allowed_extensions } = config;
    // Handle empty arrays from database - use defaults if empty
    const extensionsList = (allowed_extensions && allowed_extensions.length > 0) ? allowed_extensions : ['txt', 'mt'];

    console.log(`[WATCHER] Setting up watcher for: ${configuration_name}`);
    console.log(`[WATCHER]   Source Path: ${source_path}`);
    console.log(`[WATCHER]   allowed_extensions from DB type: ${typeof allowed_extensions}`);
    console.log(`[WATCHER]   allowed_extensions from DB value:`, allowed_extensions);
    console.log(`[WATCHER]   Allowed Extensions: ${Array.isArray(extensionsList) ? extensionsList.join(', ') : extensionsList}`);

    // Check if folder exists
    if (!fs.existsSync(source_path)) {
      console.error(`[WATCHER] ✗ Source folder does NOT exist: ${source_path}`);
      console.error(`[WATCHER]   Please create this folder and try again`);
      return;
    }

    console.log(`[WATCHER] ✓ Source folder exists`);

    try {
      const watcher = fs.watch(source_path, async (eventType, filename) => {
        console.log(`[WATCHER] [${configuration_name}] Event: ${eventType} - ${filename}`);
        
        if (eventType === 'change' || eventType === 'rename') {
          // Small delay to ensure file is fully written
          setTimeout(async () => {
            await this.processFileIfValid(config, filename, extensionsList);
          }, 500);
        }
      });

      this.watchers.set(print_path_id, watcher);
      console.log(`[WATCHER] ✓ Watching folder: ${configuration_name}\n`);
    } catch (error) {
      console.error(`[WATCHER] ✗ Error watching folder ${source_path}:`, error);
    }
  }

  /**
   * Check if file is valid and process it
   */
  async processFileIfValid(config, filename, allowedExtensions) {
    if (!filename) return;

    const { source_path, configuration_name } = config;
    const filePath = path.join(source_path, filename);

    try {
      console.log(`\n[WATCHER] File event detected: ${filename}`);

      // Check if file still exists
      if (!fs.existsSync(filePath)) {
        console.log(`[WATCHER] File no longer exists: ${filePath}`);
        return;
      }

      // Check file extension
      const ext = path.extname(filename).toLowerCase().slice(1);
      console.log(`[WATCHER] File extension: ${ext}`);
      console.log(`[WATCHER] DEBUG - allowedExtensions type: ${typeof allowedExtensions}`);
      console.log(`[WATCHER] DEBUG - allowedExtensions value:`, allowedExtensions);
      console.log(`[WATCHER] DEBUG - allowedExtensions is array?: ${Array.isArray(allowedExtensions)}`);
      
      // Normalize allowedExtensions in case it's a string from database
      let extensionsArray = allowedExtensions;
      if (typeof allowedExtensions === 'string') {
        extensionsArray = allowedExtensions.split(',').map(e => e.trim().toLowerCase().replace(/^\./, ''));
        console.log(`[WATCHER] DEBUG - Normalized string to array:`, extensionsArray);
      } else if (Array.isArray(allowedExtensions)) {
        extensionsArray = allowedExtensions.map(e => String(e).trim().toLowerCase().replace(/^\./, ''));
        console.log(`[WATCHER] DEBUG - Normalized array:`, extensionsArray);
      }
      
      if (!extensionsArray.includes(ext)) {
        console.log(`[WATCHER] Extension not in allowed list: ${extensionsArray.join(', ')}`);
        console.log(`[WATCHER] DEBUG - Checking if '${ext}' is in [${extensionsArray.join(', ')}]`);
        return;
      }

      // Check if it's a file (not directory)
      const stats = fs.statSync(filePath);
      if (!stats.isFile()) {
        console.log(`[WATCHER] Not a file, skipping`);
        return;
      }

      console.log(`[WATCHER] File is valid, waiting for write completion...`);

      // Wait for file to be fully written (size stable)
      await this.waitForFileReady(filePath);

      console.log(`[WATCHER] File ready. Triggering processing for: ${filename}`);

      // Call the MT file processing endpoint via internal API
      await this.processMTFilesInternal(configuration_name);
    } catch (error) {
      console.error(`[WATCHER] Error processing file ${filename}:`, error);
    }
  }

  /**
   * Wait for file size to stabilize (file fully written)
   */
  async waitForFileReady(filePath, maxAttempts = 10, delay = 3000) {
    let lastSize = 0;
    let sameCount = 0;

    console.log(`[WATCHER] Checking file size stability...`);

    for (let i = 0; i < maxAttempts; i++) {
      try {
        const stats = fs.statSync(filePath);
        const currentSize = stats.size;
        console.log(`[WATCHER] Check ${i + 1}/${maxAttempts}: ${currentSize} bytes`);

        if (currentSize === lastSize && currentSize > 0) {
          sameCount++;
          if (sameCount >= 2) {
            console.log(`[WATCHER] File size stable. Ready to process.`);
            return true; // File is ready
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

    console.log(`[WATCHER] File ready (timeout)`);
    return true;
  }

  /**
   * Process MT files for a configuration (internal call)
   */
  async processMTFilesInternal(configurationName) {
    try {
      const query = `
        SELECT 
          source_path,
          destination_path,
          backup_path,
          enable_backup,
          allowed_extensions
        FROM TB_MT_PRINTPATHS
        WHERE configuration_name = $1 AND is_active = true
      `;

      const result = await pgConnectionConfig.query(query, [configurationName]);

      if (result.rows.length === 0) {
        console.log(`Configuration not found: ${configurationName}`);
        return;
      }

      const config = result.rows[0];
      
      // Import the controller function
      const { processMTFilesLogic } = await import('../controllers/mtReportController.js');

      console.log(`\n[${configurationName}] Starting MT file processing...`);

      // Call the processing logic
      const results = await processMTFilesLogic(
        config.source_path,
        config.destination_path,
        config.backup_path,
        config.enable_backup,
        config.allowed_extensions
      );

      console.log(`[${configurationName}] Processing completed`);
      
      if (results.successful.length > 0) {
        console.log(`✓ [${configurationName}] Successfully processed ${results.successful.length} file(s)`);
        results.successful.forEach(f => {
          console.log(`  - ${f.fileName} (MT ID: ${f.mtId})`);
        });
      }

      if (results.failed.length > 0) {
        console.log(`✗ [${configurationName}] Failed to process ${results.failed.length} file(s)`);
        results.failed.forEach(f => {
          console.log(`  - ${f.fileName}: ${f.error}`);
        });
      }

      if (results.successful.length === 0 && results.failed.length === 0) {
        console.log(`[${configurationName}] No files to process`);
      }
    } catch (error) {
      console.error(`Error processing MT files for ${configurationName}:`, error);
    }
  }

  /**
   * Stop all watchers
   */
  stop() {
    for (const [id, watcher] of this.watchers.entries()) {
      watcher.close();
      console.log(`Stopped watching configuration ${id}`);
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
export default new MTFileWatcher();
