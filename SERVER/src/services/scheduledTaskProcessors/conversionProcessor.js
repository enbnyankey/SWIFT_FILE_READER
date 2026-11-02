import { mt103ToMxConverter } from '../conversions/mt103ToMxConverter.js';
import { mt940ToMxConverter } from '../conversions/mt940ToMxConverter.js';
import { mt202ToMxConverter } from '../conversions/mt202ToMxConverter.js';
import { mx103ToMtConverter } from '../conversions/mx103ToMtConverter.js';
import { mx940ToMtConverter } from '../conversions/mx940ToMtConverter.js';
import { mx202ToMtConverter } from '../conversions/mx202ToMtConverter.js';
import { insertSwiftConversionIntoDb, insertAuditLogIntoDb, insertFileReferenceIntoDb, insertFileBackupIntoDb } from '../../utilities/insertConversionsAndLogsToDb.js';
import { saveSwiftMessageToDirectory } from '../../utilities/saveSwiftMessagesToDirectory.js';
import { addSuccessAuditLog, addErrorAuditLog } from '../../utilities/generateSwiftAuditLogs.js';
import RemotePathValidator from '../../utilities/remotePathValidator.js';
import fs from 'fs/promises';
import path from 'path';

const CONVERTED_SUBDIR_NAMES = {
    MT103: "convertedMT103FilesDirectory",
    MT940: "convertedMT940FilesDirectory",
    MT202: "convertedMT202FilesDirectory",
    MX103: "convertedMX103FilesDirectory",
    MX940: "convertedMX940FilesDirectory",
    MX202: "convertedMX202FilesDirectory"
};

const PROCESSED_LOG_SUBDIR = "processedLogDirectory"; // For moving original files after processing

const getOutputDirectory = (convertedToType, baseOutputPath) => {
    const subDirName = CONVERTED_SUBDIR_NAMES[convertedToType];
    if (!subDirName) {
        console.warn(`[ConversionProcessor] Unknown convertedToType: ${convertedToType}. Cannot determine output subdirectory for base: ${baseOutputPath}.`);
        return null; // Fallback to baseOutputPath or handle error
    }
    return path.join(baseOutputPath, subDirName);
};

const determineAndConvertMessage = async (fileContent) => {
    // This function remains largely the same as in the original runScheduledConversionJob.js
    // It determines the message type and calls the appropriate converter.
    try {
        if (!fileContent || typeof fileContent !== 'string' || fileContent.trim() === '') {
            // console.warn("[ConversionProcessor] determineAndConvertMessage received empty or invalid file content.");
            return {
                message: null, convertedFrom: 'Unknown', convertedTo: 'Unknown',
                uniqueIdentifier: 'NO_CONTENT', status: 'failed', error: 'Empty or invalid file content provided.'
            };
        }
        if (fileContent.trim().startsWith('<')) {
            const msgDefIdrPacs009Regex = /<[^>:]*:?MsgDefIdr>pacs\.009\./;
            const fiToFiCdtTrfRegex = /<[^>:]*:?FIToFICdtTrf/;
            const msgDefIdrPacs008Regex = /<[^>:]*:?MsgDefIdr>pacs\.008\./;
            const fiToFiCstmrCdtTrfRegex = /<[^>:]*:?FIToFICstmrCdtTrf/;
            const msgDefIdrCamt053Regex = /<[^>:]*:?MsgDefIdr>camt\.053\./;
            const bkToCstmrStmtRegex = /<[^>:]*:?BkToCstmrStmt/;

            if (msgDefIdrPacs009Regex.test(fileContent) && fiToFiCdtTrfRegex.test(fileContent)) return await mx202ToMtConverter(fileContent);
            else if (msgDefIdrPacs008Regex.test(fileContent) || fiToFiCstmrCdtTrfRegex.test(fileContent)) return await mx103ToMtConverter(fileContent);
            else if (msgDefIdrCamt053Regex.test(fileContent) || bkToCstmrStmtRegex.test(fileContent)) return await mx940ToMtConverter(fileContent);
            else throw new Error('Unsupported or unrecognized MX message type.');
        }
        else if (/\{1:F01[^{]+\}\{2:[IO]103/.test(fileContent)) return mt103ToMxConverter(fileContent);
        else if (/\{1:F[0-9]{2}[^{]+\}\{2:[IO]940/.test(fileContent)) return mt940ToMxConverter(fileContent);
        else if (/\{1:F[0-9]{2}[^{]+\}\{2:[IO]202/.test(fileContent)) return mt202ToMxConverter(fileContent);
        else throw new Error('Invalid or unrecognized file format.');
    } catch (error) {
        console.error(`[ConversionProcessor] Error in determineAndConvertMessage: ${error.message}`);
        return {
            message: null, status: 'failed', error: `Message Type Detection/Routing Error: ${error.message}`,
            convertedFrom: fileContent?.trim().startsWith('<') ? 'MX' : (fileContent?.includes('{1:') ? 'MT' : 'Unknown'),
            convertedTo: 'Unknown', uniqueIdentifier: 'CONVERSION_ERROR'
        };
    }
};

export const processConversionTask = async (taskConfig) => {
    const {
        schedule_id, config_name,
        source_path: sourceDir,
        destination_path: destinationBaseDir,
        backup_path: backupBaseDir, // This is the base for backups of *converted* files
        allowed_extensions, 
        source_path_credentials, destination_path_credentials, backup_path_credentials, source_path_type, destination_path_type, backup_path_type
        // destination_path_credentials, // Not typically needed for local save, but could be if dest is remote
        // backup_path_credentials       // Not typically needed for local save
    } = taskConfig;

    console.log(`[CONVERSION_TASK ${schedule_id} - ${config_name}] Started. Source: ${sourceDir}`);

    try {
        // Validate source path access (RemotePathValidator expects path and creds object)
        if (!await RemotePathValidator.validatePath(sourceDir, source_path_credentials || {}, source_path_type)) {
            console.error(`[CONVERSION_TASK ${schedule_id}] Source directory ${sourceDir} validation failed or not accessible. Skipping.`);
            return;
        }

        // Validate destination path access. If it's expected to exist, validatePath should confirm this.
        // No fs.mkdir for destinationBaseDir as it's expected to exist.
        if (!await RemotePathValidator.validatePath(destinationBaseDir, destination_path_credentials || {}, destination_path_type)) {
            console.error(`[CONVERSION_TASK ${schedule_id}] Destination directory ${destinationBaseDir} validation failed or not accessible. Skipping.`);
            return;
        }

        if (backupBaseDir) {
            // Validate backup path access. No fs.mkdir for backupBaseDir as it's expected to exist.
            if (!await RemotePathValidator.validatePath(backupBaseDir, backup_path_credentials || {}, backup_path_type)) {
                console.warn(`[CONVERSION_TASK ${schedule_id}] Backup directory ${backupBaseDir} validation failed or not accessible. Backup will be skipped or fail if attempted.`);
                // Depending on requirements, you might want to return here if backup is critical.
                // For now, we'll let it proceed and potentially skip backup operations later.
            }
        }

        const extensions = allowed_extensions ? allowed_extensions.split(',').map(ext => ext.toLowerCase()) : ['.xml', '.txt'];
        const files = (await fs.readdir(sourceDir)).filter(file =>
            extensions.some(ext => file.toLowerCase().endsWith(ext))
        );

        if (files.length === 0) {
            console.log(`[CONVERSION_TASK ${schedule_id}] No files with allowed extensions (${extensions.join(', ')}) found in ${sourceDir}.`);
            return;
        }
        console.log(`[CONVERSION_TASK ${schedule_id}] Found ${files.length} file(s) to process.`);

        // Path for moving original processed files: Use backupBaseDir if available, else destinationBaseDir
        const originalFileArchiveBase = backupBaseDir || destinationBaseDir;
        const processedOriginalFilesLogDir = path.join(originalFileArchiveBase, PROCESSED_LOG_SUBDIR, `task_${schedule_id}_${config_name.replace(/\s+/g, '_')}`);
        // This specific log/archive directory for originals *is* created by the application,
        // as this is an operational detail of the task processor, not a user-provided path.
        // This is different from source/destination/backup which are user-configured.
        await fs.mkdir(processedOriginalFilesLogDir, { recursive: true }); 

        for (const file of files) {
            let fileContent = null;
            let conversionResult = null;
            let auditLogResult = null;
            const currentFilePath = path.join(sourceDir, file);
            let primarySavedPath = null;
            let backupSavedPath = null;

            try {
                console.log(`[CONVERSION_TASK ${schedule_id}] Processing file: ${file}`);
                fileContent = await fs.readFile(currentFilePath, 'utf-8');
                conversionResult = await determineAndConvertMessage(fileContent);

                if (!conversionResult || conversionResult.status === 'failed') {
                    const errorMsg = conversionResult?.error || 'Unknown conversion error';
                    console.error(`[CONVERSION_TASK ${schedule_id}] Error converting ${file}: ${errorMsg}`);
                    auditLogResult = addErrorAuditLog(file, fileContent || '', errorMsg, originalFileArchiveBase); // Log errors relative to where originals are moved
                } else {
                    console.log(`[CONVERSION_TASK ${schedule_id}] Conversion successful for ${file}: ${conversionResult.convertedFrom} -> ${conversionResult.convertedTo}`);

                    // 1. Save to primary destination (flat structure)
                    primarySavedPath = saveSwiftMessageToDirectory(conversionResult.message, destinationBaseDir, conversionResult.convertedTo);
                    if (!primarySavedPath) {
                        throw new Error('Failed to save converted message to primary destination.');
                    }
                    console.log(`[CONVERSION_TASK ${schedule_id}] Saved to primary: ${primarySavedPath}`);

                    // 2. Save to backup destination (organized by type, if backupBaseDir is provided)
                    if (backupBaseDir) {
                        const backupOutputDir = getOutputDirectory(conversionResult.convertedTo, backupBaseDir);
                        if (backupOutputDir) {
                            // If backupOutputDir is a sub-directory of backupBaseDir, and backupBaseDir is validated,
                            // this mkdir is for organization within the validated backupBaseDir.
                            await fs.mkdir(backupOutputDir, { recursive: true }); 
                            backupSavedPath = saveSwiftMessageToDirectory(conversionResult.message, backupOutputDir, conversionResult.convertedTo);
                            if (backupSavedPath) {
                                console.log(`[CONVERSION_TASK ${schedule_id}] Saved to backup: ${backupSavedPath}`);
                            } else {
                                console.warn(`[CONVERSION_TASK ${schedule_id}] Failed to save to backup for ${file}.`);
                            }
                        }
                    }
                    let successMessage = `File conversion successful (${conversionResult.convertedFrom}->${conversionResult.convertedTo}). Saved to: ${primarySavedPath}.`;
                    if (backupSavedPath) successMessage += ` Backed up to: ${backupSavedPath}.`;
                    auditLogResult = addSuccessAuditLog(file, fileContent, successMessage, originalFileArchiveBase);
                }
            } catch (processingError) {
                const errorMsg = `Error processing file ${file}: ${processingError.message}`;
                console.error(`[CONVERSION_TASK ${schedule_id}] ${errorMsg}`, processingError);
                auditLogResult = addErrorAuditLog(file, fileContent || '', errorMsg, originalFileArchiveBase);
                primarySavedPath = null; // Ensure this is null on error
            } finally {
                // Move original file to its archive location
                const processedOriginalFilePath = path.join(processedOriginalFilesLogDir, file);
                try {
                    await fs.rename(currentFilePath, processedOriginalFilePath);
                    console.log(`[CONVERSION_TASK ${schedule_id}] Moved original ${file} to ${processedOriginalFilePath}`);
                } catch (moveError) {
                    console.error(`[CONVERSION_TASK ${schedule_id}] Failed to move original ${file} to ${processedOriginalFilePath}: ${moveError.message}`);
                    if (!auditLogResult || auditLogResult.logType === 'success') { // If previous steps were successful or no audit log yet
                        addErrorAuditLog(file, fileContent || '', `Failed to move original file after processing: ${moveError.message}`, originalFileArchiveBase);
                    }
                }

                // DB Logging
                if (conversionResult && auditLogResult) {
                    const swiftConversionData = {
                        convertedFrom: conversionResult.convertedFrom,
                        convertedTo: conversionResult.convertedTo,
                        originalFileName: file,
                        convertedFileName: primarySavedPath ? path.basename(primarySavedPath) : '',
                        uniqueIdentifier: conversionResult.uniqueIdentifier,
                        originalSwiftMessage: fileContent || '',
                        convertedSwiftMessage: conversionResult.message || null,
                        conversionStatus: primarySavedPath ? 'success' : 'failed',
                        errorMessage: primarySavedPath ? (auditLogResult.logType === 'error' ? auditLogResult.logReason : null) : (conversionResult.error || auditLogResult.logReason || 'Save to primary destination failed'),
                        createdAt: new Date(),
                        originalFilePath: currentFilePath, // Original location before move
                        destinationPath: primarySavedPath || processedOriginalFilePath // Primary converted path or where original was moved
                    };
                    try {
                        const dbResult = await insertSwiftConversionIntoDb(swiftConversionData);
                        if (dbResult.success && dbResult.conversionId) {
                            if (auditLogResult.filePath && auditLogResult.fileName) {
                                await insertAuditLogIntoDb({
                                    conversionId: dbResult.conversionId,
                                    logType: auditLogResult.logType,
                                    logReason: auditLogResult.logReason,
                                    createdAt: new Date(),
                                    fileName: auditLogResult.fileName,
                                    filePath: auditLogResult.filePath,
                                });
                                console.log(`[CONVERSION_TASK ${schedule_id}] DB records inserted for ${file}. Conversion ID: ${dbResult.conversionId}`);

                                // Record a lightweight file reference (linking the file to the conversion/unique id)
                                try {
                                    const refResult = await insertFileReferenceIntoDb({
                                        fileName: file,
                                        transferReference: conversionResult.uniqueIdentifier || null,
                                        mxId: null
                                    });
                                    if (refResult && refResult.wasSuccessful) {
                                        console.log(`[CONVERSION_TASK ${schedule_id}] File reference saved for ${file} (id: ${refResult.fileRefId})`);
                                    } else {
                                        console.warn(`[CONVERSION_TASK ${schedule_id}] Failed to save file reference for ${file}: ${refResult?.errorMessage}`);
                                    }
                                } catch (refErr) {
                                    console.error(`[CONVERSION_TASK ${schedule_id}] Error saving file reference for ${file}:`, refErr);
                                }

                                // Record backup metadata if a backup copy was saved
                                if (backupSavedPath) {
                                    try {
                                        const stats = await fs.stat(backupSavedPath);
                                        const backupResult = await insertFileBackupIntoDb({
                                            fileName: file,
                                            originalPath: primarySavedPath || null,
                                            backupPath: backupSavedPath,
                                            backupTime: new Date().toISOString(),
                                            fileSize: stats.size,
                                            mxId: null,
                                            fileTransferId: dbResult.conversionId
                                        });

                                        if (backupResult && backupResult.wasSuccessful) {
                                            console.log(`[CONVERSION_TASK ${schedule_id}] Backup metadata saved for ${file} (backup_id: ${backupResult.backupId})`);
                                        } else {
                                            console.warn(`[CONVERSION_TASK ${schedule_id}] Failed to save backup metadata for ${file}: ${backupResult?.errorMessage}`);
                                        }
                                    } catch (backupErr) {
                                        console.error(`[CONVERSION_TASK ${schedule_id}] Error saving backup metadata for ${file}:`, backupErr);
                                    }
                                }
                            } else {
                                console.warn(`[CONVERSION_TASK ${schedule_id}] Audit log file details missing for ${file}. Skipping DB audit log.`);
                            }
                        } else {
                            console.error(`[CONVERSION_TASK ${schedule_id}] Failed to insert Swift conversion into DB for ${file}: ${dbResult.errorMessage}`);
                        }
                    } catch (dbError) {
                        console.error(`[CONVERSION_TASK ${schedule_id}] DB Error for ${file}: ${dbError.message}`, dbError);
                    }
                } else {
                    console.warn(`[CONVERSION_TASK ${schedule_id}] Skipping DB insert for ${file} (missing conversion/audit results).`);
                    if (!auditLogResult) { // Fallback error log
                        addErrorAuditLog(file, fileContent || '', 'Processing error before audit log generation.', originalFileArchiveBase);
                    }
                }
            }
        }
        console.log(`[CONVERSION_TASK ${schedule_id} - ${config_name}] Finished processing batch.`);
    } catch (error) {
        console.error(`[CONVERSION_TASK ${schedule_id} - ${config_name}] CRITICAL ERROR: ${error.message}`, error);
    }
};