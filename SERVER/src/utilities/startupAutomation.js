import fs from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';
import { automatedFileTransferWithBackupAndAudit } from '../services/fileTransferAndAudit/automatedFileTransferAndAuditLog.js';
import { getPrintPathForInternalUse } from '../controllers/tbPrintPathsController.js';
import { pgConnectionConfig } from './pgConnectionConfig.js';
dotenv.config();

/**
 * MX processing: file transfer, conversion and printing for MX files.
 *
 * Previously this ran ONCE when the server started, so MX files that arrived
 * later were never moved. It now runs at startup and then keeps polling.
 *
 * Environment variables:
 * - AUTO_START_ENABLED=true          turn MX processing on
 * - AUTO_START_ENABLE_BACKUP=true    copy files to the backup path first
 * - MX_AUTO_PRINT=true               print after conversion
 * - MX_POLL_INTERVAL_SECONDS=60      how often to look for new files
 * - MX_MIN_FILE_AGE_SECONDS=10       wait until files are this old (fully written)
 * Paths come from the MX configuration in the database (Setup screen), read fresh on every run.
 */

const ALLOWED_EXTENSIONS = ['.xml', '.txt', '.mt', '.swift'];

const isEnabled = () => String(process.env.AUTO_START_ENABLED || 'false').toLowerCase() === 'true';

const loadPathConfig = async () => {
    try {
        return await getPrintPathForInternalUse(pgConnectionConfig);
    } catch (error) {
        console.error('[Startup Automation] Could not load MX path configuration from the database:', error.message);
        return null;
    }
};

/** Runs one MX processing pass over the configured source folder. */
export const runStartupAutomation = async (pathConfigData = undefined) => {
    if (!isEnabled()) {
        console.log('[Startup Automation] Auto-start is disabled. Set AUTO_START_ENABLED=true in .env to enable.');
        return null;
    }

    console.log('[Startup Automation] Starting automated conversion and printing...');

    // Get configuration from database (fresh each run, so Setup changes apply without a restart)
    if (pathConfigData === undefined) {
        pathConfigData = await loadPathConfig();
    }

    const sourcePath = pathConfigData?.sourcePath;
    const destinationPath = pathConfigData?.destinationPath;
    const backupPath = pathConfigData?.backupPath;
    const enableBackup = (process.env.AUTO_START_ENABLE_BACKUP || 'false').toLowerCase() === 'true';
    const autoPrintEnabled = String(process.env.MX_AUTO_PRINT || 'false').toLowerCase() === 'true';
    const printerUrl = pathConfigData?.printerUrl;

    // Validate required paths
    if (!sourcePath) {
        console.error('[Startup Automation] ERROR: AUTO_START_SOURCE_PATH is not configured in .env');
        return;
    }

    if (!destinationPath) {
        console.error('[Startup Automation] ERROR: AUTO_START_DESTINATION_PATH is not configured in .env');
        return;
    }

    if (enableBackup && !backupPath) {
        console.error('[Startup Automation] ERROR: AUTO_START_ENABLE_BACKUP is true but AUTO_START_BACKUP_PATH is not configured');
        return;
    }

    if (autoPrintEnabled && !printerUrl) {
        console.warn('[Startup Automation] WARNING: MX_AUTO_PRINT is true but PRINTER_URL is not configured. Printing will be skipped.');
    }

    // Build configuration object
    const config = {
        sourcePath,
        destinationPath,
        backupPath: enableBackup ? backupPath : null,
        enableBackup,
        sourceCredentials: {
            username: process.env.SOURCE_PATH_USERNAME,
            password: process.env.SOURCE_PATH_PASSWORD,
            domain: process.env.SOURCE_PATH_DOMAIN
        }, 
        destinationCredentials: {
            username: process.env.DESTINATION_PATH_USERNAME,
            password: process.env.DESTINATION_PATH_PASSWORD,
            domain: process.env.DESTINATION_PATH_DOMAIN
        },
        backupCredentials: enableBackup ? {
            username: process.env.BACKUP_PATH_USERNAME,
            password: process.env.BACKUP_PATH_PASSWORD,
            domain: process.env.BACKUP_PATH_DOMAIN
        } : {},
        allowedExtensions: ['.xml', '.txt', '.mt', '.swift'],
        printerUrl, // the configured printer (was looked up but never passed on)
        transferReference: null, // Will be auto-generated or parsed from file
        senderAccount: null, // Will be parsed from file
        receiverAccount: null // Will be parsed from file
    };

    console.log('[Startup Automation] Configuration:');
    console.log(`  Source Path: ${sourcePath}`);
    console.log(`  Destination Path: ${destinationPath}`);
    console.log(`  Backup Enabled: ${enableBackup}`);
    if (enableBackup) {
        console.log(`  Backup Path: ${backupPath}`);
    }
    console.log(`  Auto-Print Enabled: ${autoPrintEnabled}`);
    if (autoPrintEnabled && printerUrl) {
        console.log(`  Printer URL: ${printerUrl}`);
    }

    try {
        // Run the automated file transfer (includes conversion and printing)
        console.log('[Startup Automation] Processing files...');
        const result = await automatedFileTransferWithBackupAndAudit(config);

        // The transfer service returns `wasSuccessful` for a completed run, `success` for early exits.
        if (result.wasSuccessful || result.success) {
            console.log(`[Startup Automation] ✅ ${result.message}`);
        } else {
            console.error(`[Startup Automation] ❌ ${result.message}`);
        }
        return result;
    } catch (error) {
        console.error('[Startup Automation] ERROR:', error.message);
        console.error('Full error:', error);
        return null;
    }

    console.log('[Startup Automation] Startup automation completed.');
    return null;
};

/**
 * Kept for compatibility: one pass after a delay.
 * @param {number} delayMs - Delay in milliseconds before running automation
 */
export const runStartupAutomationWithDelay = async (delayMs = 2000) => {
    console.log(`[Startup Automation] Will start in ${delayMs}ms...`);
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return runStartupAutomation();
};

// ─────────── Continuous MX polling ───────────

let pollTimer = null;
let isRunning = false;
let lastUnreadableWarning = 0;
let lastSourceFallbackRun = 0;

// Files that failed, keyed by name -> mtime at failure. They are only retried when the
// file changes or when new files arrive, instead of every cycle (which flooded the audit log).
const failedFiles = new Map();
let lastStuckWarning = 0;

const rememberOutcomes = async (sourcePath, result) => {
    for (const fileResult of result?.results || []) {
        if (!fileResult?.fileName) continue;
        if (fileResult.success) {
            failedFiles.delete(fileResult.fileName);
            continue;
        }
        try {
            const stats = await fs.stat(path.join(sourcePath, fileResult.fileName));
            failedFiles.set(fileResult.fileName, stats.mtimeMs);
        } catch (_) {
            failedFiles.delete(fileResult.fileName); // gone from source
        }
    }
};

const toNumber = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

/**
 * Decides whether a pass is worth running: only when the source folder has
 * eligible files, and all of them are old enough to be fully written.
 */
const checkSourceFolder = async (sourcePath, minAgeMs) => {
    let entries;
    try {
        entries = await fs.readdir(sourcePath);
    } catch (error) {
        return { readable: false, error };
    }

    const eligible = entries.filter((name) => ALLOWED_EXTENSIONS.some((ext) => name.toLowerCase().endsWith(ext)));
    if (eligible.length === 0) return { readable: true, count: 0, stuck: 0, settled: true };

    const now = Date.now();
    let fresh = 0;
    let stuck = 0;
    let youngest = null;
    for (const name of eligible) {
        try {
            const stats = await fs.stat(path.join(sourcePath, name));
            if (failedFiles.has(name) && failedFiles.get(name) === stats.mtimeMs) {
                stuck++; // failed before and unchanged — don't retry on its own
                continue;
            }
            fresh++;
            if (now - stats.mtimeMs < minAgeMs) youngest = name;
        } catch (_) {
            // File moved away between listing and stat — fine, ignore it.
        }
    }
    return { readable: true, count: fresh, stuck, settled: youngest === null, youngest };
};

const pollOnce = async () => {
    if (isRunning) return; // never overlap two passes over the same folder
    if (!isEnabled()) return;

    isRunning = true;
    try {
        const pathConfigData = await loadPathConfig();
        const sourcePath = pathConfigData?.sourcePath;
        if (!sourcePath) return;

        const minAgeMs = toNumber(process.env.MX_MIN_FILE_AGE_SECONDS, 10) * 1000;
        const folder = await checkSourceFolder(sourcePath, minAgeMs);

        if (!folder.readable) {
            // Network shares may need the transfer service's own validation/login to become readable,
            // so let it try — but at most every 5 minutes to keep the logs quiet.
            const now = Date.now();
            if (now - lastUnreadableWarning > 5 * 60 * 1000) {
                console.warn(`[MX Poller] Source folder not readable directly (${folder.error.code || folder.error.message}): ${sourcePath}`);
                lastUnreadableWarning = now;
            }
            if (now - lastSourceFallbackRun > 5 * 60 * 1000) {
                lastSourceFallbackRun = now;
                await runStartupAutomation(pathConfigData);
            }
            return;
        }

        if (folder.count === 0) {
            if (folder.stuck > 0 && Date.now() - lastStuckWarning > 30 * 60 * 1000) {
                console.warn(`[MX Poller] ${folder.stuck} file(s) in ${sourcePath} failed earlier and are waiting for attention (they'll be retried when changed or when new files arrive).`);
                lastStuckWarning = Date.now();
            }
            return; // nothing new to do
        }
        if (!folder.settled) {
            console.log(`[MX Poller] ${folder.count} file(s) waiting; "${folder.youngest}" is still being written. Will retry next cycle.`);
            return;
        }

        console.log(`[MX Poller] ${folder.count} new MX file(s) found in ${sourcePath}. Processing...`);
        const result = await runStartupAutomation(pathConfigData);
        await rememberOutcomes(sourcePath, result);
    } catch (error) {
        console.error('[MX Poller] Pass failed:', error.stack || error.message);
    } finally {
        isRunning = false;
    }
};

/** Runs MX processing at startup, then keeps polling for new files. */
export const startMxProcessing = async (initialDelayMs = 3000) => {
    if (!isEnabled()) {
        console.log('[Startup Automation] Auto-start is disabled. Set AUTO_START_ENABLED=true in .env to enable.');
        return;
    }
    stopMxProcessing();

    console.log(`[Startup Automation] Will start in ${initialDelayMs}ms...`);
    await new Promise((resolve) => setTimeout(resolve, initialDelayMs));

    // First pass processes whatever is already waiting (same as before).
    isRunning = true;
    try {
        const pathConfigData = await loadPathConfig();
        const result = await runStartupAutomation(pathConfigData);
        if (pathConfigData?.sourcePath) await rememberOutcomes(pathConfigData.sourcePath, result);
    } finally {
        isRunning = false;
    }

    const intervalSeconds = toNumber(process.env.MX_POLL_INTERVAL_SECONDS, 60);
    pollTimer = setInterval(pollOnce, intervalSeconds * 1000);
    console.log(`[MX Poller] Watching for new MX files every ${intervalSeconds}s.`);
};

export const stopMxProcessing = () => {
    if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
    }
};
