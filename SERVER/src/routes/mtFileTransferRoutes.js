import express from "express";
import {
  processMTFiles,
  getMTDashboardStats,
  getMTStatsByDate,
  getDiagnosticBackupData,
  getMTTodaysFiles,
  getMTPendingFiles,
  getMTFilesByCurrency,
  printMTFiles,
  printMTFilesFromDestination,
  markMTAsPrinted,
  getMTPrintingAnalyticsByCurrency,
  getFolderPaths,
  createFolderPaths,
  updateFolderPaths,
  getAnalytics,
  getFilesByStatus
} from "../controllers/mtReportController.js";
import { manualPrintHandler, printMtFileById } from '../services/printer/manualPrintService.js';

const router = express.Router();

// ====================================
// Path Configuration Management
// ====================================

// Get all active MT path configurations
router.get("/getFolderPaths", getFolderPaths);

// Create new MT path configuration
router.post("/createFolderPaths", createFolderPaths);

// Update MT path configuration
router.patch("/updateFolderPaths/:id", updateFolderPaths);

// ====================================
// File Processing
// ====================================

// Process MT files (supports configurationName or direct paths)
router.post("/process", processMTFiles);

// Get dashboard stats for MT files (today)
router.get("/dashboard-stats", getMTDashboardStats);

// Get MT stats for a specific date
router.get("/stats-by-date", getMTStatsByDate);

// DIAGNOSTIC: Check backup data integrity
router.get("/diagnostic-backup-data", getDiagnosticBackupData);

// Get today's MT files
router.get("/todays-files", getMTTodaysFiles);

// Get pending MT files
router.get("/pending-files", getMTPendingFiles);

// Get MT files by currency
router.get("/files-by-currency/:currency", getMTFilesByCurrency);

// ====================================
// Printing Operations
// ====================================

// Print MT files
router.post("/print", printMTFiles);
// Manual print of one MT file (fallback when auto-print fails)
router.post("/print/:id", manualPrintHandler(printMtFileById));

// Print MT files from destination folder (no conversion)
router.post("/print-from-destination", printMTFilesFromDestination);

// Mark individual MT file as printed
router.patch("/:id/mark-printed", markMTAsPrinted);

// Get printing analytics by currency
router.get("/printing-by-currency", getMTPrintingAnalyticsByCurrency);


router.get("/getAnalytics", getAnalytics);

// GET /mtFileTransfer/files-by-status - Get files filtered by status (total/success/pending/failed)
router.get("/files-by-status", getFilesByStatus);

export default router;
