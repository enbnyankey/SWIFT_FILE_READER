import fs from 'fs';
import path from 'path';
import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';

/**
 * MT File Watcher Service
 * Monitors MT source folders and processes new files automatically.
 *
 * Reliability notes:
 * - One processing run per configuration at a time. Events that arrive during a run
 *   queue exactly one follow-up run, so files are never processed twice concurrently.
 * - fs.watch can miss events (especially on network shares), so every configuration is
 *   also re-scanned periodically (MT_RESCAN_INTERVAL_SECONDS, default 60).
 * - The periodic sync also starts watchers for configurations added later in Setup,
 *   retries folders that were unreachable, and stops watchers for deactivated configs.
 */

const DEFAULT_EXTENSIONS = ['txt', 'mt'];
const MIN_FILE_AGE_MS = 10 * 1000; // rescans only pick up files that have stopped changing

const toNumber = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const normalizeExtensions = (allowed) => {
  let list = allowed;
  if (typeof allowed === 'string') {
    try {
      const parsed = JSON.parse(allowed);
      list = Array.isArray(parsed) ? parsed : allowed.split(',');
    } catch (_) {
      list = allowed.split(',');
    }
  }
  if (!Array.isArray(list) || list.length === 0) list = DEFAULT_EXTENSIONS;
  return list.map((ext) => String(ext).trim().toLowerCase().replace(/^\./, '')).filter(Boolean);
};

const ACTIVE_CONFIGS_QUERY = `
  SELECT
    print_path_id,
    configuration_name,
    source_path,
    destination_path,
    allowed_extensions
  FROM TB_MT_PRINTPATHS
  WHERE is_active = true
`;

class MTFileWatcher {
  constructor() {
    this.watchers = new Map(); // print_path_id -> { watcher, config }
    this.running = new Map(); // configuration_name -> Promise of the current run
    this.rerunRequested = new Set(); // configuration names with a queued follow-up run
    this.pendingFiles = new Set(); // "config:file" currently waiting to settle
    this.missingFolderLogged = new Set();
    this.failedFiles = new Map(); // "config:file" -> mtime when it failed; re-scans skip these until they change
    this.syncTimer = null;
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

    console.log('[WATCHER] Starting MT File Watcher...');
    this.isInitialized = true;

    // First sync: start watchers and process files already waiting.
    await this.sync({ initial: true });

    const intervalSeconds = toNumber(process.env.MT_RESCAN_INTERVAL_SECONDS, 60);
    this.syncTimer = setInterval(() => {
      this.sync().catch((error) => console.error('[WATCHER] Periodic sync failed:', error.message));
    }, intervalSeconds * 1000);
    console.log(`[WATCHER] ✓ MT File Watcher running (re-scan every ${intervalSeconds}s)\n`);
  }

  /**
   * Reconcile watchers with the active configurations and re-scan their folders.
   */
  async sync({ initial = false } = {}) {
    let configs;
    try {
      const result = await pgConnectionConfig.query(ACTIVE_CONFIGS_QUERY);
      configs = result.rows;
    } catch (error) {
      console.error('[WATCHER] Could not load MT configurations:', error.message);
      return;
    }

    if (initial) {
      console.log(`[WATCHER] ${configs.length} active MT configuration(s)`);
      if (configs.length === 0) {
        console.log('[WATCHER] ⚠️  No active MT path configurations found. Add one in Setup (TB_MT_PRINTPATHS, is_active = true).');
      }
      configs.forEach((config) => console.log(`  - ${config.configuration_name}: ${config.source_path}`));
    }

    const activeIds = new Set(configs.map((config) => config.print_path_id));

    // Stop watchers for configurations that were removed or deactivated.
    for (const [id, entry] of this.watchers.entries()) {
      if (!activeIds.has(id)) {
        entry.watcher.close();
        this.watchers.delete(id);
        console.log(`[WATCHER] Stopped watching deactivated configuration: ${entry.config.configuration_name}`);
      }
    }

    for (const config of configs) {
      const existing = this.watchers.get(config.print_path_id);
      if (existing && existing.config.source_path !== config.source_path) {
        // Source folder changed in Setup — re-create the watcher.
        existing.watcher.close();
        this.watchers.delete(config.print_path_id);
      }
      if (!this.watchers.has(config.print_path_id)) {
        this.watchSourceFolder(config);
      }

      // Initial run processes whatever is waiting; later runs only if settled files are waiting.
      if (initial) {
        if (fs.existsSync(config.source_path)) {
          console.log(`[WATCHER] Scanning existing files in: ${config.source_path}`);
          await this.runConfig(config.configuration_name);
        }
      } else if (await this.hasSettledFiles(config)) {
        console.log(`[WATCHER] [${config.configuration_name}] Re-scan found waiting file(s), processing...`);
        this.runConfig(config.configuration_name);
      }
    }
  }

  /**
   * True if the source folder has allowed files that have stopped changing.
   */
  async hasSettledFiles(config) {
    const extensions = normalizeExtensions(config.allowed_extensions);
    let entries;
    try {
      entries = await fs.promises.readdir(config.source_path, { withFileTypes: true });
    } catch (_) {
      return false;
    }
    const now = Date.now();
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const ext = path.extname(entry.name).toLowerCase().slice(1);
      if (!extensions.includes(ext)) continue;
      try {
        const stats = await fs.promises.stat(path.join(config.source_path, entry.name));
        if (this.failedFiles.get(`${config.configuration_name}:${entry.name}`) === stats.mtimeMs) continue; // failed before, unchanged
        if (now - stats.mtimeMs >= MIN_FILE_AGE_MS && stats.size > 0) return true;
      } catch (_) {
        // moved away meanwhile
      }
    }
    return false;
  }

  /**
   * Watch a source folder for new MT files
   */
  watchSourceFolder(config) {
    const { print_path_id, configuration_name, source_path, allowed_extensions } = config;
    const extensionsList = normalizeExtensions(allowed_extensions);

    if (!fs.existsSync(source_path)) {
      // Logged once; the periodic sync keeps retrying until the folder is reachable.
      if (!this.missingFolderLogged.has(source_path)) {
        console.error(`[WATCHER] ✗ Source folder does NOT exist (will keep retrying): ${source_path}`);
        this.missingFolderLogged.add(source_path);
      }
      return;
    }
    if (this.missingFolderLogged.delete(source_path)) {
      console.log(`[WATCHER] ✓ Source folder is reachable again: ${source_path}`);
    }

    try {
      const watcher = fs.watch(source_path, (eventType, filename) => {
        if (eventType === 'change' || eventType === 'rename') {
          // Small delay to ensure file is fully written
          setTimeout(() => {
            this.processFileIfValid(config, filename, extensionsList).catch((error) => {
              console.error(`[WATCHER] Error handling ${filename}:`, error.message);
            });
          }, 500);
        }
      });

      // A disconnected share or deleted folder emits 'error'. Without this handler the
      // whole server crashed. The periodic sync re-creates the watcher when possible.
      watcher.on('error', (error) => {
        console.error(`[WATCHER] Watcher error on ${source_path} (${configuration_name}): ${error.message}. Will retry.`);
        try {
          watcher.close();
        } catch (_) {
          // already closed
        }
        this.watchers.delete(print_path_id);
      });

      this.watchers.set(print_path_id, { watcher, config });
      console.log(`[WATCHER] ✓ Watching ${configuration_name}: ${source_path} (${extensionsList.join(', ')})`);
    } catch (error) {
      console.error(`[WATCHER] ✗ Error watching folder ${source_path}:`, error.message);
    }
  }

  /**
   * Check if file is valid and process it
   */
  async processFileIfValid(config, filename, allowedExtensions) {
    if (!filename) return;

    const { source_path, configuration_name } = config;
    const filePath = path.join(source_path, filename);
    const fileKey = `${configuration_name}:${filename}`;

    // fs.watch fires several events per file; handle each file once at a time.
    if (this.pendingFiles.has(fileKey)) return;

    if (!fs.existsSync(filePath)) return; // already moved

    const ext = path.extname(filename).toLowerCase().slice(1);
    if (!normalizeExtensions(allowedExtensions).includes(ext)) return;

    let stats;
    try {
      stats = fs.statSync(filePath);
    } catch (_) {
      return;
    }
    if (!stats.isFile()) return;

    this.pendingFiles.add(fileKey);
    try {
      console.log(`[WATCHER] [${configuration_name}] New file: ${filename} — waiting for write to finish...`);
      await this.waitForFileReady(filePath);
      await this.runConfig(configuration_name);
    } finally {
      this.pendingFiles.delete(fileKey);
    }
  }

  /**
   * Wait for file size to stabilize (file fully written)
   */
  async waitForFileReady(filePath, maxAttempts = 10, delay = 3000) {
    let lastSize = 0;
    let sameCount = 0;

    for (let i = 0; i < maxAttempts; i++) {
      try {
        const currentSize = fs.statSync(filePath).size;
        if (currentSize === lastSize && currentSize > 0) {
          sameCount++;
          if (sameCount >= 2) return true; // File is ready
        } else {
          sameCount = 0;
          lastSize = currentSize;
        }
      } catch (error) {
        if (!fs.existsSync(filePath)) return false; // moved by another run
        if (i === maxAttempts - 1) throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    console.log(`[WATCHER] File ready (timeout): ${filePath}`);
    return true;
  }

  /**
   * Run processing for a configuration, never more than one run at a time.
   * Requests that arrive during a run trigger exactly one follow-up run.
   */
  runConfig(configurationName) {
    if (this.running.has(configurationName)) {
      this.rerunRequested.add(configurationName);
      return this.running.get(configurationName);
    }

    const run = (async () => {
      try {
        await this.processMTFilesInternal(configurationName);
      } finally {
        this.running.delete(configurationName);
        if (this.rerunRequested.delete(configurationName)) {
          this.runConfig(configurationName);
        }
      }
    })();

    this.running.set(configurationName, run);
    return run;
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

      // Call the processing logic
      const results = await processMTFilesLogic(
        config.source_path,
        config.destination_path,
        config.backup_path,
        config.enable_backup,
        config.allowed_extensions
      );

      if (results.successful.length > 0) {
        console.log(`✓ [${configurationName}] Successfully processed ${results.successful.length} file(s)`);
        results.successful.forEach((f) => {
          console.log(`  - ${f.fileName} (MT ID: ${f.mtId})`);
        });
      }

      if (results.failed.length > 0) {
        console.log(`✗ [${configurationName}] Failed to process ${results.failed.length} file(s)`);
        results.failed.forEach((f) => {
          console.log(`  - ${f.fileName}: ${f.error}`);
        });
      }

      // Remember failures so periodic re-scans don't retry the same unchanged file every minute.
      for (const f of results.successful) this.failedFiles.delete(`${configurationName}:${f.fileName}`);
      for (const f of results.failed) {
        try {
          const stats = await fs.promises.stat(path.join(config.source_path, f.fileName));
          this.failedFiles.set(`${configurationName}:${f.fileName}`, stats.mtimeMs);
        } catch (_) {
          this.failedFiles.delete(`${configurationName}:${f.fileName}`);
        }
      }
    } catch (error) {
      console.error(`Error processing MT files for ${configurationName}:`, error);
    }
  }

  /**
   * Stop all watchers
   */
  stop() {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
    for (const [id, entry] of this.watchers.entries()) {
      entry.watcher.close();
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
