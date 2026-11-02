import path from "path";
import fs from "fs/promises";
import RemotePathValidator from "../../utilities/remotePathValidator.js";
import { insertFileTransferAndAuditLogIntoDb, insertFileBackupIntoDb, insertFileReferenceIntoDb } from "../../utilities/insertConversionsAndLogsToDb.js";
import { insertMxDetailsToDb, buildMxDetailsForDb } from "../../utilities/insertMxDetailsToDb.js";
import xml2js from "xml2js";
import { generateMxPrintFile, parseMxDetails } from "../conversions/mt103ToMxConverter.js";
import { initiatePrintJob } from "../../utilities/printJobInitiator.js";
import { pgConnectionConfig } from "../../utilities/pgConnectionConfig.js";
import { getPrintersForInternalUse } from "../../controllers/tbPrinterController.js"



const listAllFilesInDirectory = async (directoryPath, fileExtensions = []) => {
    try {
        const allFiles = await fs.readdir(directoryPath);

        if (fileExtensions && fileExtensions.length > 0) {
            return allFiles.filter(file =>
                fileExtensions.some(ext =>
                    file.toLowerCase().endsWith(ext.toLowerCase())
                )
            );
        }

        return allFiles;
    } catch (error) {
        console.error(`Error listing files in ${directoryPath}:`, error.message);
        throw new Error(`Failed to list files in directory: ${directoryPath}`);
    }
};

const getFileStats = async (filePath) => {
    try {
        const stats = await fs.stat(filePath);
        return {
            size: stats.size,
            modified: stats.mtime,
            isFile: stats.isFile(),
            isDirectory: stats.isDirectory()
        };
    } catch (error) {
        console.error(`Error getting file stats for ${filePath}:`, error.message);
        throw new Error(`Failed to get file statistics: ${filePath}`);
    }
};

const ensureDirectoryExists = async (dirPath) => {
    try {
        await fs.mkdir(dirPath, { recursive: true });
        console.log(`Directory ensured: ${dirPath}`);
        return true;
    } catch (error) {
        console.error(`Error creating directory ${dirPath}:`, error.message);
        return false;
    }
};

const waitForFileReady = async (filePath, minSize = 100, maxWait = 10000) => {
    try {
        const startTime = Date.now();
        let lastSize = 0;
        let stableCount = 0; // Count consecutive stable size checks
        const stableThreshold = 2; // 2 consecutive stable checks = ready

        console.log(`[FILE-CHECK] Waiting for file to be ready: ${filePath} (minSize: ${minSize}B, timeout: ${maxWait}ms)`);

        while (Date.now() - startTime < maxWait) {
            try {
                const stats = await fs.stat(filePath);
                
                console.log(`[FILE-CHECK] Size: ${stats.size}B (elapsed: ${Date.now() - startTime}ms)`);

                // File is ready if: size is stable AND meets minimum size
                if (stats.size === lastSize && stats.size >= minSize) {
                    stableCount++;
                    
                    if (stableCount >= stableThreshold) {
                        console.log(`[FILE-CHECK] ✓ File ready (stable at ${stats.size}B after ${Date.now() - startTime}ms)`);
                        return { ready: true, fileSize: stats.size };
                    }
                } else if (stats.size > lastSize) {
                    // Size is growing, reset stable count
                    stableCount = 0;
                    lastSize = stats.size;
                }

                // Wait before next check
                await new Promise(resolve => setTimeout(resolve, 500));
            } catch (statError) {
                console.warn(`[FILE-CHECK] Error checking file: ${statError.message}`);
                stableCount = 0;
                await new Promise(resolve => setTimeout(resolve, 500));
            }
        }

        // Timeout reached
        throw new Error(`File not ready after ${maxWait}ms (final size: ${lastSize}B, required: ${minSize}B)`);
    } catch (error) {
        console.error(`[FILE-CHECK] Failed: ${error.message}`);
        throw error;
    }
};

const createBackup = async (sourceFilePath, backupFilePath) => {
    try {
         console.log(`\n[BACKUP] Starting backup process for: ${sourceFilePath}`);
        
        // Step 1: Ensure source file is fully written and not empty
        console.log(`[BACKUP] Validating source file is complete...`);
        let fileReadyResult;
        try {
            fileReadyResult = await waitForFileReady(sourceFilePath, 1, 15000); // 1 byte minimum, 15 second timeout
            console.log(`[BACKUP] Source file validated - Size: ${fileReadyResult.fileSize} bytes`);
        } catch (readyError) {
            console.warn(`[BACKUP] File ready check failed: ${readyError.message}`);
            console.warn(`[BACKUP] Proceeding with backup anyway...`);
            // Don't fail here - attempt backup anyway
        }

        // Step 2: Get source file stats before backup
        const sourceStats = await fs.stat(sourceFilePath);
        if (sourceStats.size === 0) {
            console.warn(`[BACKUP] ✗ ERROR: Source file is EMPTY (0 bytes) - Skipping backup!`);
            return {
                success: false,
                message: 'Backup skipped: source file is empty',
                error: `Source file is 0 bytes: ${sourceFilePath}`,
                fileSize: 0
            };
        }
        console.log(`[BACKUP] Source file size confirmed: ${sourceStats.size} bytes`);

        // Step 3: Create backup directory
        const backupDir = path.dirname(backupFilePath);
        const dirCreated = await ensureDirectoryExists(backupDir);

        if (!dirCreated) {
            return {
                success: false,
                message: 'Failed to create backup directory',
                error: `Could not create directory: ${backupDir}`
            };
        }
        console.log(`[BACKUP] Backup directory ready: ${backupDir}`);

        // Step 4: Copy file to backup location
        console.log(`[BACKUP] Copying ${sourceStats.size} bytes to backup...`);
        await fs.copyFile(sourceFilePath, backupFilePath);

        // Step 5: Verify backup file has content
        const backupStats = await fs.stat(backupFilePath);
        if (backupStats.size === 0) {
            console.error(`[BACKUP] ✗ CRITICAL: Backup file is EMPTY after copy (0 bytes)!`);
            return {
                success: false,
                message: 'Backup verification failed: backup file is empty',
                error: `Backup file created but is 0 bytes: ${backupFilePath}`,
                fileSize: 0
            };
        }

        if (backupStats.size !== sourceStats.size) {
            console.warn(`[BACKUP] ⚠ Size mismatch - Source: ${sourceStats.size}B, Backup: ${backupStats.size}B`);
        }

        console.log(`[BACKUP] ✓ Success: Backed up ${backupStats.size} bytes -> ${backupFilePath}`);
        return {
            success: true,
            message: `Backup created successfully: ${backupFilePath} (${backupStats.size} bytes)`,
            fileSize: backupStats.size,
            verified: true
        };
    } catch (error) {
        console.error(`[BACKUP] ✗ Error creating backup: ${error.message}`);
        return {
            success: false,
            message: 'Backup creation failed',
            error: error.message
        };
    }
};

const moveFile = async (sourceFilePath, destinationFilePath) => {
    try {
        // Ensure destination directory exists
        const destDir = path.dirname(destinationFilePath);
        const dirCreated = await ensureDirectoryExists(destDir);

        if (!dirCreated) {
            return {
                success: false,
                message: 'Failed to create destination directory',
                error: `Could not create directory: ${destDir}`
            };
        }

        // Move the file
        await fs.rename(sourceFilePath, destinationFilePath);

        console.log(`File moved: ${sourceFilePath} -> ${destinationFilePath}`);
        return {
            success: true,
            message: `File moved successfully: ${destinationFilePath}`
        };
    } catch (error) {
        console.error(`Error moving file from ${sourceFilePath} to ${destinationFilePath}:`, error.message);

        // If rename fails, try copy and delete
        try {
            await fs.copyFile(sourceFilePath, destinationFilePath);
            await fs.unlink(sourceFilePath);

            console.log(`File moved via copy+delete: ${sourceFilePath} -> ${destinationFilePath}`);
            return {
                success: true,
                message: `File moved successfully (via copy): ${destinationFilePath}`
            };
        } catch (copyError) {
            console.error(`Copy+delete also failed:`, copyError.message);
            return {
                success: false,
                message: 'File move failed',
                error: `Both rename and copy+delete failed: ${error.message}, ${copyError.message}`
            };
        }
    }
};

const validateAllPaths = async (config) => {
    const errors = [];
    const {
        sourcePath,
        destinationPath,
        backupPath,
        enableBackup,
        sourceCredentials,
        destinationCredentials,
        backupCredentials
    } = config;

    try {
        // Validate source path
        const sourceValid = await RemotePathValidator.validatePath(sourcePath, sourceCredentials);
        if (!sourceValid) {
            errors.push(`Source path validation failed: ${sourcePath}`);
        }

        // Validate destination path
        const destValid = await RemotePathValidator.validatePath(destinationPath, destinationCredentials);
        if (!destValid) {
            errors.push(`Destination path validation failed: ${destinationPath}`);
        }

        // Validate backup path if backup is enabled
        if (enableBackup && backupPath) {
            const backupValid = await RemotePathValidator.validatePath(backupPath, backupCredentials);
            if (!backupValid) {
                errors.push(`Backup path validation failed: ${backupPath}`);
            }
        }
    } catch (error) {
        errors.push(`Path validation error: ${error.message}`);
    }

    return {
        valid: errors.length === 0,
        errors
    };
};

const parseMxMessageDetailsForAudit = async (xmlContent) => {
    const parser = new xml2js.Parser({ explicitArray: false, trim: true, tagNameProcessors: [xml2js.processors.stripPrefix] });
    const result = await parser.parseStringPromise(xmlContent);

    let details = {
        messageType: 'UNKNOWN_MX',
        transferReference: null,
        senderAccount: null,
        receiverAccount: null,
        transferAmount: null,
        currency: null,
    };

    const appHdr = result?.DataPDU?.Body?.AppHdr || result?.AppHdr;
    const document = result?.DataPDU?.Body?.Document || result?.Document;

    let msgDefIdr = appHdr?.MsgDefIdr;
    if (!msgDefIdr && document?.GrpHdr?.MsgDefIdr) {
        msgDefIdr = document.GrpHdr.MsgDefIdr;
    }
    if (!msgDefIdr && document?.Document?.GrpHdr?.MsgDefIdr) {
        msgDefIdr = document.Document.GrpHdr.MsgDefIdr;
    }
    if (!msgDefIdr && result?.Document?.AppHdr?.MsgDefIdr) {
        msgDefIdr = result.Document.AppHdr.MsgDefIdr;
    }


    // Helper to get value or attribute
    const getVal = (obj, path, attr = null) => {
        let current = obj;
        const parts = path.split('.');
        for (const part of parts) {
            if (current && typeof current === 'object' && part in current) {
                current = current[part];
            } else {
                return null;
            }
        }
        if (attr && current && typeof current === 'object' && '$' in current && attr in current.$) {
            return current.$[attr];
        }
        if (!attr && current && typeof current === 'object' && '_' in current) {
            return current._;
        }
        return current;
    };

    if (msgDefIdr?.includes('pacs.008') || document?.FIToFICstmrCdtTrf) {
        details.messageType = 'pacs.008';
        const pmtInf = document.FIToFICstmrCdtTrf?.CdtTrfTxInf;
        if (pmtInf) {
            details.transferReference = getVal(pmtInf, 'PmtId.InstrId') || getVal(pmtInf, 'PmtId.EndToEndId');
            details.senderAccount = getVal(pmtInf, 'DbtrAcct.Id.IBAN') || getVal(pmtInf, 'DbtrAcct.Id.Othr.Id');
            details.receiverAccount = getVal(pmtInf, 'CdtrAcct.Id.IBAN') || getVal(pmtInf, 'CdtrAcct.Id.Othr.Id');
            details.transferAmount = getVal(pmtInf, 'IntrBkSttlmAmt') || getVal(pmtInf, 'IntrBkSttlmAmt._');
            details.currency = getVal(pmtInf, 'IntrBkSttlmAmt', 'Ccy');
        }
    } else if (msgDefIdr?.includes('pacs.009') || document?.FIToFICdtTrf) {
        details.messageType = 'pacs.009';
        const pmtInf = document.FIToFICdtTrf?.CdtTrfTxInf;
        if (pmtInf) {
            details.transferReference = getVal(pmtInf, 'PmtId.InstrId') || getVal(pmtInf, 'PmtId.TxId');
            details.senderAccount = getVal(pmtInf, 'InstgAgtAcct.Id.Othr.Id');
            details.receiverAccount = getVal(pmtInf, 'CdtrAgtAcct.Id.Othr.Id');
            details.transferAmount = getVal(pmtInf, 'IntrBkSttlmAmt') || getVal(pmtInf, 'IntrBkSttlmAmt._');
            details.currency = getVal(pmtInf, 'IntrBkSttlmAmt', 'Ccy');
        }
    } else if (msgDefIdr?.includes('camt.053') || document?.BkToCstmrStmt) {
        details.messageType = 'camt.053';
        const stmt = document.BkToCstmrStmt?.Stmt;
        if (stmt) {
            details.transferReference = getVal(stmt, 'Id');
            details.senderAccount = getVal(stmt, 'Acct.Id.IBAN') || getVal(stmt, 'Acct.Id.Othr.Id');
            details.receiverAccount = null; // Not directly applicable
            const balances = Array.isArray(stmt.Bal) ? stmt.Bal : (stmt.Bal ? [stmt.Bal] : []);
            const clbdBal = balances.find(b => getVal(b, 'Tp.CdOrPrtry.Cd') === 'CLBD');
            if (clbdBal) {
                details.transferAmount = getVal(clbdBal, 'Amt') || getVal(clbdBal, 'Amt._');
                details.currency = getVal(clbdBal, 'Amt', 'Ccy');
            }
        }
    }
    return details;
};


const parseMtMessageDetailsForAudit = (mtContent) => {
    let details = {
        messageType: 'UNKNOWN_MT',
        transferReference: null,
        senderAccount: null,
        receiverAccount: null,
        transferAmount: null,
        currency: null,
    };

    const getTagValue = (tag) => {
        const regex = new RegExp(`:${tag}:([\\s\\S]*?)(?=\\n:\\d{2}[A-Z]?:|\\n-}|$)`, 'm');
        const match = mtContent.match(regex);
        return match ? match[1].replace(/\r\n|\r|\n/g, ' ').trim() : null; // Replace newlines within value
    };

    const block2Match = mtContent.match(/\{2:([IO])(\d{3})/);
    if (block2Match && block2Match[2]) {
        const mtTypeNum = block2Match[2];
        if (mtTypeNum === '103') {
            details.messageType = 'MT103';
            details.transferReference = getTagValue('20');
            const orderingCust = getTagValue('50K') || getTagValue('50F');
            if (orderingCust) details.senderAccount = orderingCust.split(' ')[0].replace(/^\//, '');
            const beneficiary = getTagValue('59') || getTagValue('59F') || getTagValue('59'); // Tag 59 has no letter
            if (beneficiary) details.receiverAccount = beneficiary.split(' ')[0].replace(/^\//, '');
            const valAmt = getTagValue('32A');
            if (valAmt && valAmt.length >= 9) { // YYMMDDCCYAMOUNT
                details.currency = valAmt.substring(6, 9);
                details.transferAmount = valAmt.substring(9).replace(',', '.');
            }
        } else if (mtTypeNum === '202') {
            details.messageType = 'MT202';
            details.transferReference = getTagValue('20');
            // For MT202, sender/receiver are typically institutions (BICs)
            details.senderAccount = getTagValue('52A') || getTagValue('52D');
            details.receiverAccount = getTagValue('58A') || getTagValue('58D');
            const valAmt = getTagValue('32A');
            if (valAmt && valAmt.length >= 9) {
                details.currency = valAmt.substring(6, 9);
                details.transferAmount = valAmt.substring(9).replace(',', '.');
            }
        } else if (mtTypeNum === '940') {
            details.messageType = 'MT940';
            details.transferReference = getTagValue('20') || getTagValue('28C');
            details.senderAccount = getTagValue('25'); // Account for the statement
            details.receiverAccount = null; // Not a transfer in the same sense
            const closingBal = getTagValue('62F') || getTagValue('62M');
            if (closingBal && closingBal.length >= 10) { // C/D YYMMDD CCY AMOUNT
                details.currency = closingBal.substring(7, 10);
                details.transferAmount = closingBal.substring(10).replace(',', '.');
            }
        }
    }
    return details;
};

const getSwiftMessageInfo = async (filePath) => {
    const fileContent = await fs.readFile(filePath, 'utf8'); // Use async read
    const fileExtension = path.extname(filePath).toLowerCase();

    if (fileExtension === '.xml') {
        const mxDetails = await parseMxMessageDetailsForAudit(fileContent);
        return {
            type: 'XML',
            messageType: mxDetails.messageType,
            transferReference: mxDetails.transferReference,
            senderAccount: mxDetails.senderAccount,
            receiverAccount: mxDetails.receiverAccount,
            transferAmount: mxDetails.transferAmount,
            currency: mxDetails.currency,
        };
    } else if (fileExtension === '.txt' || fileExtension === '.mt' || fileExtension === '.swift') { // Common MT extensions
        const mtDetails = parseMtMessageDetailsForAudit(fileContent);
        return {
            type: 'TXT',
            messageType: mtDetails.messageType,
            transferReference: mtDetails.transferReference,
            senderAccount: mtDetails.senderAccount,
            receiverAccount: mtDetails.receiverAccount,
            transferAmount: mtDetails.transferAmount,
            currency: mtDetails.currency,
        };
    } else { // Fallback for unknown extensions, try content sniffing
        if (fileContent.trim().startsWith('<')) {
            const mxDetails = await parseMxMessageDetailsForAudit(fileContent);
            return {
                type: 'XML',
                messageType: mxDetails.messageType,
                transferReference: mxDetails.transferReference,
                senderAccount: mxDetails.senderAccount,
                receiverAccount: mxDetails.receiverAccount,
                transferAmount: mxDetails.transferAmount,
                currency: mxDetails.currency,
            };
        } else if (fileContent.includes('{1:') && fileContent.includes('{2:')) { // Basic MT check
            const mtDetails = parseMtMessageDetailsForAudit(fileContent);
            return {
                type: 'TXT', // Or 'MT'
                messageType: mtDetails.messageType,
                transferReference: mtDetails.transferReference,
                senderAccount: mtDetails.senderAccount,
                receiverAccount: mtDetails.receiverAccount,
                transferAmount: mtDetails.transferAmount,
                currency: mtDetails.currency,
            };
        }
    }

    // Fallback if type cannot be determined
    return {
        type: 'UNKNOWN',
        messageType: 'UNKNOWN',
        transferReference: null,
        senderAccount: null,
        receiverAccount: null,
        transferAmount: null,
        currency: null,
    };
};

// export const automatedFileTransferWithBackupAndAudit = async (config) => {
//     const {
//         sourcePath,
//         destinationPath,
//         backupPath = null,
//         enableBackup = false,
//         sourceCredentials = {},
//         destinationCredentials = {},
//         backupCredentials = {},
//         allowedExtensions = ['.xml', '.txt'],
//         transferReference = null,
//         senderAccount: senderAccountFromConfig, // Renamed to avoid conflict in auditEntry
//         receiverAccount: receiverAccountFromConfig // Renamed to avoid conflict in auditEntry
//     } = config;

//     const results = [];
//     let swiftMessageInfo = null; // Initialize with null or an object with default null properties

//     console.log(`Transfer Ref (config): ${transferReference}, Source: ${sourcePath}`);
//     console.log(`Dest: ${destinationPath}, Sender (config): ${senderAccountFromConfig}, Receiver (config): ${receiverAccountFromConfig}`);
//     if (enableBackup) console.log(`Backup: ${backupPath}`);

//     try {
//         // Step 1: Validate all paths
//         console.log('Step 1: Validating paths...');
// const configData = await getPrintersForInternalUse(pgConnectionConfig);

// const { printer_id, printerUrl, printer_model , printer_name} = configData;
//         const pathValidation = await validateAllPaths({
//             sourcePath,
//             destinationPath,
//             backupPath: enableBackup ? backupPath : null,
//             enableBackup,
//             sourceCredentials,
//             destinationCredentials,
//             backupCredentials
//         });

//         if (!pathValidation.valid) {
//             const errorMessage = `Path validation failed: ${pathValidation.errors.join(', ')}`;
//             console.error(errorMessage);
//             return {
//                 success: false,
//                 message: errorMessage,
//                 results: []
//             };
//         }

//         console.log('All paths validated successfully');

//         // Step 2: List files to transfer
//         console.log('Step 2: Listing files to transfer...');
//         const filesToTransfer = await listAllFilesInDirectory(sourcePath, allowedExtensions);

//         if (filesToTransfer.length === 0) {
//             const message = `No files found to transfer in: ${sourcePath}`;
//             console.log(message);
//             return {
//                 success: true,
//                 message,
//                 results: []
//             };
//         }

//         console.log(`Found ${filesToTransfer.length} files to transfer`);

//         // Step 3: Process each file
//         console.log('Step 3: Processing files...');
//         for (const fileName of filesToTransfer) {
//             const fileResult = {
//                 fileName,
//                 success: false,
//                 message: '',
//                 error: null,
//                 fileSize: 0,
//                 transferTime: null,
//                 backupCreated: false,
//                 auditLogged: false
//             };

//             // Track generated DB ids for the file (populated during processing)
//             let fileTransferId = null;

//             const startTime = new Date();

//             try {
//                 const sourceFilePath = path.join(sourcePath, fileName);
//                 const destinationFilePath = path.join(destinationPath, fileName);
//                 const backupFilePath = enableBackup ? path.join(backupPath, fileName) : null;
                
//                 try {
//                     swiftMessageInfo = await getSwiftMessageInfo(sourceFilePath);
//                 } catch (parseError) {
//                     console.warn(`Could not parse SWIFT message info for ${fileName}: ${parseError.message}. Using defaults for audit.`);
//                     swiftMessageInfo = { // Default structure if parsing fails
//                         transferReference: null, senderAccount: null, receiverAccount: null, transferAmount: null, currency: null
//                     };
//                 }



//                 console.log(`\nProcessing file: ${fileName}`);

//                 // Get file stats
//                 const fileStats = await getFileStats(sourceFilePath);
//                 fileResult.fileSize = fileStats.size;

//                 // Create backup first (if enabled)
//                 if (enableBackup && backupFilePath) {
//                     console.log(`Creating backup for: ${fileName}`);
//                     const backupResult = await createBackup(sourceFilePath, backupFilePath);

//                     if (!backupResult.success) {
//                         fileResult.error = `Backup failed: ${backupResult.error}`;
//                         fileResult.message = backupResult.message;
//                         console.error(`Backup failed for ${fileName}, skipping file`);
//                         results.push(fileResult);
//                         continue;
//                     }

//                     fileResult.backupCreated = true;
//                     console.log(`Backup created successfully for: ${fileName}`);
//                 }

//                 // Move the file
//                 console.log(`Moving file: ${fileName}`);
//                 const moveResult = await moveFile(sourceFilePath, destinationFilePath);

//                 if (!moveResult.success) {
//                     fileResult.error = `Move failed: ${moveResult.error}`;
//                     fileResult.message = moveResult.message;
//                     console.error(`Move failed for ${fileName}`);
//                     results.push(fileResult);
//                     continue;
//                 }

//                 const endTime = new Date();
//                 fileResult.transferTime = endTime - startTime;
//                 fileResult.success = true;
//                 fileResult.message = 'File transferred successfully';

//                 // Log to database
//                 console.log(`Logging audit entry for: ${fileName}`);
                
//                 const auditEntry = {
//                     sourcePath,
//                     sourcePathType: RemotePathValidator.determinePathType(sourcePath),
//                     destinationPath: destinationFilePath, // Use specific file path
//                     destinationPathType: RemotePathValidator.determinePathType(destinationPath),
//                     hasBackup: enableBackup,
//                     backupPath: enableBackup ? backupFilePath : null, // Use specific file path
//                     backupPathType: enableBackup && backupPath ? RemotePathValidator.determinePathType(backupPath) : null,
//                     createdAt: endTime.toISOString(),
//                     fileName,
//                     fileSize: fileResult.fileSize,
//                     transferAmount: swiftMessageInfo?.transferAmount !== null && swiftMessageInfo?.transferAmount !== undefined ? swiftMessageInfo.transferAmount : 0, // Default to 0 if not parsed
//                     transferReference: swiftMessageInfo?.transferReference || transferReference || `AUTOGEN_${Date.now()}`, // Use parsed, then config, then auto-generated
//                     senderAccount: swiftMessageInfo?.senderAccount || senderAccountFromConfig || 'N/A', // Prioritize parsed, then config, then N/A
//                     receiverAccount: swiftMessageInfo?.receiverAccount || receiverAccountFromConfig || 'N/A', // Prioritize parsed, then config, then N/A
//                     transferStatus: 'Success',
//                     transferErrorMessage: null,
//                     transferDurationMs: fileResult.transferTime
//                 };

//                 const auditResult = await insertFileTransferAndAuditLogIntoDb(auditEntry);

//                 if (auditResult && auditResult.wasSuccessful) {
//                     fileResult.auditLogged = true;
//                     fileTransferId = auditResult.fileTransferId || null;
//                     console.log(`Audit logged successfully for: ${fileName} (ID: ${fileTransferId})`);
//                 } else {
//                     console.warn(`Failed to log audit for ${fileName}:`, auditResult?.errorMessage);
//                 }

//                 console.log(`File ${fileName} processed successfully`);

//                 // Auto-printing (optional): generate printable advice and send to printer
//                 try {
//                                       const autoPrintEnabled = (process.env.MX_AUTO_PRINT || 'false').toLowerCase() === 'true';
//                     const printerUrl = configData.printerUrl || null;;

//                     // Only attempt for MX pacs.008 messages and when auto-printing is enabled and printer is configured
//                     const isMx = swiftMessageInfo && (swiftMessageInfo.messageType === 'pacs.008' || swiftMessageInfo.messageType === 'pacs.009' || swiftMessageInfo.messageType === 'camt.053');

//                     if (autoPrintEnabled && printerUrl && isMx) {
//                         try {
//                             console.log(`Auto-print enabled: generating printable for ${fileName}`);
//                             // Read the moved file content (destination)
//                             const mxXml = await fs.readFile(destinationFilePath, 'utf8');
//                             const { filePath: printablePath } = await generateMxPrintFile(mxXml, { outputDir: path.join(process.cwd(), 'tmp_printouts') });
//                             console.log(`Printable generated at ${printablePath}, sending to printer ${printerUrl}`);
//                             // Use initiatePrintJob which waits for completion by default
//                             const printResult = await initiatePrintJob({ printerUrl, filePath: printablePath, jobName: `MX Advice ${fileName}`, copies: 1, waitForCompletion: true });
//                             console.log(`Auto-print result for ${fileName}:`, printResult.status);
//                             fileResult.printed = true;
//                             fileResult.printJobId = printResult.jobId;

//                             // After successful printing, move backup from backup folder to prints destination folder
//                             if (fileResult.backupCreated && enableBackup && backupFilePath) {
//                                 try {
//                                     const printDestDir = path.join(process.cwd(), 'printed_backups'); // Prints destination folder
//                                     const printDestFilePath = path.join(printDestDir, fileName);

//                                     console.log(`Moving printed backup from ${backupFilePath} to ${printDestFilePath}`);
//                                     const moveBackupResult = await moveFile(backupFilePath, printDestFilePath);

//                                     if (moveBackupResult.success) {
//                                         console.log(`Backup moved to prints folder: ${printDestFilePath}`);
//                                         fileResult.backupMovedToPrints = true;
//                                         fileResult.printDestPath = printDestFilePath;
//                                     } else {
//                                         console.warn(`Failed to move backup to prints folder: ${moveBackupResult.error}`);
//                                         fileResult.backupMoveError = moveBackupResult.error;
//                                     }
//                                 } catch (backupMoveErr) {
//                                     console.warn(`Error moving backup to prints folder: ${backupMoveErr.message}`);
//                                     fileResult.backupMoveError = backupMoveErr.message;
//                                 }
//                             }
//                         } catch (printErr) {
//                             console.warn(`Auto-print failed for ${fileName}:`, printErr.message || printErr);
//                             fileResult.printError = printErr.message || String(printErr);
//                         }
//                     }
//                 } catch (autoErr) {
//                     console.warn('Auto-print check failed:', autoErr.message || autoErr);
//                 }

//                 // Save MX details to database for MX messages
//                 try {
//                     const isMxFile = fileName.toLowerCase().endsWith('.xml');
//                     if (isMxFile) {
//                         console.log(`Parsing and saving MX details for ${fileName}`);

//                         // Read the moved file content (destination)
//                         const mxXml = await fs.readFile(destinationFilePath, 'utf8');

//                         // Parse MX details
//                         const parsedDetails = await parseMxDetails(mxXml);

//                         if (parsedDetails) {
//                             // Build MX details object for database
//                             const mxDetailsForDb = buildMxDetailsForDb(
//                                 parsedDetails,
//                                 fileName,
//                                 destinationFilePath,
//                                 mxXml
//                             );

//                             // Insert into database
//                             const insertResult = await insertMxDetailsToDb(mxDetailsForDb);

//                             if (insertResult.wasSuccessful) {
//                                 console.log(`MX details saved to database for ${fileName} with ID: ${insertResult.data.mxId}`);
//                                 fileResult.mxDetailsSaved = true;
//                                 fileResult.mxDetailsId = insertResult.data.mxId;

//                                 // If auto-printing was successful, update the DB record to mark it as printed.
//                                 if (fileResult.printed) {
//                                     try {
//                                         console.log(`Updating print status for mx_id: ${insertResult.data.mxId}`);
//                                         const updateQuery = `
//                                             UPDATE TB_MX_DETAILS
//                                             SET is_printed = 'F',
//                                                 printed_at = CURRENT_TIMESTAMP,
//                                                 print_job_id = $1,
//                                                 print_attempt_count = print_attempt_count + 1
//                                             WHERE mx_id = $2
//                                             RETURNING mx_id;
//                                         `;
//                                         const updateResult = await pgConnectionConfig.query(updateQuery, [
//                                             fileResult.printJobId || null,
//                                             insertResult.data.mxId
//                                         ]);

//                                         if (updateResult.rowCount > 0) {
//                                             console.log(`Successfully marked mx_id ${insertResult.data.mxId} as printed.`);
//                                         } else {
//                                             console.warn(`Failed to update print status for mx_id ${insertResult.data.mxId}. Record not found?`);
//                                         }
//                                     } catch (updateErr) {
//                                         console.error(`Error updating print status for mx_id ${insertResult.data.mxId}:`, updateErr.message);
//                                         // Don't fail the whole process, just log the error.
//                                     }
//                                 }
//                                 // Insert a lightweight file reference linking the file name and transfer reference to the MX details
//                                 try {
//                                     const refInsertResult = await insertFileReferenceIntoDb({
//                                         fileName,
//                                         transferReference: auditEntry.transferReference || swiftMessageInfo?.transferReference || null,
//                                         mxId: insertResult.data.mxId
//                                     });

//                                     if (refInsertResult && refInsertResult.wasSuccessful) {
//                                         fileResult.fileReferenceSaved = true;
//                                         fileResult.fileRefId = refInsertResult.fileRefId;
//                                         console.log(`File reference saved for ${fileName} with id: ${refInsertResult.fileRefId}`);
//                                     } else {
//                                         console.warn(`Failed to save file reference for ${fileName}: ${refInsertResult?.errorMessage}`);
//                                     }
//                                 } catch (refErr) {
//                                     console.error(`Error saving file reference for ${fileName}:`, refErr.message || refErr);
//                                     fileResult.fileReferenceSaveError = refErr.message || String(refErr);
//                                 }

//                             } else {
//                                 console.warn(`Failed to save MX details for ${fileName}:`, insertResult.errorMessage);
//                                 fileResult.mxDetailsSaveError = insertResult.errorMessage;
//                             }
//                         } else {
//                             console.warn(`Could not parse MX details for ${fileName}`);
//                         }
//                     }
//                 } catch (mxErr) {
//                     console.warn(`MX details save failed for ${fileName}:`, mxErr.message || mxErr);
//                     fileResult.mxDetailsSaveError = mxErr.message || String(mxErr);
//                 }

//                 // If a backup was created earlier, record its metadata in the DB (after audit and MX details are known)
//                 if (enableBackup && fileResult.backupCreated && backupFilePath) {
//                     try {
//                         const backupInsertResult = await insertFileBackupIntoDb({
//                             fileName,
//                             originalPath: sourceFilePath,
//                             backupPath: backupFilePath,
//                             backupTime: new Date().toISOString(),
//                             fileSize: fileResult.fileSize,
//                             mxId: fileResult.mxDetailsId || null,
//                             fileTransferId: fileTransferId || null
//                         });

//                         if (backupInsertResult && backupInsertResult.wasSuccessful) {
//                             fileResult.backupLogged = true;
//                             fileResult.backupId = backupInsertResult.backupId;
//                             console.log(`Backup metadata saved to DB for ${fileName} with backup_id: ${backupInsertResult.backupId}`);
//                         } else {
//                             console.warn(`Failed to save backup metadata for ${fileName}: ${backupInsertResult?.errorMessage}`);
//                         }
//                     } catch (backupDbErr) {
//                         console.error(`Error saving backup metadata for ${fileName}:`, backupDbErr.message || backupDbErr);
//                     }
//                 }

//             } catch (error) {
//                 fileResult.error = error.message;
//                 fileResult.message = `Processing failed: ${error.message}`;
//                 console.error(`Error processing file ${fileName}:`, error.message);

//                 // Log failed transfer to database
//                 try {
//                     const failedAuditEntry = {
//                         sourcePath,
//                         sourcePathType: RemotePathValidator.determinePathType(sourcePath),
//                         destinationPath: destinationFilePath, // Use specific file path, even if move failed partway
//                         destinationPathType: RemotePathValidator.determinePathType(destinationPath),
//                         hasBackup: enableBackup,
//                         backupPath: enableBackup ? backupFilePath : null, // Use specific file path
//                         backupPathType: enableBackup && backupPath ? RemotePathValidator.determinePathType(backupPath) : null,
//                         createdAt: new Date().toISOString(),
//                         fileName,
//                         fileSize: fileResult.fileSize,
//                         transferAmount: swiftMessageInfo?.transferAmount !== null && swiftMessageInfo?.transferAmount !== undefined ? swiftMessageInfo.transferAmount : 0,
//                         transferReference: swiftMessageInfo?.transferReference || transferReference || `AUTOGEN_FAIL_${Date.now()}`,
//                         senderAccount: swiftMessageInfo?.senderAccount || senderAccountFromConfig || 'N/A', // Prioritize parsed, then config, then N/A
//                         receiverAccount: swiftMessageInfo?.receiverAccount || receiverAccountFromConfig || 'N/A', // Prioritize parsed, then config, then N/A
//                         transferStatus: 'Failed',
//                         transferErrorMessage: error.message,
//                         transferDurationMs: null
//                     };

//                     await insertFileTransferAndAuditLogIntoDb(failedAuditEntry);
//                 } catch (auditError) {
//                     console.error(`Failed to log error audit for ${fileName}:`, auditError.message);
//                 }
//             }

//             results.push(fileResult);
//         }

//         // Summary
//         const successCount = results.filter(r => r.success).length;
//         const failCount = results.length - successCount;

//         const summaryMessage = `Transfer completed - ${successCount} successful, ${failCount} failed out of ${results.length} files`;
//         console.log(`\n${summaryMessage}`);

//         return {
//             wasSuccessful: successCount > 0,
//             message: summaryMessage,
//         };

//     } catch (error) {
//         console.error('Critical error in file transfer process:', error.message);
//         return {
//             wasSuccessful: false,
//             message: `Critical error: ${error.message}`,
//         };
//     }
// };


export const automatedFileTransferWithBackupAndAudit = async (config) => {
    const {
        sourcePath,
        destinationPath,
        backupPath = null,
        enableBackup = false,
        sourceCredentials = {},
        destinationCredentials = {},
        backupCredentials = {},
        allowedExtensions = ['.xml', '.txt'],
        transferReference = null,
        senderAccount: senderAccountFromConfig, // Renamed to avoid conflict in auditEntry
        receiverAccount: receiverAccountFromConfig // Renamed to avoid conflict in auditEntry
    } = config;

    const results = [];
    let swiftMessageInfo = null; // Initialize with null or an object with default null properties

    console.log(`Transfer Ref (config): ${transferReference}, Source: ${sourcePath}`);
    console.log(`Dest: ${destinationPath}, Sender (config): ${senderAccountFromConfig}, Receiver (config): ${receiverAccountFromConfig}`);
    if (enableBackup) console.log(`Backup: ${backupPath}`);

    try {
        // Step 1: Validate all paths
        console.log('Step 1: Validating paths...');
const configData = await getPrintersForInternalUse(pgConnectionConfig);

const { printer_id, printerUrl, printer_model , printer_name} = configData;
        const pathValidation = await validateAllPaths({
            sourcePath,
            destinationPath,
            backupPath: enableBackup ? backupPath : null,
            enableBackup,
            sourceCredentials,
            destinationCredentials,
            backupCredentials
        });

        if (!pathValidation.valid) {
            const errorMessage = `Path validation failed: ${pathValidation.errors.join(', ')}`;
            console.error(errorMessage);
            return {
                success: false,
                message: errorMessage,
                results: []
            };
        }

        console.log('All paths validated successfully');

        // Step 2: List files to transfer
        console.log('Step 2: Listing files to transfer...');
        const filesToTransfer = await listAllFilesInDirectory(sourcePath, allowedExtensions);

        if (filesToTransfer.length === 0) {
            const message = `No files found to transfer in: ${sourcePath}`;
            console.log(message);
            return {
                success: true,
                message,
                results: []
            };
        }

        console.log(`Found ${filesToTransfer.length} files to transfer`);

        // Step 3: Process each file
        console.log('Step 3: Processing files...');
        for (const fileName of filesToTransfer) {
            const fileResult = {
                fileName,
                success: false,
                message: '',
                error: null,
                fileSize: 0,
                transferTime: null,
                backupCreated: false,
                auditLogged: false
            };

            // Track generated DB ids for the file (populated during processing)
            let fileTransferId = null;

            const startTime = new Date();

            try {
                const sourceFilePath = path.join(sourcePath, fileName);
                const destinationFilePath = path.join(destinationPath, fileName);
                const backupFilePath = enableBackup ? path.join(backupPath, fileName) : null;
                
                try {
                    swiftMessageInfo = await getSwiftMessageInfo(sourceFilePath);
                } catch (parseError) {
                    console.warn(`Could not parse SWIFT message info for ${fileName}: ${parseError.message}. Using defaults for audit.`);
                    swiftMessageInfo = { // Default structure if parsing fails
                        transferReference: null, senderAccount: null, receiverAccount: null, transferAmount: null, currency: null
                    };
                }



                console.log(`\nProcessing file: ${fileName}`);

                // Get file stats
                const fileStats = await getFileStats(sourceFilePath);
                fileResult.fileSize = fileStats.size;

                // Create backup first (if enabled)
                if (enableBackup && backupFilePath) {
                    console.log(`Creating backup for: ${fileName}`);
                    const backupResult = await createBackup(sourceFilePath, backupFilePath);

                    if (!backupResult.success) {
                        fileResult.error = `Backup failed: ${backupResult.error}`;
                        fileResult.message = backupResult.message;
                        console.error(`Backup failed for ${fileName}, skipping file`);
                        results.push(fileResult);
                        continue;
                    }

                    fileResult.backupCreated = true;
                    console.log(`Backup created successfully for: ${fileName}`);
                }

                // Move the file
                console.log(`Moving file: ${fileName}`);
                const moveResult = await moveFile(sourceFilePath, destinationFilePath);

                if (!moveResult.success) {
                    fileResult.error = `Move failed: ${moveResult.error}`;
                    fileResult.message = moveResult.message;
                    console.error(`Move failed for ${fileName}`);
                    results.push(fileResult);
                    continue;
                }

                const endTime = new Date();
                fileResult.transferTime = endTime - startTime;
                fileResult.success = true;
                fileResult.message = 'File transferred successfully';

                // Log to database
                console.log(`Logging audit entry for: ${fileName}`);
                
                const auditEntry = {
                    sourcePath,
                    sourcePathType: RemotePathValidator.determinePathType(sourcePath),
                    destinationPath: destinationFilePath, // Use specific file path
                    destinationPathType: RemotePathValidator.determinePathType(destinationPath),
                    hasBackup: enableBackup,
                    backupPath: enableBackup ? backupFilePath : null, // Use specific file path
                    backupPathType: enableBackup && backupPath ? RemotePathValidator.determinePathType(backupPath) : null,
                    createdAt: endTime.toISOString(),
                    fileName,
                    fileSize: fileResult.fileSize,
                    transferAmount: swiftMessageInfo?.transferAmount !== null && swiftMessageInfo?.transferAmount !== undefined ? swiftMessageInfo.transferAmount : 0, // Default to 0 if not parsed
                    transferReference: swiftMessageInfo?.transferReference || transferReference || `AUTOGEN_${Date.now()}`, // Use parsed, then config, then auto-generated
                    senderAccount: swiftMessageInfo?.senderAccount || senderAccountFromConfig || 'N/A', // Prioritize parsed, then config, then N/A
                    receiverAccount: swiftMessageInfo?.receiverAccount || receiverAccountFromConfig || 'N/A', // Prioritize parsed, then config, then N/A
                    transferStatus: 'Success',
                    transferErrorMessage: null,
                    transferDurationMs: fileResult.transferTime
                };

                const auditResult = await insertFileTransferAndAuditLogIntoDb(auditEntry);

                if (auditResult && auditResult.wasSuccessful) {
                    fileResult.auditLogged = true;
                    fileTransferId = auditResult.fileTransferId || null;
                    console.log(`Audit logged successfully for: ${fileName} (ID: ${fileTransferId})`);
                } else {
                    console.warn(`Failed to log audit for ${fileName}:`, auditResult?.errorMessage);
                }

                console.log(`File ${fileName} processed successfully`);

                // Auto-printing (optional): generate printable advice and send to printer
                try {
                                      const autoPrintEnabled = (process.env.MX_AUTO_PRINT || 'false').toLowerCase() === 'true';
                    const printerUrl = configData.printerUrl || null;

                    // Only attempt for MX pacs.008 messages and when auto-printing is enabled and printer is configured
                    const isMx = swiftMessageInfo && (swiftMessageInfo.messageType === 'pacs.008' || swiftMessageInfo.messageType === 'pacs.009' || swiftMessageInfo.messageType === 'camt.053');

                    if (autoPrintEnabled && printerUrl && isMx) {
                        try {
                            console.log(`Auto-print enabled: generating printable for ${fileName}`);
                            // Read the moved file content (destination)
                            const mxXml = await fs.readFile(destinationFilePath, 'utf8');
                            const { filePath: printablePath } = await generateMxPrintFile(mxXml, { outputDir: path.join(process.cwd(), 'tmp_printouts') });
                            console.log(`Printable generated at ${printablePath}, sending to printer ${printerUrl}`);
                            // Use initiatePrintJob which waits for completion by default
                            const printResult = await initiatePrintJob({ printerUrl, filePath: printablePath, jobName: `MX Advice ${fileName}`, copies: 1, waitForCompletion: true });
                            console.log(`Auto-print result for ${fileName}:`, printResult.status);
                            fileResult.printed = true;
                            fileResult.printJobId = printResult.jobId;

                            // After successful printing, move backup from backup folder to prints destination folder
                            if (fileResult.backupCreated && enableBackup && backupFilePath) {
                                try {
                                    const printDestDir = path.join(process.cwd(), 'printed_backups'); // Prints destination folder
                                    const printDestFilePath = path.join(printDestDir, fileName);

                                    console.log(`Moving printed backup from ${backupFilePath} to ${printDestFilePath}`);
                                    const moveBackupResult = await moveFile(backupFilePath, printDestFilePath);

                                    if (moveBackupResult.success) {
                                        console.log(`Backup moved to prints folder: ${printDestFilePath}`);
                                        fileResult.backupMovedToPrints = true;
                                        fileResult.printDestPath = printDestFilePath;
                                    } else {
                                        console.warn(`Failed to move backup to prints folder: ${moveBackupResult.error}`);
                                        fileResult.backupMoveError = moveBackupResult.error;
                                    }
                                } catch (backupMoveErr) {
                                    console.warn(`Error moving backup to prints folder: ${backupMoveErr.message}`);
                                    fileResult.backupMoveError = backupMoveErr.message;
                                }
                            }
                        } catch (printErr) {
                            console.warn(`Auto-print failed for ${fileName}:`, printErr.message || printErr);
                            fileResult.printError = printErr.message || String(printErr);
                        }
                    }
                } catch (autoErr) {
                    console.warn('Auto-print check failed:', autoErr.message || autoErr);
                }

                // Save MX details to database for MX messages
                try {
                    const isMxFile = fileName.toLowerCase().endsWith('.xml');
                    if (isMxFile) {
                        console.log(`Parsing and saving MX details for ${fileName}`);

                        // Read the moved file content (destination)
                        const mxXml = await fs.readFile(destinationFilePath, 'utf8');

                        // Parse MX details
                        const parsedDetails = await parseMxDetails(mxXml);

                        if (parsedDetails) {
                            // Build MX details object for database
                            const mxDetailsForDb = buildMxDetailsForDb(
                                parsedDetails,
                                fileName,
                                destinationFilePath,
                                mxXml
                            );

                            // Insert into database
                            const insertResult = await insertMxDetailsToDb(mxDetailsForDb);

                            if (insertResult.wasSuccessful) {
                                console.log(`MX details saved to database for ${fileName} with ID: ${insertResult.data.mxId}`);
                                fileResult.mxDetailsSaved = true;
                                fileResult.mxDetailsId = insertResult.data.mxId;

                                // If auto-printing was successful, update the DB record to mark it as printed.
                                if (fileResult.printed) {
                                    try {
                                        console.log(`Updating print status for mx_id: ${insertResult.data.mxId}`);
                                        const updateQuery = `
                                            UPDATE TB_MX_DETAILS
                                            SET is_printed = 'F',
                                                printed_at = CURRENT_TIMESTAMP,
                                                print_job_id = $1,
                                                print_attempt_count = print_attempt_count + 1
                                            WHERE mx_id = $2
                                            RETURNING mx_id;
                                        `;
                                        const updateResult = await pgConnectionConfig.query(updateQuery, [
                                            fileResult.printJobId || null,
                                            insertResult.data.mxId
                                        ]);

                                        if (updateResult.rowCount > 0) {
                                            console.log(`Successfully marked mx_id ${insertResult.data.mxId} as printed.`);
                                        } else {
                                            console.warn(`Failed to update print status for mx_id ${insertResult.data.mxId}. Record not found?`);
                                        }
                                    } catch (updateErr) {
                                        console.error(`Error updating print status for mx_id ${insertResult.data.mxId}:`, updateErr.message);
                                        // Don't fail the whole process, just log the error.
                                    }
                                }
                                // Insert a lightweight file reference linking the file name and transfer reference to the MX details
                                try {
                                    const refInsertResult = await insertFileReferenceIntoDb({
                                        fileName,
                                        transferReference: auditEntry.transferReference || swiftMessageInfo?.transferReference || null,
                                        mxId: insertResult.data.mxId
                                    });

                                    if (refInsertResult && refInsertResult.wasSuccessful) {
                                        fileResult.fileReferenceSaved = true;
                                        fileResult.fileRefId = refInsertResult.fileRefId;
                                        console.log(`File reference saved for ${fileName} with id: ${refInsertResult.fileRefId}`);
                                    } else {
                                        console.warn(`Failed to save file reference for ${fileName}: ${refInsertResult?.errorMessage}`);
                                    }
                                } catch (refErr) {
                                    console.error(`Error saving file reference for ${fileName}:`, refErr.message || refErr);
                                    fileResult.fileReferenceSaveError = refErr.message || String(refErr);
                                }

                            } else {
                                console.warn(`Failed to save MX details for ${fileName}:`, insertResult.errorMessage);
                                fileResult.mxDetailsSaveError = insertResult.errorMessage;
                            }
                        } else {
                            console.warn(`Could not parse MX details for ${fileName}`);
                        }
                    }
                } catch (mxErr) {
                    console.warn(`MX details save failed for ${fileName}:`, mxErr.message || mxErr);
                    fileResult.mxDetailsSaveError = mxErr.message || String(mxErr);
                }

                // If a backup was created earlier, record its metadata in the DB (after audit and MX details are known)
                if (enableBackup && fileResult.backupCreated && backupFilePath) {
                    try {
                        const backupInsertResult = await insertFileBackupIntoDb({
                            fileName,
                            originalPath: sourceFilePath,
                            backupPath: backupFilePath,
                            backupTime: new Date().toISOString(),
                            fileSize: fileResult.fileSize,
                            mxId: fileResult.mxDetailsId || null,
                            fileTransferId: fileTransferId || null
                        });

                        if (backupInsertResult && backupInsertResult.wasSuccessful) {
                            fileResult.backupLogged = true;
                            fileResult.backupId = backupInsertResult.backupId;
                            console.log(`Backup metadata saved to DB for ${fileName} with backup_id: ${backupInsertResult.backupId}`);
                        } else {
                            console.warn(`Failed to save backup metadata for ${fileName}: ${backupInsertResult?.errorMessage}`);
                        }
                    } catch (backupDbErr) {
                        console.error(`Error saving backup metadata for ${fileName}:`, backupDbErr.message || backupDbErr);
                    }
                }

            } catch (error) {
                fileResult.error = error.message;
                fileResult.message = `Processing failed: ${error.message}`;
                console.error(`Error processing file ${fileName}:`, error.message);

                // Log failed transfer to database
                try {
                    const failedAuditEntry = {
                        sourcePath,
                        sourcePathType: RemotePathValidator.determinePathType(sourcePath),
                        destinationPath: destinationFilePath, // Use specific file path, even if move failed partway
                        destinationPathType: RemotePathValidator.determinePathType(destinationPath),
                        hasBackup: enableBackup,
                        backupPath: enableBackup ? backupFilePath : null, // Use specific file path
                        backupPathType: enableBackup && backupPath ? RemotePathValidator.determinePathType(backupPath) : null,
                        createdAt: new Date().toISOString(),
                        fileName,
                        fileSize: fileResult.fileSize,
                        transferAmount: swiftMessageInfo?.transferAmount !== null && swiftMessageInfo?.transferAmount !== undefined ? swiftMessageInfo.transferAmount : 0,
                        transferReference: swiftMessageInfo?.transferReference || transferReference || `AUTOGEN_FAIL_${Date.now()}`,
                        senderAccount: swiftMessageInfo?.senderAccount || senderAccountFromConfig || 'N/A', // Prioritize parsed, then config, then N/A
                        receiverAccount: swiftMessageInfo?.receiverAccount || receiverAccountFromConfig || 'N/A', // Prioritize parsed, then config, then N/A
                        transferStatus: 'Failed',
                        transferErrorMessage: error.message,
                        transferDurationMs: null
                    };

                    await insertFileTransferAndAuditLogIntoDb(failedAuditEntry);
                } catch (auditError) {
                    console.error(`Failed to log error audit for ${fileName}:`, auditError.message);
                }
            }

            results.push(fileResult);
        }

        // Summary
        const successCount = results.filter(r => r.success).length;
        const failCount = results.length - successCount;

        const summaryMessage = `Transfer completed - ${successCount} successful, ${failCount} failed out of ${results.length} files`;
        console.log(`\n${summaryMessage}`);

        return {
            wasSuccessful: successCount > 0,
            message: summaryMessage,
        };

    } catch (error) {
        console.error('Critical error in file transfer process:', error.message);
        return {
            wasSuccessful: false,
            message: `Critical error: ${error.message}`,
        };
    }
};
export const simpleFileTransfer = async (sourcePath, destinationPath, options = {}) => {
    return await automatedFileTransferWithBackupAndAudit({
        sourcePath,
        destinationPath,
        enableBackup: false,
        allowedExtensions: options.allowedExtensions || ['.xml', '.txt'],
        sourceCredentials: options.sourcePathCredentials || {},
        destinationCredentials: options.destinationPathCredentials || {},

    });
};

export const fileTransferWithBackup = async (sourcePath, destinationPath, backupPath, options = {}) => {
    return await automatedFileTransferWithBackupAndAudit({
        sourcePath,
        destinationPath,
        backupPath,
        enableBackup: true,
        allowedExtensions: options.allowedExtensions || ['.xml', '.txt'],
        sourceCredentials: options.sourcePathCredentials || {},
        destinationCredentials: options.destinationPathCredentials || {},
        backupCredentials: options.backupPathCredentials || {},
    });
};

// Export the original function name for backward compatibility
export const automatedFileTransferAndAuditLog = automatedFileTransferWithBackupAndAudit;