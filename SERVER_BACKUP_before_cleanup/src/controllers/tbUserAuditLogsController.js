export const addUserAuditLog = async (req, res, pgConnection) => {
    try {
        const { actionMadeBy, actionPerformed, actionDetails, auditedAt } = req.body;
        if (actionMadeBy || actionPerformed || actionDetails || auditedAt) {
            return res.status(400).json({ errorMessage: 'All fields are required' });
        }
        const query = `
            INSERT INTO TB_USER_AUDIT_LOGS (ACTION_MADE_BY, ACTION_PERFORMED, ACTION_DETAILS, AUDITED_AT)
            VALUES ($1, $2, $3, $4)
            RETURNING AUDIT_ID;
        `;
        const values = [actionMadeBy, actionPerformed, actionDetails, auditedAt];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ message: 'New user audit log added successfully', auditId: result.rows[0].audit_id });
        } else {
            return res.status(400).json({ errorMessage: 'Failed to add new user audit log' });
        }
    } catch (error) {
        console.error('Error adding user audit log:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while adding user audit log' });
    }
}

export const getAllUserAuditLogs = async (req, res, pgConnection) => {
    try {
        const query = `
            SELECT * FROM TB_USER_AUDIT_LOGS
        `;
        const result = await pgConnection.query(query);
        if (result.rowCount > 0) {
            return res.status(200).json({ userAuditLogs: result.rows });
        } else {
            return res.status(404).json({ errorMessage: 'No user audit logs found' });
        }
    } catch (error) {
        console.error('Error fetching all user audit logs:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching all user audit logs' });
    }
}

export const getUserAuditLogById = async (req, res, pgConnection) => {
    try {
        const { auditId } = req.body;
        if (!auditId) {
            return res.status(400).json({ errorMessage: 'Audit ID is required' });
        }
        const query = `
            SELECT * FROM TB_USER_AUDIT_LOGS WHERE AUDIT_ID = $1
        `;
        const values = [auditId];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ userAuditLog: result.rows[0] });
        } else {
            return res.status(404).json({ errorMessage: `No user audit log found with ID: ${auditId}` });
        }
    } catch (error) {
        console.error('Error fetching user audit log by ID:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching user audit log by ID' });
    }
}

export const getUserAuditLogByUserName = async (req, res, pgConnection) => {
    try {
        const { userName } = req.body;
        if (!userName) {
            return res.status(400).json({ errorMessage: 'User name is required' });
        }

        const query = `
            SELECT 
                u.USERNAME,
                u.FIRST_NAME,
                u.LAST_NAME,
                u.EMAIL,
                u.ROLE,
                a.AUDIT_ID,
                a.ACTION_PERFORMED,
                a.ACTION_DETAILS,
                a.AUDITED_AT
            FROM 
                TB_USER_AUDIT_LOGS a
            JOIN 
                TB_USERS u
            ON 
                a.ACTION_MADE_BY = u.USER_ID
            WHERE 
                u.USERNAME = $1;
        `;

        const values = [userName];
        const result = await pgConnection.query(query, values);

        if (result.rowCount > 0) {
            return res.status(200).json({ userAuditLogs: result.rows });
        } else {
            return res.status(404).json({ errorMessage: `No audit logs found for user: ${userName}` });
        }
    } catch (error) {
        console.error('Error fetching user audit log by username:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while fetching user audit log by username' });
    }
};

export const updateUserAuditLog = async (req, res, pgConnection) => {
    try {
        const { auditId, actionMadeBy, actionPerformed, actionDetails, auditedAt } = req.body;
        if (!auditId || !actionMadeBy || !actionPerformed || !actionDetails || !auditedAt) {
            return res.status(400).json({ errorMessage: 'All fields are required' });
        }
        const query = `
            UPDATE TB_USER_AUDIT_LOGS
            SET ACTION_MADE_BY = $1, ACTION_PERFORMED = $2, ACTION_DETAILS = $3, AUDITED_AT = $4
            WHERE AUDIT_ID = $5
            RETURNING AUDIT_ID;
        `;
        const values = [actionMadeBy, actionPerformed, actionDetails, auditedAt, auditId];
        const result = await pgConnection.query(query, values);
        if (result.rowCount > 0) {
            return res.status(200).json({ message: 'User audit log updated successfully', auditId: result.rows[0].audit_id });
        } else {
            return res.status(404).json({ errorMessage: `No user audit log found with ID: ${auditId}` });
        }
    } catch (error) {
        console.error('Error updating user audit log:', error);
        return res.status(500).json({ errorMessage: 'Encountered an error while updating user audit log' });
    }
}