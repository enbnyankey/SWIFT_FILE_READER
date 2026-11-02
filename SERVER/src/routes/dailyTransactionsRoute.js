import express from 'express';
import {
    getDailyTransactions,
    getDailyTransactionsByType,
    getDailyTransactionsByStatus,
    getDailyTransactionsSummary
} from '../controllers/dailyTransactionsController.js';

const router = express.Router();

/**
 * GET /api/daily-transactions
 * Get all daily transactions
 * Query params: date (optional, YYYY-MM-DD format, defaults to today)
 */
router.get('/', getDailyTransactions);

/**
 * GET /api/daily-transactions/by-type
 * Get daily transactions by message type
 * Query params: date (optional), messageType (required, e.g., 'pacs.008')
 */
router.get('/by-type', getDailyTransactionsByType);

/**
 * GET /api/daily-transactions/by-status
 * Get daily transactions by status
 * Query params: date (optional), status (required, e.g., 'ACCC', 'RJCT')
 */
router.get('/by-status', getDailyTransactionsByStatus);

/**
 * GET /api/daily-transactions/summary
 * Get daily transactions summary with statistics
 * Query params: date (optional, YYYY-MM-DD format, defaults to today)
 */
router.get('/summary', getDailyTransactionsSummary);

export default router;
