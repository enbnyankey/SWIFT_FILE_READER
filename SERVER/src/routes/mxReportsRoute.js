import express from "express";
import {
  getDashboardStats,
  getAnalytics,
  getPrintingAnalyticsByCurrency,
  getPrintedFiles,
  printConvertedFiles,
  markAsPrinted,
  getFilesByCurrency,
  // getPendingFilesCount,
  getPendingFiles,
  getFileReferences,
  // getBackupFilesStats,
  getAllOutgoingFiles,
  getStatsByDate,
  // getFilesByDate,
  getFolderSize,
  getFilesByStatus,
  getFilesByStatusUnified
} from "../controllers/mxReportsController.js";
import { manualPrintHandler, printMxFileById } from '../services/printer/manualPrintService.js';

const router = express.Router();

// GET /api/mx-reports/dashboard-stats - Get dashboard statistics
router.get("/dashboard-stats", getDashboardStats);

// GET /api/mx-reports/analytics - Get analytics data for charts
router.get("/analytics", getAnalytics);

// GET /api/mx-reports/printing-by-currency - Get printing analytics by currency
router.get("/printing-currency", getPrintingAnalyticsByCurrency);

// GET /api/mx-reports/printed - Get all printed files
router.get("/printed", getPrintedFiles);

// POST /api/mx-reports/print-converted - Print already converted files
router.post("/print-converted", printConvertedFiles);

// POST /api/mx-reports/mark-printed/:id - Mark specific file as printed
router.post("/mark-printed/:id", markAsPrinted);
// Manual print of one MX file (fallback when auto-print fails)
router.post("/print/:id", manualPrintHandler(printMxFileById));

// GET /api/mx-reports/by-currency/:currency - Get files by currency
router.get("/by-currency/:currency", getFilesByCurrency);

// GET /api/mx-reports/pending-count - Get count of pending files in source folder
// router.get("/pending-count", getPendingFilesCount);

// GET /api/mx-reports/pending - Get list of pending files in source folder
router.get("/pending", getPendingFiles);

// GET /api/mx-reports/file-references - Get list of files and their transfer references
router.get("/file-references", getFileReferences);

// Get /api/mx-reports/backup-f iles - Get list of backup files and their references
// router.get("/backup-files", getBackupFilesStats);

router.get("/allFiles", getAllOutgoingFiles);

router.get("/stats-by-date", getStatsByDate);

router.get("/folder-size", getFolderSize);

// GET /api/mx-reports/files-by-status - Get files filtered by status (total/success/pending/failed)
router.get("/files-by-status", getFilesByStatus);

// GET /api/mx-reports/files-by-status-unified - Get files from both MT and MX systems combined
router.get("/files-by-status-unified", getFilesByStatusUnified);

export default router;
