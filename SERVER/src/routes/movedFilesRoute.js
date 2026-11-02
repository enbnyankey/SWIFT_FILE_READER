import express from 'express';
import {
    getMovedFilesDaily,
    getMovedFilesByStatus,
    getMovedFilesByDestinationPath,
    getMovedFilesSummary,
    getFailedTransfers
} from '../controllers/movedFilesController.js';

const router = express.Router();

/**
 * GET /api/moved-files
 * Get all moved files for a date
 * Query params: date (optional, YYYY-MM-DD format, defaults to today)
 */
router.get('/', getMovedFilesDaily);

/**
 * GET /api/moved-files/by-status
 * Get moved files by transfer status
 * Query params: date (optional), status (required, 'Success' or 'Failed')
 */
router.get('/by-status', getMovedFilesByStatus);

/**
 * GET /api/moved-files/by-destination
 * Get moved files by destination path type
 * Query params: date (optional), pathType (required, e.g., 'NETWORK', 'LOCAL')
 */
router.get('/by-destination', getMovedFilesByDestinationPath);

/**
 * GET /api/moved-files/summary
 * Get moved files daily summary with statistics
 * Query params: date (optional, YYYY-MM-DD format, defaults to today)
 */
router.get('/summary', getMovedFilesSummary);

/**
 * GET /api/moved-files/failed
 * Get failed file transfers with error details
 * Query params: date (optional, YYYY-MM-DD format, defaults to today)
 */
router.get('/failed', getFailedTransfers);

export default router;
