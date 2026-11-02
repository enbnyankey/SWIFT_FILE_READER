import { pgConnectionConfig } from './pgConnectionConfig.js'

export const insertSwiftConversionIntoDb = async (swiftConversionData) => {
    try {
        const {
            convertedFrom, convertedTo, originalFileName, convertedFileName, originalSwiftMessage, uniqueIdentifier,
            convertedSwiftMessage, conversionStatus, errorMessage, createdAt, originalFilePath, destinationPath
        } = swiftConversionData;

        const missingFields = [];

        // Fields that should always have a value (even if 'Unknown' or a placeholder)
        if (!convertedFrom) missingFields.push('convertedFrom');
        if (!convertedTo) missingFields.push('convertedTo'); // For failures, this might be 'Unknown' or 'N/A', which are truthy.
        if (!originalFileName) missingFields.push('originalFileName');
        // originalSwiftMessage can be an empty string if the file is empty.
        // A TEXT column in DB can store an empty string. Check for null/undefined if truly mandatory.
        if (originalSwiftMessage === null || originalSwiftMessage === undefined) missingFields.push('originalSwiftMessage');
        if (!conversionStatus) missingFields.push('conversionStatus'); // This should always be 'success' or 'failed'
        if (!createdAt) missingFields.push('createdAt');
        if (!originalFilePath) missingFields.push('originalFilePath');
        if (!destinationPath) missingFields.push('destinationPath'); // This should be the processed path for failures
        if (!uniqueIdentifier) missingFields.push('uniqueIdentifier'); // Expecting this to be non-null now from converters/job

        if (conversionStatus === 'success') {
            if (!convertedFileName) missingFields.push('convertedFileName (for success)'); // For success, this should be a non-empty string
            if (!convertedSwiftMessage) missingFields.push('convertedSwiftMessage (for success)'); // For success, this should be non-null
        } else if (conversionStatus === 'failed') {
            if (!errorMessage) missingFields.push('errorMessage (for failed)'); // For failure, an error message is expected
            // For 'failed' status:
            // - convertedFileName is expected to be '' (empty string) or null.
            // - convertedSwiftMessage is expected to be null.
            // These are acceptable for 'failed' status and are not added to missingFields here.
        } else {
            missingFields.push(`Invalid conversionStatus: ${conversionStatus}`);
        }

        if (missingFields.length > 0) {
            console.log(`[${new Date().toISOString()}] Validation failed for DB insert. Status: ${conversionStatus}, Error: ${errorMessage || 'N/A'}, Missing/Invalid: ${missingFields.join(', ')}`);
            return { errorMessage: `Missing required fields or invalid state: ${missingFields.join(', ')}` };
        }

        const query = `
            INSERT INTO TB_SWIFT_CONVERSIONS (
                CONVERTED_FROM, CONVERTED_TO, ORIGINAL_FILE_NAME, CONVERTED_FILE_NAME,
                UNIQUE_IDENTIFIER,ORIGINAL_SWIFT_MESSAGE, CONVERTED_SWIFT_MESSAGE,
                CONVERSION_STATUS, ERROR_MESSAGE, CREATED_AT, ORIGINAL_FILE_PATH, DESTINATION_FILE_PATH
                )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            RETURNING CONVERSION_ID;
        `;
        const values = [convertedFrom, convertedTo, originalFileName, convertedFileName, uniqueIdentifier,
            originalSwiftMessage, convertedSwiftMessage, conversionStatus, errorMessage, createdAt, originalFilePath, destinationPath
        ];
        const result = await pgConnectionConfig.query(query, values);

        if (result.rowCount > 0) {
            return { success: true, message: 'New Swift conversion added successfully', conversionId: result.rows[0].conversion_id };
        } else {
            return { success: false, errorMessage: 'Failed to add new Swift conversion' };
        }
    } catch (error) {
        console.error('Error adding new Swift conversion:', error);
        return { success: false, errorMessage: 'Encountered an error while adding new Swift conversion' };
    }
};

export const insertAuditLogIntoDb = async (auditLogData) => {
    try {
        const { conversionId, logType, logReason, createdAt, fileName, filePath } = auditLogData;
        console.log('fileName:', fileName)
        if (!conversionId || !logType || !logReason || !createdAt || !fileName || !filePath) {
            const missingFields = [];
            if (!conversionId) missingFields.push('conversionId');
            if (!logType) missingFields.push('logType');
            if (!logReason) missingFields.push('logReason');
            if (!createdAt) missingFields.push('createdAt');
            if (!fileName) missingFields.push('fileName');
            if (!filePath) missingFields.push('filePath');
            return { errorMessage: `Missing required fields: ${missingFields.join(', ')}` }
        }

        const query = `
            INSERT INTO TB_SWIFT_AUDIT_LOGS (
            CONVERSION_ID, LOG_TYPE, LOG_REASON, CREATED_AT,FILE_NAME, FILE_PATH
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *;
        `;
        const values = [conversionId, logType, logReason, createdAt, fileName, filePath];
        const result = await pgConnectionConfig.query(query, values);

        if (result.rowCount > 0) {
            return { success: true, message: 'New Swift Audit Log added successfully', auditLog: result.rows[0] };
        } else {
            return { success: false, errorMessage: 'Failed to add new Swift Audit Log' };
        }
    } catch (error) {
        console.error('Error adding new Swift Audit Log:', error);
        return { success: false, errorMessage: 'Encountered an error while adding new Swift Audit Log' };
    }
};

export const insertFileTransferAndAuditLogIntoDb = async (insertLogEntry) => {
    try {
        const { sourcePath,
            sourcePathType,
            destinationPath,
            destinationPathType,
            hasBackup,
            backupPath,
            backupPathType,
            createdAt,
            fileName,
            fileSize,
            transferAmount,
            transferReference,
            senderAccount,
            receiverAccount,
            transferStatus,
            transferErrorMessage,
        } = insertLogEntry;

        const missingFields = [];
        if (!sourcePath) missingFields.push('sourcePath');
        if (!sourcePathType) missingFields.push('sourcePathType');
        if (!destinationPath) missingFields.push('destinationPath');
        if (!destinationPathType) missingFields.push('destinationPathType');
        if (hasBackup && !backupPath) missingFields.push('backupPath');
        if (hasBackup && !backupPathType) missingFields.push('backupPathType');
        if (!createdAt) missingFields.push('createdAt');
        if (!fileName) missingFields.push('fileName');
        // Allow fileSize to be 0 (for empty files)
        if (fileSize === null || fileSize === undefined) missingFields.push('fileSize');
        // Allow transferAmount to be 0 or null if not applicable
        if (transferAmount === undefined) missingFields.push('transferAmount'); // Only undefined is truly missing
        if (!transferReference) missingFields.push('transferReference');
        if (!senderAccount) missingFields.push('senderAccount');
        if (!receiverAccount) missingFields.push('receiverAccount');
        if (!transferStatus) missingFields.push('transferStatus');
        if (missingFields.length > 0) {
            console.log(`[${new Date().toISOString()}] Validation failed for file transfer and audit log. Missing fields: ${missingFields.join(', ')}`);
            return { wasSuccessful: false, errorMessage: `Missing required fields: ${missingFields.join(', ')}` };
        }

        const insertQuery = `
            INSERT INTO TB_FILE_TRANSFER_AND_AUDIT_LOGS (
                SOURCE_PATH, SOURCE_PATH_TYPE, DESTINATION_PATH, DESTINATION_PATH_TYPE, HAS_BACKUP, BACKUP_PATH, BACKUP_PATH_TYPE,
                CREATED_AT, FILE_NAME, FILE_SIZE,TRANSFER_AMOUNT, TRANSFER_REFERENCE, SENDER_ACCOUNT, RECEIVER_ACCOUNT,
                TRANSFER_STATUS, TRANSFER_ERROR_MESSAGE
                )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
            RETURNING FILE_TRANSFER_ID;
        `;
        const values = [
            sourcePath, // Corrected: Was sourcePathType
            sourcePathType, // This is the actual sourcePathType
            destinationPath,
            destinationPathType,
            hasBackup,
            backupPath,
            backupPathType,
            createdAt,
            fileName,
            fileSize,
            transferAmount,
            transferReference,
            senderAccount,
            receiverAccount,
            transferStatus,
            transferErrorMessage
        ];
        const result = await pgConnectionConfig.query(insertQuery, values);
        if (result.rowCount > 0) {
            return { wasSuccessful: true, fileTransferId: result.rows[0].file_transfer_id, message: `New file transfer and audit log added successfully with ID: ${result.rows[0].file_transfer_id}` };
        } else {
            return { wasSuccessful: false, errorMessage: 'Failed to add new file transfer and audit log' };
        }
    } catch (error) {
        console.error('Error inserting file transfer and audit log into DB:', error);
        return { wasSuccessful: false, errorMessage: 'Encountered an error while inserting file transfer and audit log' };
    }
}

/**
 * Insert a lightweight file reference (file name + transfer reference) and optional link to MX details
 */
// export const insertFileReferenceIntoDb = async (fileRef) => {
//     try {
//         const { fileName, transferReference = null, mxId = null } = fileRef || {};
//         if (!fileName) return { wasSuccessful: false, errorMessage: 'fileName is required' };

//         const query = `
//             INSERT INTO TB_FILE_REFERENCES (file_name, transfer_reference, mx_id)
//             VALUES ($1, $2, $3)
//             RETURNING file_ref_id;
//         `;
//         const values = [fileName, transferReference, mxId];
//         const result = await pgConnectionConfig.query(query, values);
//         if (result.rowCount > 0) {
//             return { wasSuccessful: true, fileRefId: result.rows[0].file_ref_id };
//         } else {
//             return { wasSuccessful: false, errorMessage: 'Failed to add file reference' };
//         }
//     } catch (error) {
//         console.error('Error inserting file reference into DB:', error);
//         return { wasSuccessful: false, errorMessage: 'Encountered an error while inserting file reference' };
//     }
// };

export const insertFileReferenceIntoDb = async (fileRef) => {
    try {
        const { fileName, transferReference = null, mxId = null, mtId = null } = fileRef || {};
        if (!fileName) return { wasSuccessful: false, errorMessage: 'fileName is required' };

        const query = `
            INSERT INTO TB_FILE_REFERENCES (file_name, transfer_reference, mx_id, mt_id)
            VALUES ($1, $2, $3, $4)
            RETURNING file_ref_id;
        `;
        const values = [fileName, transferReference, mxId, mtId];
        const result = await pgConnectionConfig.query(query, values);
        if (result.rowCount > 0) {
            return { wasSuccessful: true, fileRefId: result.rows[0].file_ref_id };
        } else {
            return { wasSuccessful: false, errorMessage: 'Failed to add file reference' };
        }
    } catch (error) {
        console.error('Error inserting file reference into DB:', error);
        return { wasSuccessful: false, errorMessage: 'Encountered an error while inserting file reference' };
    }
};
/**
 * Insert a backup metadata row into the DB
 */
// export const insertFileBackupIntoDb = async (backup) => {
//     try {
//         const { fileName, originalPath = null, backupPath, backupTime = new Date().toISOString(), fileSize = null, mxId = null, fileTransferId = null } = backup || {};
//         if (!fileName || !backupPath) return { wasSuccessful: false, errorMessage: 'fileName and backupPath are required' };

//         const query = `
//             INSERT INTO TB_FILE_BACKUPS (file_name, original_path, backup_path, backup_time, file_size, mx_id, file_transfer_id)
//             VALUES ($1, $2, $3, $4, $5, $6, $7)
//             RETURNING backup_id;
//         `;
//         const values = [fileName, originalPath, backupPath, backupTime, fileSize, mxId, fileTransferId];
//         const result = await pgConnectionConfig.query(query, values);
//         if (result.rowCount > 0) {
//             return { wasSuccessful: true, backupId: result.rows[0].backup_id };
//         } else {
//             return { wasSuccessful: false, errorMessage: 'Failed to add file backup' };
//         }
//     } catch (error) {
//         console.error('Error inserting file backup into DB:', error);
//         return { wasSuccessful: false, errorMessage: 'Encountered an error while inserting file backup' };
//     }
// };


export const insertFileBackupIntoDb = async (backup) => {
    try {
        const { 
            fileName, 
            originalPath = null, 
            backupPath, 
            backupTime = new Date().toISOString(), 
            fileSize = null, 
            mxId = null,
            mtId = null,        // added
            fileTransferId = null 
        } = backup || {};

        if (!fileName || !backupPath) return { wasSuccessful: false, errorMessage: 'fileName and backupPath are required' };

        const query = `
            INSERT INTO TB_FILE_BACKUPS (file_name, original_path, backup_path, backup_time, file_size, mx_id, mt_id, file_transfer_id)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING backup_id;
        `;
        const values = [fileName, originalPath, backupPath, backupTime, fileSize, mxId, mtId, fileTransferId];
        const result = await pgConnectionConfig.query(query, values);
        if (result.rowCount > 0) {
            return { wasSuccessful: true, backupId: result.rows[0].backup_id };
        } else {
            return { wasSuccessful: false, errorMessage: 'Failed to add file backup' };
        }
    } catch (error) {
        console.error('Error inserting file backup into DB:', error);
        return { wasSuccessful: false, errorMessage: 'Encountered an error while inserting file backup' };
    }
};
/**
 * Insert a lightweight MT file reference (file name + transfer reference) and optional link to MT details
 */
export const insertMTFileReferenceIntoDb = async (fileRef) => {
    try {
        const { fileName, transferReference = null, mtId = null } = fileRef || {};
        console.log(`[insertMTFileReferenceIntoDb] Attempting to insert file reference:`, { fileName, transferReference, mtId });
        
        if (!fileName) {
            console.warn(`[insertMTFileReferenceIntoDb] Missing required field: fileName`);
            return { wasSuccessful: false, errorMessage: 'fileName is required' };
        }

        const query = `
            INSERT INTO TB_FILE_REFERENCES (file_name, transfer_reference, mt_id)
            VALUES ($1, $2, $3)
            RETURNING file_ref_id;
        `;
        const values = [fileName, transferReference, mtId];
        console.log(`[insertMTFileReferenceIntoDb] Executing query with values:`, values);
        
        const result = await pgConnectionConfig.query(query, values);
        console.log(`[insertMTFileReferenceIntoDb] Query result:`, result.rowCount, `rows affected`);
        
        if (result.rowCount > 0) {
            console.log(`[insertMTFileReferenceIntoDb] ✓ Successfully inserted file_ref_id:`, result.rows[0].file_ref_id);
            return { wasSuccessful: true, fileRefId: result.rows[0].file_ref_id };
        } else {
            console.warn(`[insertMTFileReferenceIntoDb] ✗ Insert returned 0 rows`);
            return { wasSuccessful: false, errorMessage: 'Failed to add MT file reference' };
        }
    } catch (error) {
        console.error('[insertMTFileReferenceIntoDb] ✗ Database error:', error.message);
        console.error('[insertMTFileReferenceIntoDb] Stack:', error.stack);
        return { wasSuccessful: false, errorMessage: `Database error: ${error.message}` };
    }
};

/**
 * Insert MT backup metadata row into the DB
 */
// export const  insertMTFileBackupIntoDb = async (backup) => {
//     try {
//         const { fileName, originalPath = null, backupPath, backupTime = new Date().toISOString(), fileSize = null, fileTransferId = null } = backup || {};
//         console.log(`[insertMTFileBackupIntoDb] Attempting to insert backup metadata:`, { fileName, originalPath, backupPath, fileSize, fileTransferId });
        
//         if (!fileName || !backupPath) {
//             console.warn(`[insertMTFileBackupIntoDb] Missing required fields: fileName=${fileName}, backupPath=${backupPath}`);
//             return { wasSuccessful: false, errorMessage: 'fileName and backupPath are required' };
//         }

//         const query = `
//             INSERT INTO TB_FILE_BACKUPS (file_name, original_path, backup_path, backup_time, file_size, file_transfer_id)
//             VALUES ($1, $2, $3, $4, $5, $6)
//             RETURNING backup_id;
//         `;
//         const values = [fileName, originalPath, backupPath, backupTime, fileSize, fileTransferId];
//         console.log(`[insertMTFileBackupIntoDb] Executing query with values:`, JSON.stringify(values, null, 2));
        
//         const result = await pgConnectionConfig.query(query, values);
//         console.log(`[insertMTFileBackupIntoDb] ✓ Query executed - ${result.rowCount} rows affected`);
        
//         if (result.rowCount > 0) {
//             console.log(`[insertMTFileBackupIntoDb] ✓✓✓ Successfully inserted backup_id:`, result.rows[0].backup_id);
//             return { wasSuccessful: true, backupId: result.rows[0].backup_id };
//         } else {
//             console.warn(`[insertMTFileBackupIntoDb] ✗ Insert returned 0 rows`);
//             return { wasSuccessful: false, errorMessage: 'Failed to add MT file backup' };
//         }
//     } catch (error) {
//         console.error('[insertMTFileBackupIntoDb] 🔴 Database error:', error.message);
//         console.error('[insertMTFileBackupIntoDb] Error code:', error.code);
//         console.error('[insertMTFileBackupIntoDb] Error detail:', error.detail);
//         console.error('[insertMTFileBackupIntoDb] Stack:', error.stack);
//         return { wasSuccessful: false, errorMessage: `Database error: ${error.message}` };
//     }
// };