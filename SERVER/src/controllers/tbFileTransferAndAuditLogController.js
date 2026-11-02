import { simpleFileTransfer, fileTransferWithBackup } from "../services/fileTransferAndAudit/automatedFileTransferAndAuditLog.js";

export const getAllFileTransferAndAuditLog = async (req, res, pgConnection) => {
    try {
        const selectQuery = `
            SELECT * FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS
        `;
        const result = await pgConnection.query(selectQuery);
        if (result.rowCount > 0) {
            return res.status(200).json({ fileTransferAndAuditLog: result.rows });
        } else {
            return res.status(404).json({
                fileTransferAndAuditLog: [],
                errorMessage: 'No file transfer and audit log found'
            });
        }
    } catch (error) {
        console.error('An error occurred while fetching file transfer and audit log:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching file transfer and audit log' });
    }
}

export const getFileTransferAndAuditLogCount = async(req, res, pgConnection)=>{
    try {
        const selectQuery = `
             SELECT 
                COUNT(*) AS totalTransferCount,
                COUNT(*) FILTER (WHERE DATE(CREATED_AT) = CURRENT_DATE) AS todayTransferCount,
                COUNT(*) FILTER (WHERE TRANSFER_STATUS = 'Success') AS successfulTransferCount,
                COUNT(*) FILTER (WHERE TRANSFER_STATUS = 'Failed') AS failedTransferCount
            FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS;
        `;
        const result = await pgConnection.query(selectQuery);

        const {
            totaltransfercount,
            todaytransfercount,
            successfultransfercount,
            failedtransfercount
        } = result.rows[0];

        const totalTransferCount = parseInt(totaltransfercount, 10);
        const successfulTransferCount = parseInt(successfultransfercount, 10);
        const failedTransferCount = parseInt(failedtransfercount, 10);
        const todayCount = parseInt(todaytransfercount, 10);

        let successPercentage = 0;
        let failedPercentage = 0;

        if (totalTransferCount > 0) {
            successPercentage = (successfulTransferCount / totalTransferCount) * 100;
            failedPercentage = (failedTransferCount / totalTransferCount) * 100;
        }
        return res.status(200).json({
            totalTransferCount,
            todayCount,
            successfulTransferCount,
            failedTransferCount,
            failedPercentage: `${failedPercentage.toFixed(2)}%`,
            successPercentage: `${successPercentage.toFixed(2)}%`
        });
    } catch (error) {
        console.error('An error occurred while getting the counts for file transfer and audit log:', error)
        res.status(500).json({ errorMessage: 'Encountered an error while getting the counts for file transfer and audit log' });
    }
}

export const testSimpleFileTransfer = async (req, res) => {
    try {
        console.log(req.body)
        const { sourcePath, destinationPath, sourcePathType, destinationPathType, allowedExtensions, sourcePathCredentials, destinationPathCredentials } = req.body;
        if (!sourcePath || !destinationPath, !allowedExtensions || !sourcePathType || !destinationPathType) {
            return res.status(400).json({ errorMessage: 'Source, destination, and allowed extensions are required' });
        }
        if (sourcePathType.toUpperCase() === 'NETWORK' && sourcePathCredentials === undefined) {
            return res.status(400).json({ errorMessage: 'Source credentials are required' });
        }
        if (destinationPathType.toUpperCase() === 'NETWORK' && destinationPathCredentials === undefined) {
            return res.status(400).json({ errorMessage: 'destination credentials are required' });
        }

        const result = await simpleFileTransfer(
            sourcePath,
            destinationPath,
            {
                allowedExtensions,
                sourcePathCredentials,
                destinationPathCredentials
            }
        );
        return res.status(200).json(result);
    } catch (error) {
        console.error('An error occurred while testing simple file transfer:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while testing simple file transfer' });
    }
}

export const testFileTransferWithBackup = async (req, res) => {
    try {
        const { sourcePath, destinationPath, backupPath,sourcePathType, destinationPathType, backupPathType, allowedExtensions,sourceCredentials, destinationCredentials, backupCredentials } = req.body;
        if (!sourcePath || !destinationPath || !backupPath || !allowedExtensions || !sourcePathType || !destinationPathType || !backupPathType) {
            return res.status(400).json({ errorMessage: 'Source, destination, and backup paths are required' });
        }

        if (sourcePathType.toUpperCase() === 'NETWORK' && sourceCredentials === undefined) {
            return res.status(400).json({ errorMessage: 'Source credentials are required' });
        }
        if (destinationPathType.toUpperCase() === 'NETWORK' && destinationCredentials === undefined) {
            return res.status(400).json({ errorMessage: 'destination credentials are required' });
        }
        if (backupPathType.toUpperCase() === 'NETWORK' && backupCredentials === undefined) {
            return res.status(400).json({ errorMessage: 'Backup credentials are required' });
        }

        const result = await fileTransferWithBackup(
            sourcePath,
            destinationPath,
            backupPath,
            {
                allowedExtensions,
                sourceCredentials,
                destinationCredentials,
                backupCredentials
            }
        );
        return res.status(200).json(result);
    } catch (error) {
        console.error('An error occurred while testing file transfer with backup:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while testing file transfer with backup' });
    }
}