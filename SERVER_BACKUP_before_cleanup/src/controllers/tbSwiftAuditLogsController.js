export const addNewSwiftAuditLog = async (req, res, pgConnection) => {
    try {
        const { conversionId, logType, logReason, createdAt, filePath } = req.body;
        if (!conversionId || !logType || !logReason || !createdAt || !filePath) {
            return res.status(400).json({ errorMessage: 'All fields are required' });
        }
        const query = `
            INSERT INTO TB_SWIFT_AUDIT_LOGS (CONVERSION_ID, LOG_TYPE, LOG_REASON, CREATED_AT, FILE_PATH)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *;
        `;
        const values = [conversionId, logType, logReason, createdAt, filePath];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ message: 'New Swift Audit Log added successfully', auditLog: result.rows[0] });
        } else {
            return res.status(400).json({ errorMessage: 'Failed to add new Swift Audit Log' });
        }
    } catch (error) {
        console.error('Error adding new Swift Audit Log:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while adding new Swift Audit Log' });
    }
}

export const getAllSwiftAuditLogs = async (req, res, pgConnection) => {
    try {
        const query = `
            SELECT * FROM TB_SWIFT_AUDIT_LOGS
        `;
        const result = await pgConnection.query(query);
        if (result.rowCount > 0) {
            return res.status(200).json({ swiftAuditLogs: result.rows });
        } else {
            return res.status(404).json({ errorMessage: 'No Swift Audit Logs found' });
        }
    } catch (error) {
        console.error('Error fetching all Swift Audit Logs:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching all Swift Audit Logs' });
    }
}

export const getSwiftAuditLogByLogType = async (req, res, pgConnection) => {
    try {
        const { logType } = req.body;
        if (!logType) {
            return res.status(400).json({ errorMessage: 'Log Type is required' });
        }
        const query = `
            SELECT * FROM TB_SWIFT_AUDIT_LOGS WHERE LOG_TYPE = $1
        `;
        const values = [logType];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ swiftAuditLogs: result.rows });
        } else {
            return res.status(404).json({ errorMessage: `No Swift Audit Logs found for the specified log type: ${logType}` });
        }
    } catch (error) {
        console.error('Error fetching Swift Audit Log by log type:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching Swift Audit Log by log type' });
    }
}

export const getSwiftAuditLogById = async (req, res, pgConnection) => {
    try {
        const { swiftLogId } = req.body;
        if (!swiftLogId) {
            return res.status(400).json({ errorMessage: 'Log id is required' });
        }
        const query = `
            SELECT * FROM TB_SWIFT_AUDIT_LOGS WHERE  SWIFT_LOG_ID = $1
        `;
        const values = [swiftLogId];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ swiftAuditLogs: result.rows });
        } else {
            return res.status(404).json({ errorMessage: `No Swift Audit Logs found for the specified log type: ${swiftLogId}` });
        }
    } catch (error) {
        console.error('Error fetching Swift Audit Log by log type:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching Swift Audit Log by log type' });
    }
}

export const getSwiftAuditLogByConversionId = async (req, res, pgConnection) => {
    try {
        const { conversionId } = req.body;
        if (!conversionId) {
            return res.status(400).json({ errorMessage: 'conversion id is required' });
        }
        const query = `
            SELECT * FROM TB_SWIFT_AUDIT_LOGS WHERE  CONVERSION_ID = $1
        `;
        const values = [conversionId];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ swiftAuditLogs: result.rows });
        } else {
            return res.status(404).json({ errorMessage: `No Swift Audit Logs found for the specified log type: ${conversionId}` });
        }
    } catch (error) {
        console.error('Error fetching Swift Audit Log by log type:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching Swift Audit Log by log type' });
    }
}

export const updateSwiftAuditLog = async (req, res, pgConnection) => {
    try {
        const { swiftLogId, conversionId, logType, logReason, createdAt, filePath } = req.body;
        if (!swiftLogId || !conversionId || !logType || !logReason || !createdAt || !filePath) {
            return res.status(400).json({ errorMessage: 'All fields are required' });
        }
        const query = `
            UPDATE TB_SWIFT_AUDIT_LOGS
            SET CONVERSION_ID = $1, LOG_TYPE = $2, LOG_REASON = $3, CREATED_AT = $4, FILE_PATH = $5
            WHERE SWIFT_LOG_ID = $6
            RETURNING *;
        `;
        const values = [conversionId, logType, logReason, createdAt, filePath, swiftLogId];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ message: 'Swift Audit Log updated successfully', auditLog: result.rows[0] });
        } else {
            return res.status(400).json({ errorMessage: 'Failed to update Swift Audit Log' });
        }
    } catch (error) {
        console.error('Error updating Swift Audit Log:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while updating Swift Audit Log' });
    }
}

export const deleteSwiftAuditLog = async (req, res, pgConnection) => {
    try {
        const { swiftLogId } = req.body;
        if (!swiftLogId) {
            return res.status(400).json({ errorMessage: 'Log id is required' });
        }
        const query = `
            DELETE FROM TB_SWIFT_AUDIT_LOGS WHERE SWIFT_LOG_ID = $1
        `;
        const values = [swiftLogId];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ message: 'Swift Audit Log deleted successfully' });
        } else {
            return res.status(400).json({ errorMessage: 'Failed to delete Swift Audit Log' });
        }
    } catch (error) {
        console.error('Error deleting Swift Audit Log:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while deleting Swift Audit Log' });
    }
}