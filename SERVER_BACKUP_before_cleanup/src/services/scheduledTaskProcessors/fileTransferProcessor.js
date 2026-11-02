import { automatedFileTransferWithBackupAndAudit } from '../fileTransferAndAudit/automatedFileTransferAndAuditLog.js';
import RemotePathValidator from '../../utilities/remotePathValidator.js'; // For path type determination if needed by audit

export const processFileTransferTask = async (taskConfig) => {
    const {
        schedule_id, config_name,
        source_path, destination_path, backup_path,
        allowed_extensions,
        source_path_credentials, destination_path_credentials, backup_path_credentials,
        source_path_type, destination_path_type, backup_path_type // Added path types
    } = taskConfig;

    console.log(`[FILE_TRANSFER_TASK ${schedule_id} - ${config_name}] Started. Source: ${source_path} -> Dest: ${destination_path}`);

    try {
        const transferServiceConfig = {
            sourcePath: source_path,
            sourcePathType: source_path_type, // Pass type for validation if automated service needs it
            destinationPath: destination_path,
            destinationPathType: destination_path_type,
            backupPath: backup_path, // Can be null
            backupPathType: backup_path_type,
            enableBackup: !!backup_path,
            allowedExtensions: allowed_extensions ? allowed_extensions.split(',') : ['.xml', '.txt'], // Default if not in DB
            sourceCredentials: source_path_credentials || {}, // Pass empty object if null/undefined
            destinationCredentials: destination_path_credentials || {},
            backupCredentials: backup_path_credentials || {},
            // transferReference, senderAccount, receiverAccount can be added to taskConfig if needed for audit
        };

        // Validate paths before calling the transfer service
        if (!await RemotePathValidator.validatePath(source_path, source_path_credentials || {}, source_path_type)) {
            console.error(`[FILE_TRANSFER_TASK ${schedule_id}] Source path ${source_path} validation failed. Skipping.`);
            return;
        }
        if (!await RemotePathValidator.validatePath(destination_path, destination_path_credentials || {}, destination_path_type)) {
            console.error(`[FILE_TRANSFER_TASK ${schedule_id}] Destination path ${destination_path} validation failed. Skipping.`);
            return;
        }
        if (transferServiceConfig.enableBackup && transferServiceConfig.backupPath) {
            if (!await RemotePathValidator.validatePath(transferServiceConfig.backupPath, backup_path_credentials || {}, backup_path_type)) {
                console.warn(`[FILE_TRANSFER_TASK ${schedule_id}] Backup path ${transferServiceConfig.backupPath} validation failed. Backup may be skipped or fail.`);
                // Optionally, you could set enableBackup to false here or stop if backup is critical
                // transferServiceConfig.enableBackup = false; 
            }
        }


        const result = await automatedFileTransferWithBackupAndAudit(transferServiceConfig);

        if (result.wasSuccessful) {
            console.log(`[FILE_TRANSFER_TASK ${schedule_id} - ${config_name}] Completed successfully. Message: ${result.message}`);
        } else {
            console.error(`[FILE_TRANSFER_TASK ${schedule_id} - ${config_name}] Failed. Message: ${result.message}`);
        }
    } catch (error) {
        console.error(`[FILE_TRANSFER_TASK ${schedule_id} - ${config_name}] CRITICAL ERROR: ${error.message}`, error);
    }
};