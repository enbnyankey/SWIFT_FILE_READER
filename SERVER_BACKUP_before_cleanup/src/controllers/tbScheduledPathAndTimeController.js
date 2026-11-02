import RemotePathValidator from "../utilities/remotePathValidator.js";
import { pgConnectionConfig } from "../utilities/pgConnectionConfig.js";
import fs from 'fs/promises';
import path from 'path';
import { encrypt, decrypt } from '../utilities/encryptionService.js';
import dotenv from 'dotenv';

dotenv.config();

// format human readable format to cron expresion - "sec min hour day month weekday"
const convertToCronExpression = (time) => {
    const [hours, minutes, seconds] = time.split(':').map(Number);
    return `${seconds || 0} ${minutes} ${hours} * * *`;
};

// Main function to add/update scheduled tasks. Expects an array of task configurations.
export const addNewDirectoryPathAndTime = async (req, res, pgConnection) => {
    // Expect req.body to be an array of task configurations
    const taskConfigs = req.body;

    if (!Array.isArray(taskConfigs) || taskConfigs.length === 0) {
        return res.status(400).json({ errorMessage: 'Request body must be a non-empty array of task configurations.' });
    }

    const results = [];
    const client = await pgConnection.connect(); // Use the passed connection or pool

    try {
        await client.query('BEGIN');

        for (const taskConfig of taskConfigs) {
            const {
                configName,
                serviceType,
                isActive = true,
                scheduledTimeTostart,
                scheduledTimeToEnd,
                scheduledTimeInterval,
                sourcePath: rawSourcePath,
                sourcePathType,
                sourcePathCredentials,
                destinationPath: rawDestinationPath,
                destinationPathType,
                destinationPathCredentials,
                backupPath: rawBackupPath,
                backupPathType,
                backupPathCredentials,
                allowedExtensions = '.xml,.txt' // Default if not provided
            } = taskConfig;

            const sourcePath = rawSourcePath?.trim();
            const destinationPath = rawDestinationPath?.trim() || null; // Allow null
            const backupPath = rawBackupPath?.trim() || null; // Allow null

            // --- Start Individual Task Validation ---
            if (!configName || typeof configName !== 'string' || configName.trim() === '') {
                results.push({ configName, success: false, error: 'Invalid or missing configName.' });
                continue;
            }
            const validServiceTypes = ['CONVERSION', 'FILE_TRANSFER', 'PARSE_TO_DB'];
            if (!serviceType || !validServiceTypes.includes(serviceType.toUpperCase())) {
                results.push({ configName, success: false, error: `Invalid serviceType. Must be one of: ${validServiceTypes.join(', ')}` });
                continue;
            }
            if (!sourcePath || typeof sourcePath !== 'string') {
                results.push({ configName, success: false, error: 'Invalid or missing sourcePath.' });
                continue;
            }
            if (serviceType.toUpperCase() !== 'PARSE_TO_DB' && (!destinationPath)) {
                results.push({ configName, success: false, error: `DestinationPath is required for service type ${serviceType}.` });
                continue;
            }

            const validPathTypes = ['LOCAL', 'NETWORK', 'SSH'];
            if (!sourcePathType || !validPathTypes.includes(sourcePathType.toUpperCase())) {
                results.push({ configName, success: false, error: `Invalid sourcePathType. Must be one of: ${validPathTypes.join(', ')}` });
                continue;
            }
            if (destinationPath && (!destinationPathType || !validPathTypes.includes(destinationPathType.toUpperCase()))) {
                results.push({ configName, success: false, error: `Invalid destinationPathType. Must be one of: ${validPathTypes.join(', ')}` });
                continue;
            }
            if (backupPath && (!backupPathType || !validPathTypes.includes(backupPathType.toUpperCase()))) {
                results.push({ configName, success: false, error: `Invalid backupPathType. Must be one of: ${validPathTypes.join(', ')}` });
                continue;
            }

            if (!scheduledTimeTostart || typeof scheduledTimeTostart !== 'string' || scheduledTimeTostart.trim() === '') {
                results.push({ configName, success: false, error: 'Invalid or missing scheduledTimeTostart.' });
                continue;
            }
            if (!scheduledTimeToEnd || typeof scheduledTimeToEnd !== 'string' || scheduledTimeToEnd.trim() === '') {
                results.push({ configName, success: false, error: 'Invalid or missing scheduledTimeToEnd.' });
                continue;
            }
            if (!scheduledTimeInterval || typeof scheduledTimeInterval !== 'string' || scheduledTimeInterval.trim() === '') {
                results.push({ configName, success: false, error: 'Invalid or missing scheduledTimeInterval.' });
                continue;
            }
            if (scheduledTimeToEnd <= scheduledTimeTostart) { // Simple time string comparison, might need robust parsing if format varies
                results.push({ configName, success: false, error: `Invalid schedule: start time (${scheduledTimeTostart}) must be before end time (${scheduledTimeToEnd}).` });
                continue;
            }
            // --- End Individual Task Validation ---

            // --- Prepare Credentials for Storage (Encrypt passwords) ---
            const encryptCredPassword = (creds) => {
                if (creds && creds.password) {
                    return { ...creds, password: encrypt(creds.password) };
                }
                return creds;
            };
            const finalSourceCredentials = sourcePathType.toUpperCase() !== 'LOCAL' ? encryptCredPassword(sourcePathCredentials) : null;
            const finalDestinationCredentials = destinationPath && destinationPathType.toUpperCase() !== 'LOCAL' ? encryptCredPassword(destinationPathCredentials) : null;
            const finalBackupCredentials = backupPath && backupPathType.toUpperCase() !== 'LOCAL' ? encryptCredPassword(backupPathCredentials) : null;

            // --- Permission Checks (using original credentials from taskConfig for validation) ---
            const getValidationCredentials = (type, pathCredsFromRequest, envPrefix) => {
                if (type && type.toUpperCase() !== 'LOCAL' && pathCredsFromRequest) return pathCredsFromRequest;
                if (type && type.toUpperCase() !== 'LOCAL') { // Fallback to .env
                    return {
                        username: process.env[`${envPrefix}_USERNAME`] || '', password: process.env[`${envPrefix}_PASSWORD`] || '',
                        domain: process.env[`${envPrefix}_DOMAIN`] || '', host: process.env[`${envPrefix}_HOST`] || '',
                        port: process.env[`${envPrefix}_PORT`] || 22,
                    };
                }
                return {};
            };

            try {
                const sourceValidationCreds = getValidationCredentials(sourcePathType, taskConfig.sourcePathCredentials, 'SOURCE_PATH');
                if (!await RemotePathValidator.validatePath(sourcePath, sourceValidationCreds)) {
                    throw new Error(`Permission denied or path not found for source: ${sourcePath}`);
                }
                if (destinationPath) {
                    const destValidationCreds = getValidationCredentials(destinationPathType, taskConfig.destinationPathCredentials, 'DESTINATION_PATH');
                    if (!await RemotePathValidator.validatePath(destinationPath, destValidationCreds)) {
                        throw new Error(`Permission denied or path not found for destination: ${destinationPath}`);
                    }
                }
                if (backupPath) {
                    const backupValidationCreds = getValidationCredentials(backupPathType, taskConfig.backupPathCredentials, 'BACKUP_PATH');
                    if (!await RemotePathValidator.validatePath(backupPath, backupValidationCreds)) {
                        throw new Error(`Permission denied or path not found for backup: ${backupPath}`);
                    }
                }
            } catch (validationError) {
                results.push({ configName, success: false, error: validationError.message });
                continue;
            }
            // --- End Permission Checks ---

            const nodeCronTimeToStart = convertToCronExpression(scheduledTimeTostart);
            const nodeCronTimeToEnd = convertToCronExpression(scheduledTimeToEnd);

            const query = `
                INSERT INTO TB_SCHEDULED_PATH_AND_TIME (
                    config_name, service_type, is_active,
                    time_to_start, node_cron_time_to_start,
                    time_to_end, node_cron_time_to_end,
                    time_interval,
                    source_path, source_path_type, source_path_credentials,
                    destination_path, destination_path_type, destination_path_credentials,
                    backup_path, backup_path_type, backup_path_credentials,
                    allowed_extensions
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
                ON CONFLICT (config_name) DO UPDATE SET
                    service_type = EXCLUDED.service_type,
                    is_active = EXCLUDED.is_active,
                    time_to_start = EXCLUDED.time_to_start,
                    node_cron_time_to_start = EXCLUDED.node_cron_time_to_start,
                    time_to_end = EXCLUDED.time_to_end,
                    node_cron_time_to_end = EXCLUDED.node_cron_time_to_end,
                    time_interval = EXCLUDED.time_interval,
                    source_path = EXCLUDED.source_path,
                    source_path_type = EXCLUDED.source_path_type,
                    source_path_credentials = EXCLUDED.source_path_credentials,
                    destination_path = EXCLUDED.destination_path,
                    destination_path_type = EXCLUDED.destination_path_type,
                    destination_path_credentials = EXCLUDED.destination_path_credentials,
                    backup_path = EXCLUDED.backup_path,
                    backup_path_type = EXCLUDED.backup_path_type,
                    backup_path_credentials = EXCLUDED.backup_path_credentials,
                    allowed_extensions = EXCLUDED.allowed_extensions,
                    updated_at = NOW()
                RETURNING schedule_id;
            `;
            const values = [
                configName.trim(), serviceType.toUpperCase(), isActive,
                scheduledTimeTostart.trim(), nodeCronTimeToStart,
                scheduledTimeToEnd.trim(), nodeCronTimeToEnd,
                scheduledTimeInterval.trim(),
                sourcePath, sourcePathType.toUpperCase(), finalSourceCredentials ? JSON.stringify(finalSourceCredentials) : null,
                destinationPath, destinationPath ? destinationPathType.toUpperCase() : null, finalDestinationCredentials ? JSON.stringify(finalDestinationCredentials) : null,
                backupPath, backupPath ? backupPathType.toUpperCase() : null, finalBackupCredentials ? JSON.stringify(finalBackupCredentials) : null,
                allowedExtensions
            ];

            try {
                const dbResult = await client.query(query, values);
                if (dbResult.rowCount > 0) {
                    results.push({ configName, success: true, scheduleId: dbResult.rows[0].schedule_id, message: `Task '${configName}' saved successfully.` });
                } else {
                    // This case should ideally not happen with ON CONFLICT...DO UPDATE RETURNING
                    results.push({ configName, success: false, error: 'Failed to save task configuration (no rows returned).' });
                }
            } catch (dbError) {
                results.push({ configName, success: false, error: `Database error for task '${configName}': ${dbError.message}` });
            }
        }

        await client.query('COMMIT');
        return res.status(200).json({
            message: 'Batch schedule processing complete.',
            results: results
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error processing batch of scheduled tasks:', error);
        return res.status(500).json({ 
            errorMessage: 'Encountered an error while processing scheduled tasks.',
            details: error.message
        });
    } finally {
        client.release();
    }
};

export const getAllDirectoryPathsAndTime = async (req, res, pgConnection) => {
    try {
        const query = `
            SELECT 
                schedule_id, config_name, service_type, is_active,
                time_to_start, node_cron_time_to_start,
                time_to_end, node_cron_time_to_end,
                time_interval, 
                source_path, source_path_type, source_path_credentials,
                destination_path, destination_path_type, destination_path_credentials,
                backup_path, backup_path_type, backup_path_credentials, 
                allowed_extensions, created_at, updated_at
            FROM TB_SCHEDULED_PATH_AND_TIME
            ORDER BY schedule_id DESC
        `;
        const dbResult = await pgConnection.query(query);

        if (dbResult.rowCount === 0) {
            return res.status(200).json({ directoryPaths: [] }); // Return empty array if none found
        }

        const pathsWithStatus = [];

        // Helper function to prepare credentials for validation
        const prepareValidationCredentials = (pathType, dbCredentials, envPrefix) => {
            let credsToUse = {};
            if (pathType && pathType.toUpperCase() !== 'LOCAL' && dbCredentials) {
                // Use credentials from DB, decrypting the password
                credsToUse = { ...dbCredentials }; // Shallow copy
                if (credsToUse.password) {
                    credsToUse.password = decrypt(credsToUse.password);
                }
            } else if (pathType && pathType.toUpperCase() !== 'LOCAL') {
                // Fallback to .env if no DB credentials for a remote path
                credsToUse = {
                    username: process.env[`${envPrefix}_USERNAME`] || process.env.NETWORK_USERNAME || '',
                    password: process.env[`${envPrefix}_PASSWORD`] || process.env.NETWORK_PASSWORD || '',
                    domain: process.env[`${envPrefix}_DOMAIN`] || process.env.NETWORK_DOMAIN || '', // For NETWORK
                    host: process.env[`${envPrefix}_HOST`] || process.env.SSH_HOST || '',             // For SSH
                    port: process.env[`${envPrefix}_PORT`] || process.env.SSH_PORT || 22,            // For SSH
                };
            }
            return credsToUse;
        };

        for (const row of dbResult.rows) {
            const status = { // Start with a clean object for the response
                schedule_id: row.schedule_id,
                config_name: row.config_name,
                service_type: row.service_type,
                time_to_start: row.time_to_start,
                node_cron_time_to_start: row.node_cron_time_to_start,
                time_to_end: row.time_to_end,
                node_cron_time_to_end: row.node_cron_time_to_end,
                time_interval: row.time_interval,
                source_path: row.source_path,
                destination_path: row.destination_path,
                backup_path: row.backup_path,
                allowed_extensions: row.allowed_extensions,
                created_at: row.created_at,
                updated_at: row.updated_at,
                // New fields for path types (from DB)
                source_path_type: row.source_path_type,
                destination_path_type: row.destination_path_type,
                backup_path_type: row.backup_path_type,
                // Status fields
                is_active: row.is_active, // Use the is_active field from the DB
                sourcePathExists: false,
                sourcePathReadable: false,
                sourcePathCheckError: null,
                destinationPathExists: false,
                destinationPathWritable: false,
                destinationPathCheckError: null,
                backupPathExists: false,
                backupPathWritable: false,
                backupPathCheckError: null,
            };

            // Path types are now directly from the row (e.g., row.source_path_type)
            // and already part of the status object.

            // Check source path
            try {
                // Credentials from DB (JSONB) are likely already objects.
                // Pass them directly or ensure they are objects before passing.
                const sourceDbCreds = row.source_path_credentials || {};
                const sourceCreds = prepareValidationCredentials(row.source_path_type, sourceDbCreds, 'SOURCE_PATH');
                if (row.source_path_type === 'LOCAL') {
                    // For local paths, use fs.access
                    await fs.access(row.source_path, fs.constants.F_OK);
                    status.sourcePathExists = true;
                    await fs.access(row.source_path, fs.constants.R_OK);
                    status.sourcePathReadable = true;
                } else {
                    // For remote paths, use RemotePathValidator with prepared (decrypted) credentials
                    const isAccessible = await RemotePathValidator.validatePath(
                        row.source_path, 
                        sourceCreds
                    );
                    status.sourcePathExists = isAccessible;
                    status.sourcePathReadable = isAccessible;
                }
            } catch (err) {
                status.sourcePathCheckError = `Source path "${row.source_path}": ${err.message}`;
            }

            // Check destination path
            try {
                const destDbCreds = row.destination_path_credentials || {};
                const destCreds = prepareValidationCredentials(row.destination_path_type, destDbCreds, 'DESTINATION_PATH');
                if (row.destination_path_type === 'LOCAL') {
                    // For local paths, use fs.access
                    await fs.access(row.destination_path, fs.constants.F_OK);
                    status.destinationPathExists = true;
                    await fs.access(row.destination_path, fs.constants.W_OK);
                    status.destinationPathWritable = true;
                } else {
                    // For remote paths, use RemotePathValidator with prepared (decrypted) credentials
                    const isAccessible = await RemotePathValidator.validatePath(
                        row.destination_path, 
                        destCreds
                    );
                    status.destinationPathExists = isAccessible;
                    status.destinationPathWritable = isAccessible;
                }
            } catch (err) {
                status.destinationPathCheckError = `Destination path "${row.destination_path}": ${err.message}`;
            }

            // Check backup path (if it exists in the row)
            if (row.backup_path) {
                const backupDbCreds = row.backup_path_credentials || {};
                const backupCreds = prepareValidationCredentials(row.backup_path_type, backupDbCreds, 'BACKUP_PATH');
                try {
                    if (row.backup_path_type === 'LOCAL') {
                        // For local paths, use fs.access
                        await fs.access(row.backup_path, fs.constants.F_OK);
                        status.backupPathExists = true;
                        await fs.access(row.backup_path, fs.constants.W_OK);
                        status.backupPathWritable = true;
                    } else {
                        // For remote paths, use RemotePathValidator with prepared (decrypted) credentials
                        const isAccessible = await RemotePathValidator.validatePath(
                            row.backup_path, 
                            backupCreds
                        );
                        status.backupPathExists = isAccessible;
                        status.backupPathWritable = isAccessible;
                    }
                } catch (err) {
                    status.backupPathCheckError = `Backup path "${row.backup_path}": ${err.message}`;
                }
            } else {
                status.backupPathCheckError = "Backup path not configured for this schedule.";
            }
            
            pathsWithStatus.push(status);
        }

        return res.status(200).json({ directoryPaths: pathsWithStatus });

    } catch (error) {
        console.error('An error occurred while fetching all directory paths:', error);
        return res.status(500).json({ 
            errorMessage: 'Encountered an error while fetching all directory paths',
            details: error.message
        });
    }
}

export const getLatestDirectoryPathAndTime = async (req, res, pgConnection) => {
    // console.log("Fetching latest directory path and time...");
    try {
        // This endpoint might be less relevant if you manage tasks by 'is_active' and 'config_name'
        // However, if you still need the absolute latest entry:
        const query = `
            SELECT 
                schedule_id, config_name, service_type, is_active,
                time_to_start, node_cron_time_to_start,
                time_to_end, node_cron_time_to_end,
                time_interval, 
                source_path, source_path_type, source_path_credentials,
                destination_path, destination_path_type, destination_path_credentials,
                backup_path, backup_path_type, backup_path_credentials, 
                allowed_extensions, created_at, updated_at
            FROM TB_SCHEDULED_PATH_AND_TIME ORDER BY schedule_id DESC LIMIT 1
        `;
        const result = await pgConnection.query(query);
        
        if (result.rowCount > 0) {
            const latestPath = result.rows[0];
            
            // Helper function to prepare credentials for validation (can be shared or redefined)
            const prepareValidationCredentials = (pathType, dbCredentials, envPrefix) => {
                let credsToUse = {};
                if (pathType && pathType.toUpperCase() !== 'LOCAL' && dbCredentials) {
                    credsToUse = { ...dbCredentials };
                    if (credsToUse.password) {
                        credsToUse.password = decrypt(credsToUse.password);
                    }
                } else if (pathType && pathType.toUpperCase() !== 'LOCAL') {
                    credsToUse = {
                        username: process.env[`${envPrefix}_USERNAME`] || process.env.NETWORK_USERNAME || '',
                        password: process.env[`${envPrefix}_PASSWORD`] || process.env.NETWORK_PASSWORD || '',
                        domain: process.env[`${envPrefix}_DOMAIN`] || process.env.NETWORK_DOMAIN || '',
                        host: process.env[`${envPrefix}_HOST`] || process.env.SSH_HOST || '',
                        port: process.env[`${envPrefix}_PORT`] || process.env.SSH_PORT || 22,
                    };
                }
                return credsToUse;
            };
            
            const status = { // Start with a clean object for the response
                schedule_id: latestPath.schedule_id,
                config_name: latestPath.config_name,
                service_type: latestPath.service_type,
                time_to_start: latestPath.time_to_start,
                node_cron_time_to_start: latestPath.node_cron_time_to_start,
                time_to_end: latestPath.time_to_end,
                node_cron_time_to_end: latestPath.node_cron_time_to_end,
                time_interval: latestPath.time_interval,
                source_path: latestPath.source_path,
                destination_path: latestPath.destination_path,
                backup_path: latestPath.backup_path,
                allowed_extensions: latestPath.allowed_extensions,
                created_at: latestPath.created_at,
                updated_at: latestPath.updated_at,
                source_path_type: latestPath.source_path_type,
                destination_path_type: latestPath.destination_path_type,
                backup_path_type: latestPath.backup_path_type,
                // Status fields
                is_active: latestPath.is_active, 
                sourcePathExists: false,
                sourcePathReadable: false,
                sourcePathCheckError: null,
                destinationPathExists: false,
                destinationPathWritable: false,
                destinationPathCheckError: null,
                backupPathExists: false,
                backupPathWritable: false,
                backupPathCheckError: null,
            };

            // Path types are now directly from latestPath and part of the status object.

            // Check source path
            try {
                const sourceDbCreds = latestPath.source_path_credentials || {};
                const sourceCreds = prepareValidationCredentials(latestPath.source_path_type, sourceDbCreds, 'SOURCE_PATH');
                if (latestPath.source_path_type === 'LOCAL') {
                    // For local paths, use fs.access
                    await fs.access(latestPath.source_path, fs.constants.F_OK);
                    status.sourcePathExists = true;
                    await fs.access(latestPath.source_path, fs.constants.R_OK);
                    status.sourcePathReadable = true;
                } else {
                    // For remote paths, use RemotePathValidator with prepared (decrypted) credentials
                    const isAccessible = await RemotePathValidator.validatePath(
                        latestPath.source_path, 
                        sourceCreds
                    );
                    status.sourcePathExists = isAccessible;
                    status.sourcePathReadable = isAccessible;
                }
            } catch (err) {
                status.sourcePathCheckError = `Source path "${latestPath.source_path}": ${err.message}`;
            }

            // Check destination path
            try {
                const destDbCreds = latestPath.destination_path_credentials || {};
                const destCreds = prepareValidationCredentials(latestPath.destination_path_type, destDbCreds, 'DESTINATION_PATH');
                if (latestPath.destination_path_type === 'LOCAL') {
                    // For local paths, use fs.access
                    await fs.access(latestPath.destination_path, fs.constants.F_OK);
                    status.destinationPathExists = true;
                    await fs.access(latestPath.destination_path, fs.constants.W_OK);
                    status.destinationPathWritable = true;
                } else {
                    // For remote paths, use RemotePathValidator with prepared (decrypted) credentials
                    const isAccessible = await RemotePathValidator.validatePath(
                        latestPath.destination_path, 
                        destCreds
                    );
                    status.destinationPathExists = isAccessible;
                    status.destinationPathWritable = isAccessible;
                }
            } catch (err) {
                status.destinationPathCheckError = `Destination path "${latestPath.destination_path}": ${err.message}`;
            }

            // Check backup path (if it exists)
            if (latestPath.backup_path) {
                const backupDbCreds = latestPath.backup_path_credentials || {};
                const backupCreds = prepareValidationCredentials(latestPath.backup_path_type, backupDbCreds, 'BACKUP_PATH');
                try {
                    if (latestPath.backup_path_type === 'LOCAL') {
                        // For local paths, use fs.access
                        await fs.access(latestPath.backup_path, fs.constants.F_OK);
                        status.backupPathExists = true;
                        await fs.access(latestPath.backup_path, fs.constants.W_OK);
                        status.backupPathWritable = true;
                    } else {
                        // For remote paths, use RemotePathValidator with prepared (decrypted) credentials
                        const isAccessible = await RemotePathValidator.validatePath(
                            latestPath.backup_path, 
                            backupCreds
                        );
                        status.backupPathExists = isAccessible;
                        status.backupPathWritable = isAccessible;
                    }
                } catch (err) {
                    status.backupPathCheckError = `Backup path "${latestPath.backup_path}": ${err.message}`;
                }
            } else {
                status.backupPathCheckError = "Backup path not configured for this schedule.";
            }

            return res.status(200).json({ directoryPath: status });
        } else {
            return res.status(404).json({ errorMessage: 'No directory paths found' });
        }

    } catch (error) {
        console.error('An error occurred while fetching the latest directory path:', error);
        return res.status(500).json({ 
            errorMessage: 'Encountered an error while fetching the latest directory path',
            details: error.message
        });
    }
}

export const getLatestLocalAndNetworkPaths = async (req, res, pgConnection) => {
    try {
        const query = `
            SELECT * -- Select all columns needed
            FROM TB_SCHEDULED_PATH_AND_TIME 
            ORDER BY schedule_id DESC -- Order by the new primary key
        `;
        const result = await pgConnection.query(query);

        if (result.rowCount === 0) {
            return res.status(404).json({ errorMessage: 'No scheduled path configurations found in the database.' });
        }

        let latestLocalScheduleData = null;
        let latestNetworkScheduleData = null;

        for (const currentSchedule of result.rows) {
            if (latestLocalScheduleData && latestNetworkScheduleData) {
                break; // Found both, no need to check older schedules
            }

            const currentLocalPaths = [];
            const currentNetworkPaths = [];

            const checkAndAddPath = (pathValue, role) => {
                // This function now needs to use the stored path_type from the DB
                // instead of re-determining it.
                // However, this endpoint's purpose is to find the *latest schedule*
                // that *contains* a local path and the *latest schedule* that *contains* a network path.
                // The types are stored per path (source, dest, backup) in currentSchedule.
                if (!pathValue) return;
                let type;
                if (role === 'source') type = currentSchedule.source_path_type;
                else if (role === 'destination') type = currentSchedule.destination_path_type;
                else if (role === 'backup') type = currentSchedule.backup_path_type;
                else type = RemotePathValidator.determinePathType(pathValue); // Fallback if role is unknown

                if (type === 'LOCAL') {
                    currentLocalPaths.push({ path: pathValue, type, role });
                } else if (type === 'NETWORK') {
                    currentNetworkPaths.push({ path: pathValue, type, role });
                }
                // SSH paths are not explicitly handled here, you might want to add them
                // or consider if 'network' should encompass SMB/CIFS and 'ssh' is distinct.
                // For now, it only looks for 'LOCAL' and 'NETWORK'.
            };

            checkAndAddPath(currentSchedule.source_path, 'source');
            checkAndAddPath(currentSchedule.destination_path, 'destination');
            checkAndAddPath(currentSchedule.backup_path, 'backup');

            if (!latestLocalScheduleData && currentLocalPaths.length > 0) {
                latestLocalScheduleData = { schedule: currentSchedule, paths: currentLocalPaths };
            }
            if (!latestNetworkScheduleData && currentNetworkPaths.length > 0) {
                latestNetworkScheduleData = { schedule: currentSchedule, paths: currentNetworkPaths };
            }
        }

        const finalResponse = [];

        if (latestLocalScheduleData) {
            finalResponse.push({
                latestLocalPath: {
                    sourcePath: latestLocalScheduleData.schedule.source_path || null,
                    destinationPath: latestLocalScheduleData.schedule.destination_path || null,
                    backupPath: latestLocalScheduleData.schedule.backup_path || null
                    // You could add other fields from latestLocalScheduleData.schedule here if needed, e.g.:
                    // directory_path_id: latestLocalScheduleData.schedule.directory_path_id,
                    // created_at: latestLocalScheduleData.schedule.created_at
                }
            });
        }

        if (latestNetworkScheduleData) {
            finalResponse.push({
                latestNetworkPath: { // Using camelCase for consistency
                    sourcePath: latestNetworkScheduleData.schedule.source_path || null,
                    destinationPath: latestNetworkScheduleData.schedule.destination_path || null,
                    backupPath: latestNetworkScheduleData.schedule.backup_path || null
                }
            });
        }

        if (finalResponse.length === 0) {
            return res.status(404).json({ errorMessage: 'No schedules found with local or network paths.' });
        }

        return res.status(200).json(finalResponse);

    } catch (error) {
        console.error('Error fetching latest local and network paths:', error);
        return res.status(500).json({ 
            errorMessage: 'Encountered an error while fetching the latest local and network paths.',
            details: error.message 
        });
    }
};

// Renamed to reflect fetching multiple active tasks
export const getActiveScheduledTasks = async (dbPool = pgConnectionConfig) => {
    try {
        const query = `
            SELECT 
                schedule_id, config_name, service_type, is_active,
                time_to_start, node_cron_time_to_start, -- Keep original time_to_start for display/logic if needed
                time_to_end, node_cron_time_to_end,     -- Keep original time_to_end for display/logic if needed
                time_interval, 
                source_path, source_path_type, source_path_credentials,
                destination_path, destination_path_type, destination_path_credentials,
                backup_path, backup_path_type, backup_path_credentials, 
                allowed_extensions, created_at, updated_at, last_successful_run_timestamp
            FROM TB_SCHEDULED_PATH_AND_TIME
            WHERE is_active = TRUE
            ORDER BY schedule_id ASC -- Process in order of creation or a defined priority
        `;
        const result = await dbPool.query(query);

        if (result.rows.length === 0) {
            // console.log("Scheduler: No active scheduled tasks found in TB_SCHEDULED_PATH_AND_TIME.");
            return []; // Return empty array, not an error
        }
        
        // Helper to decrypt password if present in credentials object
        const decryptCredentials = (credentials) => {
            // Credentials from DB are already JSONB objects or null
            if (credentials && typeof credentials === 'object' && credentials.password) {
                return { ...credentials, password: decrypt(credentials.password) };
            }
            return credentials;
        };
        
        // Map all active tasks
        return result.rows.map(task => ({
            schedule_id: task.schedule_id,
            config_name: task.config_name,
            service_type: task.service_type,
            is_active: task.is_active,
            time_to_start: task.node_cron_time_to_start, // Use the cron expression for scheduling
            time_to_end: task.node_cron_time_to_end,     // Use the cron expression for scheduling
            time_interval: task.time_interval,
            source_path: task.source_path,
            source_path_type: task.source_path_type ? task.source_path_type.trim() : null,
            source_path_credentials: decryptCredentials(task.source_path_credentials), // Already JSON object or null
            destination_path: task.destination_path,
            destination_path_type: task.destination_path_type ? task.destination_path_type.trim() : null,
            destination_path_credentials: decryptCredentials(task.destination_path_credentials),
            backup_path: task.backup_path,
            backup_path_type: task.backup_path_type ? task.backup_path_type.trim() : null,
            backup_path_credentials: decryptCredentials(task.backup_path_credentials),
            allowed_extensions: task.allowed_extensions,
            created_at: task.created_at,
            updated_at: task.updated_at,
            last_successful_run_timestamp: task.last_successful_run_timestamp
        }));

    } catch (error) {
        console.error('An error occurred while fetching active scheduled tasks for internal use:', error);
        throw error;
    }
}
// The local `getPathType` helper function is no longer needed as path types
// are primarily sourced from the database or `RemotePathValidator.determinePathType`.
// If it was used elsewhere, ensure those usages are updated.

// You might also want an endpoint to update a specific scheduled task by its schedule_id
// and another to delete a task by its schedule_id.