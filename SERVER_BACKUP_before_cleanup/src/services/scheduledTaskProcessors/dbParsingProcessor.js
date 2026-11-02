import fs from 'fs/promises';
import path from 'path';
import RemotePathValidator from '../../utilities/remotePathValidator.js';
import { parseMx103ToDb } from '../parseMessagesInToDb/parseMx103ToDb.js';
import { parseMx202ToDb } from '../parseMessagesInToDb/parseMx202ToDb.js';
import { parseMx940ToDb } from '../parseMessagesInToDb/parseMx940ToDb.js';
import { parseMt103ToDb } from '../parseMessagesInToDb/parseMt103ToDb.js';
import { parseMt202ToDb } from '../parseMessagesInToDb/parseMt202ToDb.js';
import { parseMt940ToDb } from '../parseMessagesInToDb/parseMt940ToDb.js';
// Potentially add insertAuditLogIntoDb if you want a separate audit trail for parsing actions

const PROCESSED_DB_PARSED_SUBDIR = "parsedToDbArchive";

export const processParseToDbTask = async (taskConfig) => {
    const {
        schedule_id, config_name,
        source_path: sourceDir,
        allowed_extensions,
        source_path_credentials, // Decrypted by getActiveScheduledTasks
        source_path_type,        // Added path type
        // backup_path could be used as the archive base path if desired
        backup_path: userConfiguredArchiveBase, // This is taskConfig.backup_path
        backup_path_type, // Type for userConfiguredArchiveBase
        backup_path_credentials // Credentials for userConfiguredArchiveBase
    } = taskConfig;

    console.log(`[PARSE_TO_DB_TASK ${schedule_id} - ${config_name}] Started. Source: ${sourceDir}`);

    try {
        // Validate source path access
        if (!await RemotePathValidator.validatePath(sourceDir, source_path_credentials || {}, source_path_type)) {
            console.error(`[PARSE_TO_DB_TASK ${schedule_id}] Source directory ${sourceDir} validation failed. Skipping.`);
            return;
        }

        let archiveBaseForSystem = sourceDir; // Default to sourceDir if no backup_path is configured for archiving
        if (userConfiguredArchiveBase) {
            if (!await RemotePathValidator.validatePath(userConfiguredArchiveBase, backup_path_credentials || {}, backup_path_type)) {
                console.warn(`[PARSE_TO_DB_TASK ${schedule_id}] User-configured archive base path ${userConfiguredArchiveBase} (from backup_path) validation failed. Archiving will default to source directory.`);
            } else {
                archiveBaseForSystem = userConfiguredArchiveBase;
            }
        }

        // Determine archive path for original files
        const archiveDir = path.join(archiveBaseForSystem, PROCESSED_DB_PARSED_SUBDIR, `task_${schedule_id}_${config_name.replace(/\s+/g, '_')}`);
        await fs.mkdir(archiveDir, { recursive: true });

        const extensions = allowed_extensions ? allowed_extensions.split(',').map(ext => ext.toLowerCase()) : ['.xml', '.txt'];
        const files = (await fs.readdir(sourceDir)).filter(file =>
            extensions.some(ext => file.toLowerCase().endsWith(ext)) &&
            !file.toLowerCase().startsWith(PROCESSED_DB_PARSED_SUBDIR) // Avoid processing own archive
        );

        if (files.length === 0) {
            console.log(`[PARSE_TO_DB_TASK ${schedule_id}] No files with allowed extensions found in ${sourceDir}.`);
            return;
        }
        console.log(`[PARSE_TO_DB_TASK ${schedule_id}] Found ${files.length} file(s) to parse.`);

        for (const file of files) {
            const currentFilePath = path.join(sourceDir, file);
            const fileExt = path.extname(file).toLowerCase();
            let fileContent = null;

            try {
                console.log(`[PARSE_TO_DB_TASK ${schedule_id}] Parsing file: ${file}`);
                fileContent = await fs.readFile(currentFilePath, 'utf-8');
                let parseFunction;
                let messageTypeForLog = 'UNKNOWN';

                if (fileExt === '.xml') {
                    if (fileContent.includes('FIToFICstmrCdtTrf')) { parseFunction = parseMx103ToDb; messageTypeForLog = 'pacs.008';}
                    else if (fileContent.includes('FIToFICdtTrf')) { parseFunction = parseMx202ToDb; messageTypeForLog = 'pacs.009';}
                    else if (fileContent.includes('BkToCstmrStmt')) { parseFunction = parseMx940ToDb; messageTypeForLog = 'camt.053';}
                } else { // Assuming MT for .txt or other configured extensions
                    if (fileContent.includes('{2:O103') || fileContent.includes('{2:I103')) { parseFunction = parseMt103ToDb; messageTypeForLog = 'MT103';}
                    else if (fileContent.includes('{2:O202') || fileContent.includes('{2:I202')) { parseFunction = parseMt202ToDb; messageTypeForLog = 'MT202';}
                    else if (fileContent.includes('{2:O940') || fileContent.includes('{2:I940')) { parseFunction = parseMt940ToDb; messageTypeForLog = 'MT940';}
                }

                if (parseFunction) {
                    const result = await parseFunction(fileContent); // Pass raw XML/MT content
                    if (result.success) {
                        console.log(`[PARSE_TO_DB_TASK ${schedule_id}] Successfully parsed ${messageTypeForLog} from ${file} to DB. Record ID: ${result.mx103Id || result.mx202Id || result.mx940Id || result.mt103Id || result.mt202Id || result.mt940Id }`);
                        // Move to archive after successful parsing
                        const archivedFilePath = path.join(archiveDir, file);
                        await fs.rename(currentFilePath, archivedFilePath);
                        console.log(`[PARSE_TO_DB_TASK ${schedule_id}] Moved ${file} to ${archivedFilePath}`);
                    } else {
                        console.error(`[PARSE_TO_DB_TASK ${schedule_id}] Failed to parse ${file} to DB: ${result.error}. File NOT moved.`);
                        // Optionally, move to a specific error archive for this task
                    }
                } else {
                    console.warn(`[PARSE_TO_DB_TASK ${schedule_id}] No DB parser found for file ${file}. Skipping. File NOT moved.`);
                }
            } catch (fileProcessingError) {
                console.error(`[PARSE_TO_DB_TASK ${schedule_id}] Error processing file ${file} for DB parsing: ${fileProcessingError.message}`, fileProcessingError);
                // Decide if the file should be moved to an error directory
            }
        }
        console.log(`[PARSE_TO_DB_TASK ${schedule_id} - ${config_name}] Finished parsing batch.`);
    } catch (error) {
        console.error(`[PARSE_TO_DB_TASK ${schedule_id} - ${config_name}] CRITICAL ERROR: ${error.message}`, error);
    }
};