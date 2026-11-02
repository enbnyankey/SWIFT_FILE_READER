import { pgConnectionConfig } from '../utilities/pgConnectionConfig.js';

/**
 * Get daily transactions for a specific date or today
 * Query params: date (YYYY-MM-DD format, optional - defaults to today)
 */
export const getDailyTransactions = async (req, res) => {
    try {
        const { date } = req.query;
        const queryDate = date || new Date().toISOString().split('T')[0];

        // Validate date format
        if (!/^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
            return res.status(400).json({ 
                errorMessage: 'Invalid date format. Please use YYYY-MM-DD format.' 
            });
        }

        const selectQuery = `
            SELECT 
                mx_id,
                file_name,
                message_type,
                message_id,
                instruction_id,
                end_to_end_id,
                transaction_id,
                amount,
                currency,
                debtor_name,
                debtor_account,
                creditor_name,
                creditor_account,
                purpose_code,
                transaction_status,
                settlement_date,
                created_at,
                processed_by
            FROM TB_MX_DETAILS
            WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
            ORDER BY created_at DESC
        `;

        const result = await pgConnectionConfig.query(selectQuery, [queryDate]);

        if (result.rowCount > 0) {
            const totalAmount = result.rows.reduce((sum, row) => sum + (parseFloat(row.amount) || 0), 0);
            const byCurrency = {};
            
            result.rows.forEach(row => {
                const currency = row.currency || 'UNKNOWN';
                if (!byCurrency[currency]) {
                    byCurrency[currency] = { count: 0, total: 0 };
                }
                byCurrency[currency].count++;
                byCurrency[currency].total += parseFloat(row.amount) || 0;
            });

            return res.status(200).json({
                date: queryDate,
                totalTransactions: result.rowCount,
                totalAmount: totalAmount.toFixed(2),
                byCurrency,
                transactions: result.rows
            });
        } else {
            return res.status(200).json({
                date: queryDate,
                totalTransactions: 0,
                totalAmount: '0.00',
                byCurrency: {},
                transactions: []
            });
        }
    } catch (error) {
        console.error('Error fetching daily transactions:', error);
        return res.status(500).json({ 
            errorMessage: 'Encountered an error while fetching daily transactions' 
        });
    }
};

/**
 * Get daily transactions by message type
 * Query params: date (YYYY-MM-DD format, optional), messageType (e.g., 'pacs.008')
 */
export const getDailyTransactionsByType = async (req, res) => {
    try {
        const { date, messageType } = req.query;
        const queryDate = date || new Date().toISOString().split('T')[0];

        if (!/^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
            return res.status(400).json({ 
                errorMessage: 'Invalid date format. Please use YYYY-MM-DD format.' 
            });
        }

        if (!messageType) {
            return res.status(400).json({ 
                errorMessage: 'messageType parameter is required' 
            });
        }

        const selectQuery = `
            SELECT 
                mx_id,
                file_name,
                message_type,
                message_id,
                instruction_id,
                amount,
                currency,
                debtor_name,
                creditor_name,
                transaction_status,
                created_at
            FROM TB_MX_DETAILS
            WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day') AND message_type = $2
            ORDER BY created_at DESC
        `;

        const result = await pgConnectionConfig.query(selectQuery, [queryDate, messageType]);

        if (result.rowCount > 0) {
            const totalAmount = result.rows.reduce((sum, row) => sum + (parseFloat(row.amount) || 0), 0);
            
            return res.status(200).json({
                date: queryDate,
                messageType,
                totalTransactions: result.rowCount,
                totalAmount: totalAmount.toFixed(2),
                transactions: result.rows
            });
        } else {
            return res.status(200).json({
                date: queryDate,
                messageType,
                totalTransactions: 0,
                totalAmount: '0.00',
                transactions: []
            });
        }
    } catch (error) {
        console.error('Error fetching daily transactions by type:', error);
        return res.status(500).json({ 
            errorMessage: 'Encountered an error while fetching daily transactions by type' 
        });
    }
};

/**
 * Get daily transactions by status
 * Query params: date (YYYY-MM-DD format, optional), status (e.g., 'ACCC', 'RJCT')
 */
export const getDailyTransactionsByStatus = async (req, res) => {
    try {
        const { date, status } = req.query;
        const queryDate = date || new Date().toISOString().split('T')[0];

        if (!/^\d{4}-\d{2}-\d{2}$/.test(queryDate)) {
            return res.status(400).json({ 
                errorMessage: 'Invalid date format. Please use YYYY-MM-DD format.' 
            });
        }

        if (!status) {
            return res.status(400).json({ 
                errorMessage: 'status parameter is required' 
            });
        }

        const selectQuery = `
            SELECT 
                mx_id,
                file_name,
                message_type,
                amount,
                currency,
                debtor_name,
                creditor_name,
                transaction_status,
                created_at
            FROM TB_MX_DETAILS
            WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day') AND transaction_status = $2
            ORDER BY created_at DESC
        `;

        const result = await pgConnectionConfig.query(selectQuery, [queryDate, status]);

        return res.status(200).json({
            date: queryDate,
            status,
            totalTransactions: result.rowCount,
            transactions: result.rows
        });
    } catch (error) {
        console.error('Error fetching daily transactions by status:', error);
        return res.status(500).json({ 
            errorMessage: 'Encountered an error while fetching daily transactions by status' 
        });
    }
};

/**
 * Get daily summary statistics
 * Query params: date (YYYY-MM-DD format, optional)
 */
export const getDailyTransactionsSummary = async (req, res) => {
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
                COUNT(*) as total_transactions,
                COUNT(DISTINCT message_type) as message_types,
                SUM(amount) as total_amount,
                COUNT(CASE WHEN transaction_status = 'ACCC' THEN 1 END) as accepted_count,
                COUNT(CASE WHEN transaction_status = 'RJCT' THEN 1 END) as rejected_count,
                COUNT(CASE WHEN transaction_status = 'ACTC' THEN 1 END) as accepted_technical_count,
                MIN(created_at) as first_transaction,
                MAX(created_at) as last_transaction,
                STRING_AGG(DISTINCT message_type, ', ') as message_types_list,
                STRING_AGG(DISTINCT currency, ', ') as currencies
            FROM TB_MX_DETAILS
            WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
        `;

        const result = await pgConnectionConfig.query(selectQuery, [queryDate]);

        if (result.rowCount > 0 && result.rows[0].total_transactions) {
            return res.status(200).json({
                date: queryDate,
                summary: {
                    totalTransactions: parseInt(result.rows[0].total_transactions),
                    messageTypeCount: parseInt(result.rows[0].message_types),
                    messageTypes: result.rows[0].message_types_list,
                    currencies: result.rows[0].currencies,
                    totalAmount: result.rows[0].total_amount ? parseFloat(result.rows[0].total_amount).toFixed(2) : '0.00',
                    acceptedCount: parseInt(result.rows[0].accepted_count),
                    rejectedCount: parseInt(result.rows[0].rejected_count),
                    acceptedTechnicalCount: parseInt(result.rows[0].accepted_technical_count),
                    firstTransaction: result.rows[0].first_transaction,
                    lastTransaction: result.rows[0].last_transaction
                }
            });
        } else {
            return res.status(200).json({
                date: queryDate,
                summary: {
                    totalTransactions: 0,
                    messageTypeCount: 0,
                    messageTypes: null,
                    currencies: null,
                    totalAmount: '0.00',
                    acceptedCount: 0,
                    rejectedCount: 0,
                    acceptedTechnicalCount: 0,
                    firstTransaction: null,
                    lastTransaction: null
                }
            });
        }
    } catch (error) {
        console.error('Error fetching daily transactions summary:', error);
        return res.status(500).json({ 
            errorMessage: 'Encountered an error while fetching daily transactions summary' 
        });
    }
};
