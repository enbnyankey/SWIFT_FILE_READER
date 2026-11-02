import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';

/**
 * Get all moved files for a specific date or today
 * Query params: date (YYYY-MM-DD format, optional - defaults to today)
 */
export const getMovedFilesDaily = async (req, res) => {
    try {
        const { date } = req.query;
        const queryDate = date || new Date().toISOString().split('T')[0];

        if (!/^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
            return res.status(400).json({ 
                errorMessage: 'Invalid date format. Please use YYYY-MM-DD format.' 
            });
        }

        const selectQuery = `
            SELECT 
                file_transfer_id,
                file_name,
                file_size,
                source_path,
                source_path_type,
                destination_path,
                destination_path_type,
                transfer_status,
                transfer_amount,
                transfer_reference,
                sender_account,
                receiver_account,
                has_backup,
                backup_path,
                created_at,
                transfer_error_message
            FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS
            WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
            ORDER BY created_at DESC
        `;

        const result = await pgConnectionConfig.query(selectQuery, [queryDate]);

        if (result.rowCount > 0) {
            const successCount = result.rows.filter(row => row.transfer_status === 'Success').length;
            const failedCount = result.rows.filter(row => row.transfer_status === 'Failed').length;
            const totalSize = result.rows.reduce((sum, row) => sum + (parseInt(row.file_size) || 0), 0);

            return res.status(200).json({
                date: queryDate,
                totalFilesTransferred: result.rowCount,
                successfulTransfers: successCount,
                failedTransfers: failedCount,
                totalSizeBytes: totalSize,
                successRate: ((successCount / result.rowCount) * 100).toFixed(2) + '%',
                movedFiles: result.rows
            });
        } else {
            return res.status(200).json({
                date: queryDate,
                totalFilesTransferred: 0,
                successfulTransfers: 0,
                failedTransfers: 0,
                totalSizeBytes: 0,
                successRate: '0%',
                movedFiles: []
            });
        }
    } catch (error) {
        console.error('Error fetching daily moved files:', error);
        return res.status(500).json({ 
            errorMessage: 'Encountered an error while fetching daily moved files' 
        });
    }
};

/**
 * Get moved files by transfer status
 * Query params: date (YYYY-MM-DD format, optional), status ('Success' or 'Failed')
 */
export const getMovedFilesByStatus = async (req, res) => {
    try {
        const { date, status } = req.query;
        const queryDate = date || new Date().toISOString().split('T')[0];

        if (!/^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
            return res.status(400).json({ 
                errorMessage: 'Invalid date format. Please use YYYY-MM-DD format.' 
            });
        }

        if (!status || !['Success', 'Failed'].includes(status)) {
            return res.status(400).json({ 
                errorMessage: 'status parameter is required and must be "Success" or "Failed"' 
            });
        }

        const selectQuery = `
            SELECT 
                file_transfer_id,
                file_name,
                file_size,
                source_path,
                destination_path,
                transfer_status,
                transfer_amount,
                sender_account,
                receiver_account,
                created_at,
                transfer_error_message
            FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS
            WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day') AND transfer_status = $2
            ORDER BY created_at DESC
        `;

        const result = await pgConnectionConfig.query(selectQuery, [queryDate, status]);
        const totalSize = result.rows.reduce((sum, row) => sum + (parseInt(row.file_size) || 0), 0);

        return res.status(200).json({
            date: queryDate,
            status,
            totalFiles: result.rowCount,
            totalSizeBytes: totalSize,
            movedFiles: result.rows
        });
    } catch (error) {
        console.error('Error fetching moved files by status:', error);
        return res.status(500).json({ 
            errorMessage: 'Encountered an error while fetching moved files by status' 
        });
    }
};

/**
 * Get moved files by destination path type
 * Query params: date (YYYY-MM-DD format, optional), pathType (e.g., 'NETWORK', 'LOCAL')
 */
export const getMovedFilesByDestinationPath = async (req, res) => {
    try {
        const { date, pathType } = req.query;
        const queryDate = date || new Date().toISOString().split('T')[0];

        if (!/^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
            return res.status(400).json({ 
                errorMessage: 'Invalid date format. Please use YYYY-MM-DD format.' 
            });
        }

        if (!pathType) {
            return res.status(400).json({ 
                errorMessage: 'pathType parameter is required' 
            });
        }

        const selectQuery = `
            SELECT 
                file_transfer_id,
                file_name,
                file_size,
                destination_path,
                destination_path_type,
                transfer_status,
                created_at
            FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS
            WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day') AND destination_path_type = $2
            ORDER BY created_at DESC
        `;

        const result = await pgConnectionConfig.query(selectQuery, [queryDate, pathType]);
        const totalSize = result.rows.reduce((sum, row) => sum + (parseInt(row.file_size) || 0), 0);
        const successCount = result.rows.filter(row => row.transfer_status === 'Success').length;

        return res.status(200).json({
            date: queryDate,
            destinationPathType: pathType,
            totalFiles: result.rowCount,
            successfulTransfers: successCount,
            totalSizeBytes: totalSize,
            movedFiles: result.rows
        });
    } catch (error) {
        console.error('Error fetching moved files by destination path:', error);
        return res.status(500).json({ 
            errorMessage: 'Encountered an error while fetching moved files by destination path' 
        });
    }
};

/**
 * Get daily moved files summary
 * Query params: date (YYYY-MM-DD format, optional)
 */
export const getMovedFilesSummary = async (req, res) => {
    try {
        const { date } = req.query;
        const queryDate = date || new Date().toISOString().split('T')[0];

        if (!/^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
            return res.status(400).json({ 
                errorMessage: 'Invalid date format. Please use YYYY-MM-DD format.' 
            });
        }

        const selectQuery = `
            SELECT 
                COUNT(*) as total_files,
                COUNT(CASE WHEN transfer_status = 'Success' THEN 1 END) as successful_count,
                COUNT(CASE WHEN transfer_status = 'Failed' THEN 1 END) as failed_count,
                COUNT(CASE WHEN has_backup = true THEN 1 END) as backed_up_count,
                SUM(file_size) as total_size,
                COUNT(DISTINCT destination_path_type) as destination_types,
                STRING_AGG(DISTINCT destination_path_type, ', ') as destination_types_list,
                MIN(created_at) as first_transfer,
                MAX(created_at) as last_transfer
            FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS
            WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
        `;

        const result = await pgConnectionConfig.query(selectQuery, [queryDate]);

        if (result.rowCount > 0 && result.rows[0].total_files) {
            const totalFiles = parseInt(result.rows[0].total_files);
            const successCount = parseInt(result.rows[0].successful_count);
            
            return res.status(200).json({
                date: queryDate,
                summary: {
                    totalFilesTransferred: totalFiles,
                    successfulTransfers: successCount,
                    failedTransfers: parseInt(result.rows[0].failed_count),
                    backedUpFiles: parseInt(result.rows[0].backed_up_count),
                    totalSizeBytes: result.rows[0].total_size ? parseInt(result.rows[0].total_size) : 0,
                    destinationTypeCount: parseInt(result.rows[0].destination_types),
                    destinationTypes: result.rows[0].destination_types_list,
                    successRate: totalFiles > 0 ? ((successCount / totalFiles) * 100).toFixed(2) + '%' : '0%',
                    firstTransfer: result.rows[0].first_transfer,
                    lastTransfer: result.rows[0].last_transfer
                }
            });
        } else {
            return res.status(200).json({
                date: queryDate,
                summary: {
                    totalFilesTransferred: 0,
                    successfulTransfers: 0,
                    failedTransfers: 0,
                    backedUpFiles: 0,
                    totalSizeBytes: 0,
                    destinationTypeCount: 0,
                    destinationTypes: null,
                    successRate: '0%',
                    firstTransfer: null,
                    lastTransfer: null
                }
            });
        }
    } catch (error) {
        console.error('Error fetching daily moved files summary:', error);
        return res.status(500).json({ 
            errorMessage: 'Encountered an error while fetching daily moved files summary' 
        });
    }
};

/**
 * Get failed transfers with error details
 * Query params: date (YYYY-MM-DD format, optional)
 */
export const getFailedTransfers = async (req, res) => {
    try {
        const { date } = req.query;
        const queryDate = date || new Date().toISOString().split('T')[0];

        if (!/^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
            return res.status(400).json({ 
                errorMessage: 'Invalid date format. Please use YYYY-MM-DD format.' 
            });
        }

        const selectQuery = `
            SELECT 
                file_transfer_id,
                file_name,
                file_size,
                source_path,
                destination_path,
                transfer_status,
                transfer_error_message,
                created_at
            FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS
            WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day') AND transfer_status = 'Failed'
            ORDER BY created_at DESC
        `;

        const result = await pgConnectionConfig.query(selectQuery, [queryDate]);

        return res.status(200).json({
            date: queryDate,
            failedTransfersCount: result.rowCount,
            failedTransfers: result.rows
        });
    } catch (error) {
        console.error('Error fetching failed transfers:', error);
        return res.status(500).json({ 
            errorMessage: 'Encountered an error while fetching failed transfers' 
        });
    }
};
