import cron from 'node-cron';
import { mt103ToMxConverter } from '../services/conversions/mt103ToMxConverter.js'
import { mt940ToMxConverter } from '../services/conversions/mt940ToMxConverter.js'
import { mt202ToMxConverter } from '../services/conversions/mt202ToMxConverter.js'
import { mx103ToMtConverter } from '../services/conversions/mx103ToMtConverter.js'
import { mx940ToMtConverter } from '../services/conversions/mx940ToMtConverter.js'
import { mx202ToMtConverter } from '../services/conversions/mx202ToMtConverter.js'
import { getActiveScheduledTasks } from '../controllers/tbScheduledPathAndTimeController.js';
import { insertSwiftConversionIntoDb, insertAuditLogIntoDb } from './insertConversionsAndLogsToDb.js';
import { saveSwiftMessageToDirectory } from './saveSwiftMessagesToDirectory.js';
import { addSuccessAuditLog, addErrorAuditLog } from './generateSwiftAuditLogs.js';
import fs from 'fs/promises';
import path from 'path';
import { CronExpressionParser } from 'cron-parser';


const CONVERTED_SUBDIR_NAMES = {
    MT103: "convertedMT103FilesDirectory",
    MT940: "convertedMT940FilesDirectory",
    MT202: "convertedMT202FilesDirectory",
    MX103: "convertedMX103FilesDirectory",
    MX940: "convertedMX940FilesDirectory",
    MX202: "convertedMX202FilesDirectory"
};

const PROCESSED_LOG_SUBDIR = "processedLogDirectory";

const watchInitialFilesDirectory = async (sourceDir, destinationBaseDir, backupBaseDir) => {
    try {
        console.log(`[${new Date().toISOString()}] Watching for new files in: ${sourceDir}`);

        try {
            await fs.access(sourceDir, fs.constants.R_OK | fs.constants.W_OK);
        } catch (err) {
            console.error(`[${new Date().toISOString()}] Source directory does not exist or lacks permissions: ${sourceDir}. Error: ${err.message}. Skipping run.`);
            return;
        }

        try {
            await fs.mkdir(destinationBaseDir, { recursive: true });
            await fs.access(destinationBaseDir, fs.constants.W_OK);
        } catch (err) {
            console.error(`[${new Date().toISOString()}] Failed to access or create base destination directory: ${destinationBaseDir}. Error: ${err.message}. Skipping run.`);
            return;
        }

        if (backupBaseDir) {
            try {
                await fs.mkdir(backupBaseDir, { recursive: true });
                await fs.access(backupBaseDir, fs.constants.W_OK);
                console.log(`[${new Date().toISOString()}] Ensured backup base directory exists and is writable: ${backupBaseDir}`);
            } catch (err) {
                console.warn(`[${new Date().toISOString()}] Failed to access or create backup base directory: ${backupBaseDir}. Error: ${err.message}. Backup will be skipped.`);
                // backupBaseDir = null; // Optionally nullify to prevent further attempts if critical
            }
        }

        const files = await fs.readdir(sourceDir);
        if (files.length === 0) {
            console.log(`[${new Date().toISOString()}] No files found in ${sourceDir}.`);
            return;
        }
        console.log(`[${new Date().toISOString()}] Found ${files.length} file(s) to process.`);

        // Determine the base path for log and processed file directories
        // If backupBaseDir is provided, use it; otherwise, use destinationBaseDir.
        const logAndProcessedStorageBasePath = backupBaseDir || destinationBaseDir;
        const processedLogDirPath = path.join(logAndProcessedStorageBasePath, PROCESSED_LOG_SUBDIR);

        for (const file of files) {
            let fileContent = null;
            let conversionResult = null;
            let auditLogResult = null;
            const currentFilePath = path.join(sourceDir, file);
            let processedFilePath = null;
            let primarySavedPath = null; // Path in destinationBaseDir
            let backupSavedPath = null;  // Path in backupBaseDir

            try {
                await fs.mkdir(processedLogDirPath, { recursive: true });
                processedFilePath = path.join(processedLogDirPath, file);

                console.log(`[${new Date().toISOString()}] Processing file: ${file}`);
                fileContent = await fs.readFile(currentFilePath, 'utf-8');
                conversionResult = await determineAndConvertMessage(fileContent);

                if (!conversionResult || conversionResult.status === 'failed') {
                    const errorMsg = conversionResult?.error || 'Unknown conversion error';
                    console.error(`[${new Date().toISOString()}] Error converting file ${file}: ${errorMsg}`);
                    auditLogResult = addErrorAuditLog(file, fileContent || '', errorMsg, logAndProcessedStorageBasePath);
                } else {
                    console.log(`[${new Date().toISOString()}] Conversion successful for ${file}. Type: ${conversionResult.convertedFrom}->${conversionResult.convertedTo}`);


                    // 1. Save to primary destination (flat structure)
                    try {
                        primarySavedPath = saveSwiftMessageToDirectory(
                            conversionResult.message,
                            destinationBaseDir, // Save directly into the destinationBaseDir
                            conversionResult.convertedTo // outputType is still useful for filename generation
                        );

                        if (!primarySavedPath) {
                            const errorMessage = 'Failed to save the converted message to the primary destination directory.';
                            console.error(`[${new Date().toISOString()}] ${errorMessage}`);
                            auditLogResult = addErrorAuditLog(file, conversionResult.message, errorMessage, logAndProcessedStorageBasePath);
                        } else {
                            console.log(`[${new Date().toISOString()}] Saved converted file to primary destination: ${primarySavedPath}`);
                        }
                    } catch (saveError) {
                        const errorMessage = `Error saving converted message to primary destination for ${file}: ${saveError.message}`;
                        console.error(`[${new Date().toISOString()}] ${errorMessage}`, saveError);
                        auditLogResult = addErrorAuditLog(file, conversionResult.message || '', errorMessage, logAndProcessedStorageBasePath);
                        primarySavedPath = null;
                    }

                    // 2. Save to backup destination (organized structure, if backupBaseDir is provided and primary save was successful)
                    if (backupBaseDir && primarySavedPath) {
                        const backupOutputDir = getOutputDirectory(conversionResult.convertedTo, backupBaseDir);
                        if (!backupOutputDir) {
                            const warnMsg = `No backup output directory configured for converted type: ${conversionResult.convertedTo} in backup path: ${backupBaseDir}. Backup skipped.`;
                            console.warn(`[${new Date().toISOString()}] ${warnMsg}`);
                        } else {
                            try {
                                await fs.mkdir(backupOutputDir, { recursive: true });
                                backupSavedPath = saveSwiftMessageToDirectory(
                                    conversionResult.message,
                                    backupOutputDir,
                                    conversionResult.convertedTo
                                );
                                if (!backupSavedPath) {
                                    console.warn(`[${new Date().toISOString()}] Failed to save the converted message to the backup directory: ${backupOutputDir}. Primary save was successful at ${primarySavedPath}.`);
                                } else {
                                    console.log(`[${new Date().toISOString()}] Saved converted file to backup destination: ${backupSavedPath}`);
                                }
                            } catch (backupSaveError) {
                                console.warn(`[${new Date().toISOString()}] Error saving converted message to backup for ${file} at ${backupOutputDir}: ${backupSaveError.message}. Primary save was successful at ${primarySavedPath}.`);
                                backupSavedPath = null;
                            }
                        }
                    }

                    // 3. Generate audit log based on primary save success
                    if (primarySavedPath) {
                        let successMessage = `File conversion successful (${conversionResult.convertedFrom}->${conversionResult.convertedTo}). Saved to: ${primarySavedPath}.`;
                        // let successMessage = `File conversion successful (${conversionResult.conversionType}). Saved to: ${primarySavedPath}.`;
                        if (backupBaseDir && backupSavedPath) {
                            successMessage += ` Backed up to: ${backupSavedPath}.`;
                        } else if (backupBaseDir && !backupSavedPath && getOutputDirectory(conversionResult.convertedTo, backupBaseDir)) { // Check if backup was attempted
                            successMessage += ` Backup attempted to ${backupBaseDir} but failed or was skipped.`;
                        }
                        auditLogResult = addSuccessAuditLog(file, fileContent, successMessage, logAndProcessedStorageBasePath);
                    } else if (!auditLogResult) { // If primary save failed and no audit log was set yet
                        auditLogResult = addErrorAuditLog(file, conversionResult.message || '', 'Primary save failed and no specific error caught earlier.', logAndProcessedStorageBasePath);
                    }
                }
            } catch (processingError) {
                const errorMsg = `Error processing file ${file}: ${processingError.message}`;
                console.error(`[${new Date().toISOString()}] ${errorMsg}`, processingError);
                if (!processedFilePath) {
                    try {
                        await fs.mkdir(processedLogDirPath, { recursive: true });
                        processedFilePath = path.join(processedLogDirPath, file);
                    } catch (mkdirErr) {
                        console.error(`[${new Date().toISOString()}] Critical: Failed to ensure processed log directory exists for error logging: ${mkdirErr.message}`);
                    }
                }
                auditLogResult = addErrorAuditLog(file, fileContent || '', errorMsg, logAndProcessedStorageBasePath);
                primarySavedPath = null; // Ensure this is null on error
            } finally {
                if (processedFilePath) {
                    try {
                        await fs.rename(currentFilePath, processedFilePath);
                        console.log(`[${new Date().toISOString()}] Moved original file ${file} to processed log directory: ${processedLogDirPath}`);
                    } catch (moveError) {
                        console.error(`[${new Date().toISOString()}] Failed to move file ${file} to processed log directory: ${moveError.message}`);
                        if (!auditLogResult || auditLogResult.logType === 'success') {
                            addErrorAuditLog(file, fileContent || '', `Failed to move original file after processing: ${moveError.message}`, logAndProcessedStorageBasePath);
                        }
                    }
                } else {
                    console.error(`[${new Date().toISOString()}] Could not determine processed file path for ${file}. Original file NOT moved.`);
                    if (!auditLogResult || auditLogResult.logType === 'success') {
                        addErrorAuditLog(file, fileContent || '', `Failed to determine destination path in processed log directory. Original file not moved.`, logAndProcessedStorageBasePath);
                    }
                }

                if (conversionResult && auditLogResult) {
                    const swiftConversionData = {
                        convertedFrom: conversionResult.convertedFrom,
                        convertedTo: conversionResult.convertedTo,
                        originalFileName: file,
                        convertedFileName: primarySavedPath ? path.basename(primarySavedPath) : '', // Use primary path for DB
                        uniqueIdentifier: conversionResult.uniqueIdentifier,
                        originalSwiftMessage: fileContent || '',
                        convertedSwiftMessage: conversionResult.message || null,
                        conversionStatus: primarySavedPath ? 'success' : 'failed', // Status based on primary save
                        errorMessage: primarySavedPath ? (auditLogResult.logType === 'error' ? auditLogResult.logReason : null) : (conversionResult.error || auditLogResult.logReason || 'Save to primary destination failed'),
                        createdAt: new Date(),
                        originalFilePath: currentFilePath,
                        destinationPath: primarySavedPath || processedFilePath // Log primary path or processed path if save failed
                    };
                    try {
                        const dbResult = await insertSwiftConversionIntoDb(swiftConversionData);

                        if (dbResult.success && dbResult.conversionId) {
                            if (auditLogResult.filePath && auditLogResult.fileName) {
                                const auditLogData = {
                                    conversionId: dbResult.conversionId,
                                    logType: auditLogResult.logType,
                                    logReason: auditLogResult.logReason,
                                    createdAt: new Date(),
                                    fileName: auditLogResult.fileName,
                                    filePath: auditLogResult.filePath,
                                };
                                await insertAuditLogIntoDb(auditLogData);
                                console.log(`[${new Date().toISOString()}] DB records inserted for ${file}. Conversion ID: ${dbResult.conversionId}`);
                            } else {
                                console.warn(`[${new Date().toISOString()}] Audit log file generation failed or missing fileName for ${file}. Skipping DB audit log insert.`);
                            }
                        } else {
                            console.error(`[${new Date().toISOString()}] Failed to insert Swift conversion into DB for ${file}: ${dbResult.errorMessage}`);
                            // Potentially add another file-based error log if DB insert fails critically
                        }
                    } catch (dbError) {
                        console.error(`[${new Date().toISOString()}] Error inserting records into DB for ${file}: ${dbError.message}`, dbError);
                        // Potentially add another file-based error log if DB insert fails critically
                    }
                } else {
                    console.warn(`[${new Date().toISOString()}] Skipping DB insert for ${file} due to missing conversion or audit results.`);
                    if (!auditLogResult) { // Ensure an audit log is created if processing bailed early
                        addErrorAuditLog(file, fileContent || '', 'Processing failed before audit log could be generated.', logAndProcessedStorageBasePath);
                    }
                }
            }
        }
        console.log(`[${new Date().toISOString()}] Finished processing batch.`);
    } catch (error) {
        console.error(`[${new Date().toISOString()}] Error in watchInitialFilesDirectory (source: ${sourceDir}, dest: ${destinationBaseDir}, backup: ${backupBaseDir || 'N/A'}): ${error.message}`, error);
    }
};

const determineAndConvertMessage = async (fileContent) => {
    try {
        if (!fileContent || typeof fileContent !== 'string' || fileContent.trim() === '') {
            console.warn("determineAndConvertMessage received empty or invalid file content.");
            return {
                message: null,
                convertedFrom: 'Unknown',
                convertedTo: 'Unknown',
                uniqueIdentifier: 'NO_CONTENT',
                status: 'failed',
                error: 'Empty or invalid file content provided.'
            };
        }

        // MX Message Detection (PRIORITIZE XML CHECK)
        if (fileContent.trim().startsWith('<')) {
            console.log("Detected XML structure. Determining MX type...");

            // Regex to match tags with optional namespace prefixes
            // For MsgDefIdr, we look for the specific message type string within the tag.
            // For root tags, we match the tag name, allowing for a namespace prefix.
            const msgDefIdrPacs009Regex = /<[^>:]*:?MsgDefIdr>pacs\.009\./;
            const fiToFiCdtTrfRegex = /<[^>:]*:?FIToFICdtTrf/; // Root tag for pacs.009

            const msgDefIdrPacs008Regex = /<[^>:]*:?MsgDefIdr>pacs\.008\./;
            const fiToFiCstmrCdtTrfRegex = /<[^>:]*:?FIToFICstmrCdtTrf/; // Root tag for pacs.008

            const msgDefIdrCamt053Regex = /<[^>:]*:?MsgDefIdr>camt\.053\./;
            const bkToCstmrStmtRegex = /<[^>:]*:?BkToCstmrStmt/; // Root tag for camt.053

            // Check for pacs.009 (Financial Institution Credit Transfer -> MT202)
            // Strictest check: requires MsgDefIdr and its specific root tag
            if (msgDefIdrPacs009Regex.test(fileContent) && fiToFiCdtTrfRegex.test(fileContent)) {
                console.log("Detected MX pacs.009 (-> MT202) based on MsgDefIdr and Root Tag.");
                return await mx202ToMtConverter(fileContent);
            }
            // Check for pacs.008 (Customer Credit Transfer -> MT103)
            // Checks MsgDefIdr OR its specific root tag
            else if (msgDefIdrPacs008Regex.test(fileContent) || fiToFiCstmrCdtTrfRegex.test(fileContent)) {
                if (msgDefIdrPacs008Regex.test(fileContent)) {
                    console.log("Detected MX pacs.008 (-> MT103) based on MsgDefIdr.");
                } else {
                    console.log("Detected MX pacs.008 (-> MT103) based on Root Tag FIToFICstmrCdtTrf.");
                }
                return await mx103ToMtConverter(fileContent);
            }
            // Check for camt.053 (Bank to Customer Statement -> MT940)
            // Checks MsgDefIdr OR its specific root tag
            else if (msgDefIdrCamt053Regex.test(fileContent) || bkToCstmrStmtRegex.test(fileContent)) {
                if (msgDefIdrCamt053Regex.test(fileContent)) {
                    console.log("Detected MX camt.053 (-> MT940) based on MsgDefIdr.");
                } else {
                    console.log("Detected MX camt.053 (-> MT940) based on Root Tag BkToCstmrStmt.");
                }
                return await mx940ToMtConverter(fileContent);
            }
            // Fallback for unrecognized XML
            else {
                console.warn("XML detected, but type (camt.053, pacs.008, pacs.009) could not be determined from MsgDefIdr or known root tags using regex.");
                throw new Error('Unsupported or unrecognized MX message type.');
            }
        }
        // MT Message Detection (Fallback if not XML)
        else if (/\{1:F01[^{]+\}\{2:[IO]103/.test(fileContent)) {
            console.log("Detected MT103 pattern.");
            return mt103ToMxConverter(fileContent);
        } else if (/\{1:F[0-9]{2}[^{]+\}\{2:[IO]940/.test(fileContent)) {
            console.log("Detected MT940 pattern.");
            return mt940ToMxConverter(fileContent);
        } else if (/\{1:F[0-9]{2}[^{]+\}\{2:[IO]202/.test(fileContent)) {
            console.log("Detected MT202 pattern.");
            return mt202ToMxConverter(fileContent);
        }
        // Fallback for unrecognized format
        else {
            console.warn("File format not recognized as MT or XML.");
            throw new Error('Invalid or unrecognized file format: does not match known MT or XML patterns.');
        }
    } catch (error) {
        // General error handling for the function
        console.error(`Error in determineAndConvertMessage: ${error.message}`, error);
        return {
            message: null,
            convertedFrom: fileContent && fileContent.trim().startsWith('<') ? 'MX' : (fileContent && fileContent.includes('{1:') ? 'MT' : 'Unknown'),
            convertedTo: 'Unknown',
            uniqueIdentifier: 'CONVERSION_ERROR', // Or extract from content if possible
            status: 'failed',
            error: `Message Type Detection/Routing Error: ${error.message}`
        };
    }
};




const getOutputDirectory = (convertedToType, baseOutputPath) => {
    const subDirName = CONVERTED_SUBDIR_NAMES[convertedToType];
    if (!subDirName) {
        console.warn(`Unknown convertedToType: ${convertedToType}. Cannot determine output subdirectory for base: ${baseOutputPath}.`);
        return null;
    }
    return path.join(baseOutputPath, subDirName);
};

// --- Helper Functions for Scheduling Logic ---
function parseIntervalToMilliseconds(intervalStr) {
    if (typeof intervalStr !== 'string') return null;
    const match = intervalStr.match(/^(\d+)([smh])$/); // e.g., "15m", "1h", "30s"
    if (!match) {
        console.warn(`[${new Date().toISOString()}] Invalid interval format: ${intervalStr}. Expected format like "15m", "1h", "30s".`);
        return null;
    }
    const value = parseInt(match[1]);
    const unit = match[2];
    switch (unit) {
        case 's': return value * 1000;
        case 'm': return value * 60 * 1000;
        case 'h': return value * 60 * 60 * 1000;
        default: return null;
    }
}

function isWithinOperationalWindow(currentTime, startCronStr, endCronStr) {
    try {
        const nowMillis = currentTime.getTime();

        // Use UTC for all date calculations to ensure consistency
        const todayAtMidnight = new Date(currentTime);
        todayAtMidnight.setUTCHours(0, 0, 0, 0);

        // Get the next scheduled start time from "now" or before "now" on the same day
        const startInterval = CronExpressionParser.parse(startCronStr, { currentDate: todayAtMidnight, tz: 'UTC' });
        const nextStartTimeToday = startInterval.next().toDate();

        // Verify that the derived start time is indeed on the current UTC day
        if (nextStartTimeToday.getUTCFullYear() !== currentTime.getUTCFullYear() ||
            nextStartTimeToday.getUTCMonth() !== currentTime.getUTCMonth() ||
            nextStartTimeToday.getUTCDate() !== currentTime.getUTCDate()) {
            console.log(`[isWithinOpWindow] No scheduled start time for today (${currentTime.toISOString()}) with cron "${startCronStr}". Derived start: ${nextStartTimeToday.toISOString()}`);
            return false;
        }

        // Get the next scheduled end time from "now" or before "now" on the same day
        const endInterval = CronExpressionParser.parse(endCronStr, { currentDate: todayAtMidnight, tz: 'UTC' });
        const nextEndTimeToday = endInterval.next().toDate();

        // Verify that the derived end time is indeed on the current UTC day
        if (nextEndTimeToday.getUTCFullYear() !== currentTime.getUTCFullYear() ||
            nextEndTimeToday.getUTCMonth() !== currentTime.getUTCMonth() ||
            nextEndTimeToday.getUTCDate() !== currentTime.getUTCDate()) {
            console.log(`[isWithinOpWindow] No scheduled end time for today (${currentTime.toISOString()}) with cron "${endCronStr}". Derived end: ${nextEndTimeToday.toISOString()}`);
            return false;
        }

        // --- DEBUG LOGS ---
        console.log(`[isWithinOpWindow DEBUG] Current time (now): ${currentTime.toISOString()}, Milliseconds: ${nowMillis}`);
        console.log(`[isWithinOpWindow DEBUG] Today's derived start time: ${nextStartTimeToday.toISOString()}, Milliseconds: ${nextStartTimeToday.getTime()}`);
        console.log(`[isWithinOpWindow DEBUG] Today's derived end time: ${nextEndTimeToday.toISOString()}, Milliseconds: ${nextEndTimeToday.getTime()}`);
        // --- END DEBUG LOGS ---

        // Ensure start time is before end time if they are on the same day
        if (nextStartTimeToday.getTime() >= nextEndTimeToday.getTime()) {
            console.warn(`[${currentTime.toISOString()}] Scheduling window issue: Start time (${nextStartTimeToday.toISOString()}) is not before end time (${nextEndTimeToday.toISOString()}) for today.`);
            return false;
        }
        return nowMillis >= nextStartTimeToday.getTime() && nowMillis < nextEndTimeToday.getTime();
    } catch (e) {
        console.error(`[${currentTime.toISOString()}] Error parsing cron expressions for window check: ${e.message}`, e);
        return false; // Don't run if cron is invalid
    }
}

let lastSuccessfulRunTime = 0;

export const runScheduledConversionJob = async () => {
    try {
        // Supervisor job: runs every minute (or more frequently if needed)
        const supervisorCron = '* * * * *';
        cron.schedule(supervisorCron, async () => {
            const now = new Date();
            console.log(`[${now.toISOString()}] Supervisor job ticked.`);

            let currentPaths;
            try {
                currentPaths = await getActiveScheduledTasks();
            } catch (fetchError) {
                console.error(`[${now.toISOSt9ring()}] Supervisor: Error fetching schedule config: ${fetchError.message}. Skipping this tick.`);
                return;
            }

            if (!currentPaths || !currentPaths.sourcePath || !currentPaths.destinationPath || !currentPaths.timeToStart || !currentPaths.timeInterval || !currentPaths.timeToEnd) {
                console.warn(`[${now.toISOString()}] Supervisor: Invalid or incomplete schedule config from DB (source/destination paths, timeToStart, timeInterval, timeToEnd missing). Skipping this tick.`);
                return;
            }

            // backupPath can be null, so it's not included in the mandatory check above
            console.log(`[${now.toISOString()}] Supervisor: Fetched config:`, JSON.stringify(currentPaths, null, 2));
            const { sourcePath, destinationPath, backupPath, timeToStart, timeInterval, timeToEnd } = currentPaths;

            if (typeof sourcePath !== 'string' || sourcePath.trim() === '' ||
                typeof destinationPath !== 'string' || destinationPath.trim() === '' ||
                typeof timeToStart !== 'string' || timeToStart.trim() === '' ||
                typeof timeInterval !== 'string' || timeInterval.trim() === '' ||
                typeof timeToEnd !== 'string' || timeToEnd.trim() === '') {
                console.warn(`[${now.toISOString()}] Supervisor: One or more critical scheduling configuration values (sourcePath, destinationPath, timeToStart, timeInterval, timeToEnd) are empty or invalid. Skipping this tick.`);
                return;
            }

            const parsedIntervalMs = parseIntervalToMilliseconds(timeInterval);
            console.log(`[${now.toISOString()}] Supervisor: Parsed interval: ${parsedIntervalMs}ms from "${timeInterval}"`);
            if (!parsedIntervalMs) {
                console.warn(`[${now.toISOString()}] Supervisor: Could not parse timeInterval: "${timeInterval}". Skipping this tick.`);
                return;
            }

            const withinWindow = isWithinOperationalWindow(now, timeToStart, timeToEnd);
            console.log(`[${now.toISOString()}] Supervisor: Is within operational window (${timeToStart} - ${timeToEnd})? ${withinWindow}`);
            if (!withinWindow) {
                // console.log(`[${now.toISOString()}] Supervisor: Outside operational window. Skipping file conversion.`); // Already logged by the flag
                return;
            }

            // console.log(`[${now.toISOString()}] Within operational window.`); // Can be verbose

            const intervalHasElapsed = now.getTime() >= lastSuccessfulRunTime + parsedIntervalMs;
            console.log(`[${now.toISOString()}] Supervisor: Checking interval: now.getTime() (${now.getTime()}) >= lastSuccessfulRunTime (${lastSuccessfulRunTime}) + parsedIntervalMs (${parsedIntervalMs})? ${intervalHasElapsed}`);

            if (intervalHasElapsed) {
                console.log(`[${now.toISOString()}] Interval elapsed. Running scheduled conversion job with current config:
                    Source: ${sourcePath}
                    Destination: ${destinationPath}
                    Backup: ${backupPath || 'Not configured'}
                    Start: ${timeToStart}, End: ${timeToEnd}, Interval: ${timeInterval}`);
                try {
                    // Pass backupPath to watchInitialFilesDirectory
                    await watchInitialFilesDirectory(sourcePath, destinationPath, backupPath);
                    lastSuccessfulRunTime = now.getTime(); // Update only on successful initiation
                    console.log(`[${now.toISOString()}] File conversion process initiated/finished. Next run after interval.`);
                } catch (error) {
                    console.error(`[${now.toISOString()}] Error during scheduled job run (watchInitialFilesDirectory): ${error.message}`, error);
                    // Decide if lastSuccessfulRunTime should be updated or if it should retry sooner.
                }
            }
        });

        console.log(`[${new Date().toISOString()}] Conversion job supervisor scheduled to run every minute. Actual job runs based on configured interval and window.`);
    } catch (error) {
        console.error(`[${new Date().toISOString()}] Error initially scheduling conversion job supervisor: ${error.message}`, error);
    }
};