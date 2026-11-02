import dotenv from 'dotenv';
import { automatedFileTransferWithBackupAndAudit } from '../services/fileTransferAndAudit/automatedFileTransferAndAuditLog.js';
import { getPrintPathForInternalUse } from '../controllers/tbPrintPathsController.js';
import { pgConnectionConfig } from './pgConnectionConfig.js';
dotenv.config();

const pathConfigData =  await getPrintPathForInternalUse(pgConnectionConfig);
/**
 * Runs automated file transfer, conversion, and printing when server starts
 * Controlled by environment variables:
 * - AUTO_START_ENABLED: Set to 'true' to enable auto-start
 * - AUTO_START_SOURCE_PATH: Source directory to watch for files
 * - AUTO_START_DESTINATION_PATH: Destination directory for processed files
 * - AUTO_START_BACKUP_PATH: Optional backup directory
 * - AUTO_START_ENABLE_BACKUP: Set to 'true' to enable backup
 * - MX_AUTO_PRINT: Set to 'true' to enable auto-printing (already handled in file transfer)
 * - PRINTER_URL: IPP printer URL for printing
 */

export const runStartupAutomation = async () => {
    const autoStartEnabled = (process.env.AUTO_START_ENABLED || 'false').toLowerCase() === 'true';

    if (!autoStartEnabled) {
        console.log('[Startup Automation] Auto-start is disabled. Set AUTO_START_ENABLED=true in .env to enable.');
        return;
    }

    console.log('[Startup Automation] Starting automated conversion and printing...');

    // Get configuration from database
    
    const sourcePath = pathConfigData?.sourcePath;
    const destinationPath = pathConfigData?.destinationPath;
    const backupPath = pathConfigData?.backupPath;
    const enableBackup = (process.env.AUTO_START_ENABLE_BACKUP || 'false').toLowerCase() === 'true';
    const autoPrintEnabled = (process.env.MX_AUTO_PRINT).toLowerCase() === 'true';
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

        if (result.wasSuccessful) {
            console.log(`[Startup Automation] ✅ ${result.message}`);
        } else {
            console.error(`[Startup Automation] ❌ ${result.message}`);
        }
    } catch (error) {
        console.error('[Startup Automation] ERROR:', error.message);
        console.error('Full error:', error);
    }

    console.log('[Startup Automation] Startup automation completed.');
};

/**
 * Runs startup automation with a delay (useful to let database connections initialize)
 * @param {number} delayMs - Delay in milliseconds before running automation
 */
export const runStartupAutomationWithDelay = async (delayMs = 2000) => {
    console.log(`[Startup Automation] Will start in ${delayMs}ms...`);

    return new Promise((resolve) => {
        setTimeout(async () => {
            await runStartupAutomation();
            resolve();
        }, delayMs);
    });
};

/**
 * Usage Examples:
 *
 * // In server.js, after database connection is established:
 * import { runStartupAutomation, runStartupAutomationWithDelay } from './utilities/startupAutomation.js';
 *
 * // Run immediately:
 * await runStartupAutomation();
 *
 * // Or run with a 2-second delay:
 * await runStartupAutomationWithDelay(2000);
 *
 * // Configure in .env:
 * AUTO_START_ENABLED=true
 * AUTO_START_SOURCE_PATH=C:\path\to\source
 * AUTO_START_DESTINATION_PATH=C:\path\to\destination
 * AUTO_START_BACKUP_PATH=C:\path\to\backup
 * AUTO_START_ENABLE_BACKUP=true
 * MX_AUTO_PRINT=true
 * PRINTER_URL=http://192.168.1.100:631/ipp/print
 */
