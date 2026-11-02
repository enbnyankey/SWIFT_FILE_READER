import fs from 'fs';
import path from 'path';

// Define relative subdirectory names for logs
const SUCCESS_LOG_SUBDIR = 'successLogDirectory';
const ERROR_LOG_SUBDIR = 'errorLogDirectory';

/**
 * Core function to add an audit log entry to a file.
 * @param {string} fileName - The original name of the processed file.
 * @param {string} fileContent - The content of the original file.
 * @param {string} logReason - The reason for the log (e.g., success message, error details).
 * @param {string} logType - 'success' or 'error'.
 * @param {string} baseDestinationPath - The configured base destination directory.
 * @returns {string|null} The full path to the created log file, or null on error.
 */
const addAuditLog = (fileName, fileContent, logReason, logType, baseDestinationPath) => {
    try {
        const logSubDir = logType === 'success' ? SUCCESS_LOG_SUBDIR : ERROR_LOG_SUBDIR;
        const targetDirPath = path.join(baseDestinationPath, logSubDir);

        // Ensure the target log directory exists
        if (!fs.existsSync(targetDirPath)) {
            fs.mkdirSync(targetDirPath, { recursive: true });
        }

        // Construct the log file path
        const logFilePath = path.join(targetDirPath, `${path.basename(fileName, path.extname(fileName))}_${logType}_${Date.now()}.txt`);

        const fullLogMessage = `
            Date: ${new Date().toISOString()}
            Original File: ${fileName}
            Log Type: ${logType.toUpperCase()}
            Log Reason: ${logReason}
            --- Original File Content Start ---
            ${fileContent}
            --- Original File Content End ---
        `;

        fs.appendFileSync(logFilePath, fullLogMessage);
        console.log(`Audit log file (${logType}) generated at: ${logFilePath}`);
        return logFilePath;

    } catch (error) {
        console.error(`Error adding ${logType} audit log for ${fileName}:`, error.message);
        return null;
    }
};

/**
 * Adds a success audit log.
 * @param {string} fileName - The original name of the processed file.
 * @param {string} fileContent - The content of the original file.
 * @param {string} logReason - The success message.
 * @param {string} baseDestinationPath - The configured base destination directory.
 * @returns {object} Object containing logType, logReason, and filePath.
 */
export const addSuccessAuditLog = (fileName, fileContent, logReason, baseDestinationPath) => {
    const logType = 'success';
    const filePath = addAuditLog(fileName, fileContent, logReason, logType, baseDestinationPath);

    return {
        logType,
        logReason,
        filePath,
        fileName // Add the original fileName here
    };
};

/**
 * Adds an error audit log.
 * @param {string} fileName - The original name of the processed file.
 * @param {string} fileContent - The content of the original file (or relevant part).
 * @param {string} logReason - The error message/details.
 * @param {string} baseDestinationPath - The configured base destination directory.
 * @returns {object} Object containing logType, logReason, and filePath.
 */
export const addErrorAuditLog = (fileName, fileContent, logReason, baseDestinationPath) => {
    const logType = 'error';
    const filePath = addAuditLog(fileName, fileContent, logReason, logType, baseDestinationPath);

    return {
        logType,
        logReason,
        filePath,
        fileName // Add the original fileName here
    };
};
