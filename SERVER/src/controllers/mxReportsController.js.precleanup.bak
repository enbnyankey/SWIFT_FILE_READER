import { pgConnectionConfig } from "../utilities/pgConnectionConfig.js";
import { initiatePrintJob } from "../utilities/printJobInitiator.js";
import fs from "fs/promises";
import dotenv from "dotenv";
import path from "path";
// import { getPrintersForInternalUse } from "../services/configuration/printPathConfigService.js";
import { getPrintPathForInternalUse } from "./tbPrintPathsController.js";
import { getPrintersForInternalUse } from "./tbPrinterController.js";

dotenv.config();

// export const getDashboardStats = async (req, res) => {
//   try {
//     // Query 1: Total counts
//     const totalQuery = `
//         SELECT
//             COUNT(*) as total_files,
//             COUNT(CASE WHEN is_printed = 'F' THEN 1 END) as printed_files,
//             COUNT(CASE WHEN is_printed = 'T' THEN 1 END) as pending_print,
//             COUNT(CASE WHEN print_attempt_count > 1 AND is_printed = 'T' THEN 1 END) as failed_prints
//         FROM TB_MX_DETAILS
//         `;

//     // Query 2: Currency breakdown
//     const currencyQuery = `
//         SELECT
//             currency,
//             COUNT(*) as count,
//             SUM(CASE WHEN is_printed = 'T' THEN 1 ELSE 0 END) as printed_count
//         FROM TB_MX_DETAILS
//         WHERE currency IS NOT NULL
//         GROUP BY currency
//         ORDER BY count DESC
//         `;

//     // Query 3: Recent files
//     const recentQuery = `
//           SELECT
//               mx_id,
//               creditor_account,
//               debtor_account,
//               message_type,
//               file_name,
//               file_path,
//               currency,
//               amount,
//               is_printed,
//               created_at,
//               printed_at
//           FROM TB_MX_DETAILS
//           ORDER BY created_at DESC
//           LIMIT 10
//         `;

//     const TodayQuery = ` SELECT
//     mx_id,
//     creditor_account,
//     debtor_account,
//     message_type,
//     file_name,
//     file_path,
//     currency,
//     amount,
//     is_printed,
//     created_at,
//     printed_at
// FROM TB_MX_DETAILS
// WHERE created_at >= CURRENT_DATE
//   AND created_at < CURRENT_DATE + INTERVAL '1 day'
// ORDER BY created_at DESC
// LIMIT 10;
//         `;

//     const backupQuery = `
//         SELECT DISTINCT
//             fr.file_ref_id,
//             fr.file_name,
//             fr.transfer_reference,
//             fr.created_at,
//             mx.mx_id,
//             mx.is_printed,
//             ft.transfer_status
//         FROM TB_FILE_REFERENCES fr
//         INNER JOIN TB_MX_DETAILS mx ON fr.file_name = mx.file_name
//         INNER JOIN TB_FILE_TRANSFER_AND_AUDIT_LOGS ft ON mx.file_name = ft.file_name
//         WHERE mx.is_printed = 'F'
//         AND ft.transfer_status = 'Success'
//         ORDER BY fr.created_at DESC
//         LIMIT 10
//         `;

//     const backupCountQuery = `
//         SELECT
//             COUNT(DISTINCT fr.file_ref_id) as total_backup_files,
//             COUNT(DISTINCT fr.transfer_reference) as unique_transfers,
//             MAX(fr.created_at) as latest_backup
//         FROM TB_FILE_REFERENCES fr
//         INNER JOIN TB_MX_DETAILS mx ON fr.file_name = mx.file_name
//         INNER JOIN TB_FILE_TRANSFER_AND_AUDIT_LOGS ft ON mx.file_name = ft.file_name
//         WHERE mx.is_printed = 'F'
//         AND ft.transfer_status = 'Success'
//         `;

//     // Query 5: Moved files today (detailed)
//     const movedFilesQuery = `
//       SELECT
//         source_path,
//         destination_path,
//         file_name,
//         transfer_status,
//         COALESCE(file_size, 0) AS file_size,
//         created_at
//       FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS
//       WHERE DATE(created_at) = CURRENT_DATE
//       ORDER BY created_at DESC
//     `;

//     // Query 6: Pending prints (is_printed = 'T')
//     const pendingPrintsQuery = `
//         SELECT
//             COUNT(*) as total_pending,
//             COUNT(DISTINCT currency) as unique_currencies,
//             COALESCE(SUM(amount), 0) as total_amount
//         FROM TB_MX_DETAILS
//         WHERE is_printed = 'T'
//         AND DATE(created_at) = CURRENT_DATE
//         `;

//     // Query 7: Today's printed files (is_printed = 'F' means it WAS printed)
//     const todayPrintedQuery = `
//         SELECT
//             COUNT(*) as total_printed_today,
//             COUNT(DISTINCT currency) as unique_currencies,
//             COALESCE(SUM(amount), 0) as total_amount
//         FROM TB_MX_DETAILS
//         WHERE is_printed = 'F'
//         AND DATE(printed_at) = CURRENT_DATE
//         `;
//     const dailyTotalStatsQuery = `
//     SELECT
//         COUNT(*) as total_files 
//     FROM TB_MX_DETAILS
//     WHERE DATE(created_at) = CURRENT_DATE
//     `;
//     // NEW: Daily stats for printed files
//     const dailyPrintedStatsQuery = `
//         SELECT
//             COUNT(*) as total_printed,
//             COUNT(DISTINCT currency) as unique_currencies,
//             COALESCE(SUM(amount), 0) as total_amount
//         FROM TB_MX_DETAILS
//         WHERE is_printed = 'F'
//         AND DATE(printed_at) = CURRENT_DATE
//         `;

//     // NEW: Daily stats for pending files
//     const dailyPendingStatsQuery = `
//         SELECT
//             COUNT(*) as total_pending,
//             COUNT(DISTINCT currency) as unique_currencies,
//             COALESCE(SUM(amount), 0) as total_amount
//         FROM TB_MX_DETAILS
//         WHERE is_printed = 'T'
//         AND DATE(created_at) = CURRENT_DATE
//         `;

//     // NEW: Daily stats for failed prints
//     const dailyFailedStatsQuery = `
//         SELECT
//             COUNT(*) as total_failed,
//             COUNT(DISTINCT currency) as unique_currencies,
//             COALESCE(SUM(amount), 0) as total_amount
//         FROM TB_MX_DETAILS
//         WHERE print_attempt_count > 1 
//         AND is_printed = 'T'
//         AND DATE(created_at) = CURRENT_DATE
//         `;

//     // NEW: Daily stats for moved files
//     const dailyMovedStatsQuery = `
//         SELECT
//             COUNT(*) as total_moved,
//             COUNT(*) FILTER (WHERE transfer_status = 'Success') as successful_moves,
//             COUNT(*) FILTER (WHERE transfer_status != 'Success') as failed_moves,
//             COALESCE(SUM(file_size), 0) as total_size_bytes
//         FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS
//         WHERE DATE(created_at) = CURRENT_DATE
//         AND file_name LIKE '%.xml'
//         `;

//     const dailyTransactionsQuery = `
//         SELECT
//             COUNT(*) as total_transactions,
//             SUM(amount) as total_amount
//         FROM TB_MX_DETAILS
//         WHERE DATE(created_at) = CURRENT_DATE
//         `;

//     const movedCountQuery = `
//          SELECT
//           COUNT(*) FILTER (WHERE transfer_status = 'Success') AS total_moved_files,
//           COUNT(*) FILTER (
//             WHERE transfer_status = 'Success'
//             AND DATE(created_at) = CURRENT_DATE
//           ) AS moved_files_today
//         FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS
//         where file_name LIKE '%.xml'
//     `;

//     const [
//       totalResult,
//       currencyResult,
//       recentResult,
//       todayResult,
//       backupResult,
//       backupCountResult,
//       movedFilesResult,
//       pendingPrintsResult,
//       dailyTotalStatsResult,
//       todayPrintedResult,
//       dailyTransactionsResult,
//       movedCountResult,
//       dailyPrintedStatsResult,
//       dailyPendingStatsResult,
//       dailyFailedStatsResult,
//       dailyMovedStatsResult,
     
//     ] = await Promise.all([
//       pgConnectionConfig.query(totalQuery),
//       pgConnectionConfig.query(currencyQuery),
//       pgConnectionConfig.query(recentQuery),
//       pgConnectionConfig.query(TodayQuery),
//       pgConnectionConfig.query(backupQuery),
//       pgConnectionConfig.query(backupCountQuery),
//       pgConnectionConfig.query(movedFilesQuery),
//       pgConnectionConfig.query(pendingPrintsQuery),
//       pgConnectionConfig.query(todayPrintedQuery),
//       pgConnectionConfig.query(dailyTransactionsQuery),
//       pgConnectionConfig.query(movedCountQuery),
//       pgConnectionConfig.query(dailyTotalStatsQuery),
//       pgConnectionConfig.query(dailyPrintedStatsQuery),
//       pgConnectionConfig.query(dailyPendingStatsQuery),
//       pgConnectionConfig.query(dailyFailedStatsQuery),
//       pgConnectionConfig.query(dailyMovedStatsQuery),
      
//     ]);

//     const stats = totalResult.rows[0];
//     const movedFilesData = movedFilesResult.rows;
//     const pendingStats = pendingPrintsResult.rows[0];
//     const todayPrintedStats = todayPrintedResult.rows[0];
//     const dailyStats = dailyTransactionsResult.rows[0];
//     const movedStatsCounts = movedCountResult.rows[0];
//     const dailyTotalStats = dailyTotalStatsResult.rows[0];
//     const dailyPrintedStats = dailyPrintedStatsResult.rows[0];
//     const dailyPendingStats = dailyPendingStatsResult.rows[0];
//     const dailyFailedStats = dailyFailedStatsResult.rows[0];
//     const dailyMovedStats = dailyMovedStatsResult.rows[0];
    

//     // Verify moved files exist in destination
//     let movedStats = {
//       total_moved: 0,
//       successful_moves: 0,
//       failed_moves: 0,
//       verified_moved: 0,
//       not_verified: 0,
//       total_size_bytes: 0,
//     };

//     try {

//       const fs = await import("fs/promises");
//       for (const file of movedFilesData) {
//         movedStats.total_moved++;
//         movedStats.total_size_bytes += parseInt(file.file_size) || 0;

//         if (file.transfer_status === "Success") {
//           movedStats.successful_moves++;

//           // Verify file exists in destination
//           try {
//             const destPath = file.destination_path;
//             await fs.stat(destPath);
//             movedStats.verified_moved++;
//           } catch (error) {
//             movedStats.not_verified++;
//           }
//         } else {
//           movedStats.failed_moves++;
//         }
//       }
//     } catch (error) {
//       console.error("Error verifying files:", error);
//     }

//     // Get pending files count from source folder
//     let pendingSourceCount = 0;
//     try {
//       const fs = await import("fs/promises");
//       const path = await import("path");
//       const getPathConfig = await getPrintPathForInternalUse(pgConnectionConfig);
//       const sourceFolder = getPathConfig?.sourcePath || process.env.AUTO_START_SOURCE_PATH;
//       try {
//         const files = await fs.readdir(sourceFolder);
//         pendingSourceCount = files.filter(
//           (file) => file.endsWith(".xml") || file.endsWith(".txt"),
//         ).length;
//       } catch (error) {
//         if (error.code !== "ENOENT") {
//           console.error("Error reading source folder:", error);
//         }
//         pendingSourceCount = 0;
//       }
//     } catch (error) {
//       console.error("Error importing fs/promises:", error);
//       pendingSourceCount = 0;
//     }

//     res.json({
//       success: true,
//       data: {
//         totals: {
//           total_files: parseInt(stats.total_files) || 0,
//           printed_files: parseInt(stats.printed_files) || 0,
//           pending_print: parseInt(stats.pending_print) || 0,
//           failed_prints: parseInt(stats.failed_prints) || 0,
//         },
//         moved_files_today: {
//           total_moved_files: Number(movedStatsCounts.total_moved_files),
//           moved_files_today: Number(movedStatsCounts.moved_files_today),
//         },
//         pending_prints_today: {
//           total_pending: parseInt(pendingStats.total_pending) || 0,
//           unique_currencies: parseInt(pendingStats.unique_currencies) || 0,
//           total_amount: parseFloat(pendingStats.total_amount) || 0,
//         },
//         printed_files_today: {
//           total_printed_today:
//             parseInt(todayPrintedStats.total_printed_today) || 0,
//           unique_currencies: parseInt(todayPrintedStats.unique_currencies) || 0,
//           total_amount: parseFloat(todayPrintedStats.total_amount) || 0,
//         },
//         // NEW: Daily stats section
//         daily_stats: {
//           printed: {
//             total_printed: parseInt(dailyPrintedStats.total_printed) || 0,
//             unique_currencies:
//               parseInt(dailyPrintedStats.unique_currencies) || 0,
//             total_amount: parseFloat(dailyPrintedStats.total_amount) || 0,
//           },
//           pending: {
//             total_pending: parseInt(dailyPendingStats.total_pending) || 0,
//             unique_currencies:
//               parseInt(dailyPendingStats.unique_currencies) || 0,
//             total_amount: parseFloat(dailyPendingStats.total_amount) || 0,
//           },
//           failed: {
//             total_failed: parseInt(dailyFailedStats.total_failed) || 0,
//             unique_currencies:
//               parseInt(dailyFailedStats.unique_currencies) || 0,
//             total_amount: parseFloat(dailyFailedStats.total_amount) || 0,
//           },
//           moved: {
//             total_moved: parseInt(dailyMovedStats.total_moved) || 0,
//             successful_moves: parseInt(dailyMovedStats.successful_moves) || 0,
//             failed_moves: parseInt(dailyMovedStats.failed_moves) || 0,
//             total_size_bytes: parseInt(dailyMovedStats.total_size_bytes) || 0,
//           },
//           total: {
//             total_files: parseInt(dailyTotalStats.total_files) || 0,
//           },
//         },
//         daily_transactions: {
//           by_currency: currencyResult.rows,
//           recent_files: recentResult.rows,
//           todays_files: todayResult.rows,
//           backup_files: backupResult.rows,
//           backup_stats: backupCountResult.rows[0],
//         },
//         pending_files_in_source: pendingSourceCount,
//       },
//     });
//   } catch (error) {
//     console.error("Error fetching dashboard stats:", error);
//     res.status(500).json({
//       success: false,
//       errorMessage: error.message,
//     });
//   }
// };

export const getDashboardStats = async (req, res) => {
  try {
    // Extract date from query parameters, default to today
    const dateParam = req.query.date;
    const targetDate = dateParam || new Date().toISOString().split('T')[0];
    
    console.log(`[getDashboardStats] Fetching stats for date:`, targetDate);

    const totalQuery = `
        SELECT
            COUNT(*) as total_files,
            COUNT(CASE WHEN is_printed = 'F' THEN 1 END) as printed_files,
            COUNT(CASE WHEN is_printed = 'T' THEN 1 END) as pending_print,
            COUNT(CASE WHEN print_attempt_count > 1 AND is_printed = 'T' THEN 1 END) as failed_prints
        FROM TB_MX_DETAILS
        WHERE DATE(created_at) = $1
        `;

    const currencyQuery = `
        SELECT
            currency,
            COUNT(*) as count,
            SUM(CASE WHEN is_printed = 'T' THEN 1 ELSE 0 END) as printed_count
        FROM TB_MX_DETAILS
        WHERE currency IS NOT NULL
        AND DATE(created_at) = $1
        GROUP BY currency
        ORDER BY count DESC
        `;

    const recentQuery = `
          SELECT
              mx.mx_id, mx.creditor_account, mx.debtor_account, mx.message_type,
              mx.file_name, mx.file_path, mx.currency, mx.amount, mx.is_printed, mx.created_at, mx.printed_at,
              fr.transfer_reference, ft.transfer_status
          FROM TB_MX_DETAILS mx
          LEFT JOIN TB_FILE_REFERENCES fr ON mx.file_name = fr.file_name
          LEFT JOIN TB_FILE_TRANSFER_AND_AUDIT_LOGS ft ON mx.file_name = ft.file_name
          WHERE DATE(mx.created_at) = $1
          ORDER BY mx.created_at DESC
          LIMIT 10
        `;

    const TodayQuery = `
        SELECT
            mx.mx_id, mx.creditor_account, mx.debtor_account, mx.message_type,
            mx.file_name, mx.file_path, mx.currency, mx.amount, mx.is_printed, mx.created_at, mx.printed_at,
            fr.transfer_reference, ft.transfer_status
        FROM TB_MX_DETAILS mx
        LEFT JOIN TB_FILE_REFERENCES fr ON mx.file_name = fr.file_name
        LEFT JOIN TB_FILE_TRANSFER_AND_AUDIT_LOGS ft ON mx.file_name = ft.file_name
        WHERE DATE(mx.created_at) = $1
        ORDER BY mx.created_at DESC
        LIMIT 10
        `;

    const backupQuery = `
        SELECT DISTINCT
            fr.file_ref_id, fr.file_name, fr.transfer_reference, fr.created_at,
            mx.mx_id, mx.is_printed, ft.transfer_status
        FROM TB_FILE_REFERENCES fr
        INNER JOIN TB_MX_DETAILS mx ON fr.file_name = mx.file_name
        INNER JOIN TB_FILE_TRANSFER_AND_AUDIT_LOGS ft ON mx.file_name = ft.file_name
        WHERE mx.is_printed = 'F'
        AND ft.transfer_status = 'Success'
        AND DATE(mx.created_at) = $1
        ORDER BY fr.created_at DESC
        LIMIT 10
        `;

    const backupCountQuery = `
        SELECT
            COUNT(DISTINCT fr.file_ref_id) as total_backup_files,
            COUNT(DISTINCT fr.transfer_reference) as unique_transfers,
            MAX(fr.created_at) as latest_backup
        FROM TB_FILE_REFERENCES fr
        INNER JOIN TB_MX_DETAILS mx ON fr.file_name = mx.file_name
        INNER JOIN TB_FILE_TRANSFER_AND_AUDIT_LOGS ft ON mx.file_name = ft.file_name
        WHERE mx.is_printed = 'F'
        AND ft.transfer_status = 'Success'
        AND DATE(mx.created_at) = $1
        `;

    const movedFilesQuery = `
        SELECT
            source_path, destination_path, file_name,
            transfer_status, COALESCE(file_size, 0) AS file_size, created_at
        FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS
        WHERE DATE(created_at) = $1
        ORDER BY created_at DESC
        `;

    const pendingPrintsQuery = `
        SELECT
            COUNT(*) as total_pending,
            COUNT(DISTINCT currency) as unique_currencies,
            COALESCE(SUM(amount), 0) as total_amount
        FROM TB_MX_DETAILS
        WHERE is_printed = 'T'
        AND DATE(created_at) = $1
        `;

    const todayPrintedQuery = `
        SELECT
            COUNT(*) as total_printed_today,
            COUNT(DISTINCT currency) as unique_currencies,
            COALESCE(SUM(amount), 0) as total_amount
        FROM TB_MX_DETAILS
        WHERE is_printed = 'F'
        AND DATE(printed_at) = $1
        `;

    const dailyTransactionsQuery = `
        SELECT
            COUNT(*) as total_transactions,
            SUM(amount) as total_amount
        FROM TB_MX_DETAILS
        WHERE DATE(created_at) = $1
        `;

    // Count unique successfully moved MX files for the selected date.
    // This prevents retry logs from inflating moved counts above total files.
    const movedCountQuery = `
      WITH successful_moves AS (
        SELECT DISTINCT ON (ft.file_name)
          ft.file_name,
          ft.created_at
        FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS ft
        WHERE ft.transfer_status = 'Success'
          AND ft.file_name LIKE '%.xml'
          AND DATE(ft.created_at) = $1
        ORDER BY ft.file_name, ft.created_at DESC
      )
      SELECT
        COUNT(*) AS total_moved_files,
        COUNT(*) AS moved_files_today
      FROM successful_moves sm
      INNER JOIN TB_MX_DETAILS mx ON mx.file_name = sm.file_name
      WHERE DATE(mx.created_at) = $1
      `;

    const dailyTotalStatsQuery = `
        SELECT COUNT(*) as total_files
        FROM TB_MX_DETAILS
        WHERE DATE(created_at) = $1
        `;

    const dailyPrintedStatsQuery = `
        SELECT
            COUNT(*) as total_printed,
            COUNT(DISTINCT currency) as unique_currencies,
            COALESCE(SUM(amount), 0) as total_amount
        FROM TB_MX_DETAILS
        WHERE is_printed = 'F'
        AND DATE(printed_at) = $1
        `;

    const dailyPendingStatsQuery = `
        SELECT
            COUNT(*) as total_pending,
            COUNT(DISTINCT currency) as unique_currencies,
            COALESCE(SUM(amount), 0) as total_amount
        FROM TB_MX_DETAILS
        WHERE is_printed = 'T'
        AND DATE(created_at) = $1
        `;

    const dailyFailedStatsQuery = `
        SELECT
            COUNT(*) as total_failed,
            COUNT(DISTINCT currency) as unique_currencies,
            COALESCE(SUM(amount), 0) as total_amount
        FROM TB_MX_DETAILS
        WHERE print_attempt_count > 1
        AND is_printed = 'T'
        AND DATE(created_at) = $1
        `;

    const dailyMovedStatsQuery = `
      WITH daily_logs AS (
        SELECT
          ft.file_name,
          ft.transfer_status,
          COALESCE(ft.file_size, 0) AS file_size,
          ROW_NUMBER() OVER (
            PARTITION BY ft.file_name
            ORDER BY ft.created_at DESC
          ) AS rn
        FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS ft
        INNER JOIN TB_MX_DETAILS mx ON mx.file_name = ft.file_name
        WHERE DATE(ft.created_at) = $1
          AND DATE(mx.created_at) = $1
          AND ft.file_name LIKE '%.xml'
      )
      SELECT
        COUNT(*) as total_moved,
        COUNT(*) FILTER (WHERE transfer_status = 'Success') as successful_moves,
        COUNT(*) FILTER (WHERE transfer_status != 'Success') as failed_moves,
        COALESCE(SUM(file_size), 0) as total_size_bytes
      FROM daily_logs
      WHERE rn = 1
      `;

    // ✅ Destructuring order matches Promise.all order exactly — each variable
    //    is numbered to make future edits easy to verify
    const [
      totalResult,             // 1
      currencyResult,          // 2
      recentResult,            // 3
      todayResult,             // 4
      backupResult,            // 5
      backupCountResult,       // 6
      movedFilesResult,        // 7
      pendingPrintsResult,     // 8
      todayPrintedResult,      // 9
      dailyTransactionsResult, // 10
      movedCountResult,        // 11
      dailyTotalStatsResult,   // 12
      dailyPrintedStatsResult, // 13
      dailyPendingStatsResult, // 14
      dailyFailedStatsResult,  // 15
      dailyMovedStatsResult,   // 16
    ] = await Promise.all([
      pgConnectionConfig.query(totalQuery, [targetDate]),             // 1
      pgConnectionConfig.query(currencyQuery, [targetDate]),          // 2
      pgConnectionConfig.query(recentQuery, [targetDate]),            // 3
      pgConnectionConfig.query(TodayQuery, [targetDate]),             // 4
      pgConnectionConfig.query(backupQuery, [targetDate]),            // 5
      pgConnectionConfig.query(backupCountQuery, [targetDate]),       // 6
      pgConnectionConfig.query(movedFilesQuery, [targetDate]),        // 7
      pgConnectionConfig.query(pendingPrintsQuery, [targetDate]),     // 8
      pgConnectionConfig.query(todayPrintedQuery, [targetDate]),      // 9
      pgConnectionConfig.query(dailyTransactionsQuery, [targetDate]), // 10
      pgConnectionConfig.query(movedCountQuery, [targetDate]),        // 11
      pgConnectionConfig.query(dailyTotalStatsQuery, [targetDate]),   // 12
      pgConnectionConfig.query(dailyPrintedStatsQuery, [targetDate]), // 13
      pgConnectionConfig.query(dailyPendingStatsQuery, [targetDate]), // 14
      pgConnectionConfig.query(dailyFailedStatsQuery, [targetDate]),  // 15
      pgConnectionConfig.query(dailyMovedStatsQuery, [targetDate]),   // 16
    ]);

    const stats             = totalResult.rows[0];
    const movedFilesData    = movedFilesResult.rows;
    const pendingStats      = pendingPrintsResult.rows[0];
    const todayPrintedStats = todayPrintedResult.rows[0];
    const dailyStats        = dailyTransactionsResult.rows[0];
    const movedStatsCounts  = movedCountResult.rows[0];
    const dailyTotalStats   = dailyTotalStatsResult.rows[0];
    const dailyPrintedStats = dailyPrintedStatsResult.rows[0];
    const dailyPendingStats = dailyPendingStatsResult.rows[0];
    const dailyFailedStats  = dailyFailedStatsResult.rows[0];
    const dailyMovedStats   = dailyMovedStatsResult.rows[0];

    // Verify moved files exist in destination
    let movedStats = {
      total_moved: 0,
      successful_moves: 0,
      failed_moves: 0,
      verified_moved: 0,
      not_verified: 0,
      total_size_bytes: 0,
    };

    try {
      const fs = await import("fs/promises");
      for (const file of movedFilesData) {
        movedStats.total_moved++;
        movedStats.total_size_bytes += parseInt(file.file_size) || 0;

        if (file.transfer_status === "Success") {
          movedStats.successful_moves++;
          try {
            await fs.stat(file.destination_path);
            movedStats.verified_moved++;
          } catch {
            movedStats.not_verified++;
          }
        } else {
          movedStats.failed_moves++;
        }
      }
    } catch (error) {
      console.error("Error verifying files:", error);
    }

    // Get pending files count from source folder
    let pendingSourceCount = 0;
    try {
      const fs = await import("fs/promises");
      const getPathConfig = await getPrintPathForInternalUse(pgConnectionConfig);
      const sourceFolder = getPathConfig?.sourcePath || process.env.AUTO_START_SOURCE_PATH;
      try {
        const files = await fs.readdir(sourceFolder);
        pendingSourceCount = files.filter(
          (file) => file.endsWith(".xml") || file.endsWith(".txt"),
        ).length;
      } catch (error) {
        if (error.code !== "ENOENT") {
          console.error("Error reading source folder:", error);
        }
        pendingSourceCount = 0;
      }
    } catch (error) {
      console.error("Error importing fs/promises:", error);
      pendingSourceCount = 0;
    }

    res.json({
      success: true,
      data: {
        totals: {
          total_files:   parseInt(stats.total_files)   || 0,
          printed_files: parseInt(stats.printed_files) || 0,
          pending_print: parseInt(stats.pending_print) || 0,
          failed_prints: parseInt(stats.failed_prints) || 0,
        },
        moved_files_today: {
          total_moved_files: Number(movedStatsCounts.total_moved_files),
          moved_files_today: Number(movedStatsCounts.moved_files_today),
        },
        pending_prints_today: {
          total_pending:     parseInt(pendingStats.total_pending)     || 0,
          unique_currencies: parseInt(pendingStats.unique_currencies) || 0,
          total_amount:      parseFloat(pendingStats.total_amount)    || 0,
        },
        printed_files_today: {
          total_printed_today: parseInt(todayPrintedStats.total_printed_today) || 0,
          unique_currencies:   parseInt(todayPrintedStats.unique_currencies)   || 0,
          total_amount:        parseFloat(todayPrintedStats.total_amount)      || 0,
        },
        daily_stats: {
          total: {
            total_files: parseInt(dailyTotalStats.total_files) || 0,
          },
          printed: {
            total_printed:     parseInt(dailyPrintedStats.total_printed)     || 0,
            unique_currencies: parseInt(dailyPrintedStats.unique_currencies) || 0,
            total_amount:      parseFloat(dailyPrintedStats.total_amount)    || 0,
          },
          pending: {
            total_pending:     parseInt(dailyPendingStats.total_pending)     || 0,
            unique_currencies: parseInt(dailyPendingStats.unique_currencies) || 0,
            total_amount:      parseFloat(dailyPendingStats.total_amount)    || 0,
          },
          failed: {
            total_failed:      parseInt(dailyFailedStats.total_failed)      || 0,
            unique_currencies: parseInt(dailyFailedStats.unique_currencies) || 0,
            total_amount:      parseFloat(dailyFailedStats.total_amount)    || 0,
          },
          moved: {
            total_moved:      parseInt(dailyMovedStats.total_moved)      || 0,
            successful_moves: parseInt(dailyMovedStats.successful_moves) || 0,
            failed_moves:     parseInt(dailyMovedStats.failed_moves)     || 0,
            total_size_bytes: parseInt(dailyMovedStats.total_size_bytes) || 0,
          },
        },
        daily_transactions: {
          by_currency:  currencyResult.rows,
          recent_files: recentResult.rows,
          todays_files: todayResult.rows,
          backup_files: backupResult.rows,
          backup_stats: backupCountResult.rows[0],
        },
        pending_files_in_source: pendingSourceCount,
      },
    });
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};
// Cache for folder size calculations
const folderSizeCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Clear cache on startup
folderSizeCache.clear();
console.log('[STARTUP] Folder size cache cleared');

// Utility function to calculate folder size
const calculateFolderSizeUtil = async (folderPath) => {
  try {
    const fs = await import('fs/promises');
    const path = await import('path');

    // Check cache first
    const cacheKey = folderPath.toLowerCase();
    if (folderSizeCache.has(cacheKey)) {
      const cached = folderSizeCache.get(cacheKey);
      if (Date.now() - cached.timestamp < CACHE_TTL) {
        console.log(`[CACHE HIT] Folder size for: ${folderPath}`);
        return cached.data;
      } else {
        folderSizeCache.delete(cacheKey);
      }
    }

    const calculateFolderSize = async (dirPath, visitedInodes = new Set()) => {
      let totalSize = 0;
      let fileCount = 0;
      
      try {
        const files = await fs.readdir(dirPath, { withFileTypes: true });
        console.log(`[calculateFolderSize] Directory: ${dirPath}, Items found: ${files.length}`);

        for (const file of files) {
          const fullPath = path.join(dirPath, file.name);
          try {
            // Get file stats
            const stats = await fs.stat(fullPath);

            // Skip symlinks to prevent infinite loops
            if (stats.isSymbolicLink()) {
              continue;
            }

            // Track inodes to prevent circular references
            const inode = `${stats.dev}-${stats.ino}`;
            if (visitedInodes.has(inode)) {
              continue;
            }
            visitedInodes.add(inode);

            if (file.isDirectory()) {
              // Recursively calculate size of subdirectories
              totalSize += await calculateFolderSize(fullPath, visitedInodes);
            } else {
              // Add file size
              totalSize += stats.size;
              fileCount++;
              console.log(`[calculateFolderSize] File: ${file.name}, Size: ${stats.size} bytes`);
            }
          } catch (err) {
            console.error(`Error processing ${fullPath}:`, err.message);
          }
        }
      } catch (err) {
        console.error(`Error reading directory ${dirPath}:`, err.message);
      }

      console.log(`[calculateFolderSize] Done with ${dirPath}, Total size: ${totalSize}, Files: ${fileCount}`);
      return totalSize;
    };

    const totalSize = await calculateFolderSize(folderPath);

    console.log('[calculateFolderSizeUtil] Total size calculated:', totalSize, 'bytes');

    const result = {
      success: true,
      size: totalSize,
      sizeInKB: (totalSize / 1024).toFixed(2),
      sizeInMB: (totalSize / (1024 * 1024)).toFixed(2),
      sizeInGB: (totalSize / (1024 * 1024 * 1024)).toFixed(4),
    };

    console.log('[calculateFolderSizeUtil] Result object:', result);

    // Cache the result
    folderSizeCache.set(cacheKey, {
      data: result,
      timestamp: Date.now(),
    });

    return result;
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
};

// API endpoint handler for folder size
export const getFolderSize = async (req, res) => {
  try {
    const { path: folderPath } = req.query;

    console.log('[getFolderSize] Received path:', folderPath);

    if (!folderPath) {
      return res.status(400).json({
        success: false,
        error: "Missing 'path' query parameter. Example: ?path=C:/folder",
      });
    }

    // Verify the path exists before calculating
    const fs = await import('fs/promises');
    try {
      const stats = await fs.stat(folderPath);
      console.log('[getFolderSize] Path exists. Is directory:', stats.isDirectory());
      
      if (!stats.isDirectory()) {
        return res.status(400).json({
          success: false,
          error: "Path is not a directory",
        });
      }
    } catch (err) {
      console.error('[getFolderSize] Path access error:', err.message);
      return res.status(400).json({
        success: false,
        error: `Cannot access path: ${err.message}`,
      });
    }

    const result = await calculateFolderSizeUtil(folderPath);
    
    console.log('[getFolderSize] Calculation result:', result);

    if (!result.success) {
      return res.status(500).json({
        success: false,
        error: result.error,
      });
    }

    res.json(result);
  } catch (error) {
    console.error("Error calculating folder size:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};

export const getStatsByDate = async (req, res) => {
  try {
    const { date } = req.query;

    // Validate date
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        errorMessage: "Invalid or missing date. Use YYYY-MM-DD format.",
      });
    }

    // --- Parameterized queries using $1 ---
    const totalStatsQuery = `
      SELECT COUNT(*) as total_files
      FROM TB_MX_DETAILS
      WHERE DATE(created_at) = $1::date
    `;

    const printedStatsQuery = `
      SELECT
        COUNT(*) as total_printed,
        COUNT(DISTINCT currency) as unique_currencies,
        COALESCE(SUM(amount), 0) as total_amount
      FROM TB_MX_DETAILS
      WHERE is_printed = 'T'
        AND DATE(printed_at) = $1::date
    `;

    const pendingStatsQuery = `
      SELECT
        COUNT(*) as total_pending,
        COUNT(DISTINCT currency) as unique_currencies,
        COALESCE(SUM(amount), 0) as total_amount
      FROM TB_MX_DETAILS
      WHERE is_printed = 'T'
        AND DATE(created_at) = $1::date
    `;

    const failedStatsQuery = `
      SELECT
        COUNT(*) as total_failed,
        COUNT(DISTINCT currency) as unique_currencies,
        COALESCE(SUM(amount), 0) as total_amount
      FROM TB_MX_DETAILS
      WHERE print_attempt_count > 1
        AND is_printed = 'T'
        AND DATE(created_at) = $1::date
    `;

    const movedStatsQuery = `
      SELECT
        COUNT(*) as total_moved,
        COUNT(*) FILTER (WHERE transfer_status = 'Success') as successful_moves,
        COUNT(*) FILTER (WHERE transfer_status != 'Success') as failed_moves,
        COALESCE(SUM(file_size), 0) as total_size_bytes
      FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS ft
      INNER JOIN TB_MX_DETAILS mx ON ft.file_name = mx.file_name
      WHERE DATE(ft.created_at) = $1::date
    `;

    const transactionsQuery = `
      SELECT
        COUNT(*) as total_transactions,
        SUM(amount) as total_amount
      FROM TB_MX_DETAILS
      WHERE DATE(created_at) = $1::date
    `;

    // Files for that date
    const filesQuery = `
      SELECT
        mx.mx_id,
        mx.creditor_account,
        mx.debtor_account,
        mx.message_type,
        mx.file_name,
        mx.file_path,
        mx.currency,
        mx.amount,
        mx.is_printed,
        mx.created_at,
        mx.printed_at,
        fr.transfer_reference,
        ft.transfer_status
      FROM TB_MX_DETAILS mx
      LEFT JOIN TB_FILE_REFERENCES fr ON mx.file_name = fr.file_name
      LEFT JOIN TB_FILE_TRANSFER_AND_AUDIT_LOGS ft ON mx.file_name = ft.file_name
      WHERE DATE(mx.created_at) = $1::date
      ORDER BY mx.created_at DESC
    `;

    // Backup files for that date (printed AND successfully transferred)
    const backupFilesQuery = `
      SELECT DISTINCT
        fr.file_ref_id, fr.file_name, fr.transfer_reference, fr.created_at,
        mx.mx_id, mx.is_printed, ft.transfer_status
      FROM TB_FILE_REFERENCES fr
      INNER JOIN TB_MX_DETAILS mx ON fr.file_name = mx.file_name
      INNER JOIN TB_FILE_TRANSFER_AND_AUDIT_LOGS ft ON mx.file_name = ft.file_name
      WHERE mx.is_printed = 'F'
      AND ft.transfer_status = 'Success'
      AND DATE(mx.created_at) = $1::date
      ORDER BY fr.created_at DESC
      LIMIT 10
    `;

    // --- Run all in parallel, all bound to the same date ---
    const [
      totalResult,
      printedResult,
      pendingResult,
      failedResult,
      movedResult,
      transactionsResult,
      filesResult,
      backupFilesResult,
    ] = await Promise.all([
      pgConnectionConfig.query(totalStatsQuery, [date]),
      pgConnectionConfig.query(printedStatsQuery, [date]),
      pgConnectionConfig.query(pendingStatsQuery, [date]),
      pgConnectionConfig.query(failedStatsQuery, [date]),
      pgConnectionConfig.query(movedStatsQuery, [date]),
      pgConnectionConfig.query(transactionsQuery, [date]),
      pgConnectionConfig.query(filesQuery, [date]),
      pgConnectionConfig.query(backupFilesQuery, [date]),
    ]);

    // --- Extract rows ---
    const totalStats = totalResult.rows[0];
    const printedStats = printedResult.rows[0];
    const pendingStats = pendingResult.rows[0];
    const failedStats = failedResult.rows[0];
    const movedStats = movedResult.rows[0];
    const transactions = transactionsResult.rows[0];
    const files = filesResult.rows;
    const backupFiles = backupFilesResult.rows;

    // --- Response: same shape as daily_stats / yesterday_stats ---
    res.json({
      success: true,
      data: {
        date,
        stats: {
          total: {
            total_files: parseInt(totalStats.total_files) || 0,
          },
          printed: {
            total_printed: parseInt(printedStats.total_printed) || 0,
            unique_currencies: parseInt(printedStats.unique_currencies) || 0,
            total_amount: parseFloat(printedStats.total_amount) || 0,
          },
          pending: {
            total_pending: parseInt(pendingStats.total_pending) || 0,
            unique_currencies: parseInt(pendingStats.unique_currencies) || 0,
            total_amount: parseFloat(pendingStats.total_amount) || 0,
          },
          failed: {
            total_failed: parseInt(failedStats.total_failed) || 0,
            unique_currencies: parseInt(failedStats.unique_currencies) || 0,
            total_amount: parseFloat(failedStats.total_amount) || 0,
          },
          moved: {
            total_moved: parseInt(movedStats.total_moved) || 0,
            successful_moves: parseInt(movedStats.successful_moves) || 0,
            failed_moves: parseInt(movedStats.failed_moves) || 0,
            total_size_bytes: parseInt(movedStats.total_size_bytes) || 0,
          },
          transactions: {
            total_transactions: parseInt(transactions.total_transactions) || 0,
            total_amount: parseFloat(transactions.total_amount) || 0,
          },
        },
        files,
        daily_transactions: {
          backup_files: backupFiles,
        },
      },
    });
  } catch (error) {
    console.error("Error fetching stats by date:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

export const renameFileUsingTransRef = async (req, res) => {
  const { transferReference } = req.body;

  if (!transferReference) {
    return res.status(400).json({
      success: false,
      errorMessage: "transferReference is required",
    });
  }

  const client = await pgConnectionConfig.connect();

  try {
    await client.query("BEGIN");

    // Lock the latest row for this transfer reference
    const findFileQuery = `
      SELECT file_name, destination_path
      FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS
      WHERE transfer_reference = $1
      ORDER BY created_at DESC
      LIMIT 1
      FOR UPDATE;
    `;

    const result = await client.query(findFileQuery, [transferReference]);

    if (result.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        errorMessage: `No file found for transferReference: ${transferReference}`,
      });
    }

    const { file_name: oldFileName, destination_path: oldFilePath } =
      result.rows[0];

    const directory = path.dirname(oldFilePath);
    const extension = path.extname(oldFileName);

    const newFileName = `${transferReference}${extension}`;
    const newFilePath = path.join(directory, newFileName);

    // Ensure old file exists
    await fs.access(oldFilePath);

    // Prevent overwrite
    try {
      await fs.access(newFilePath);
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        errorMessage: "A file already exists with this transfer reference",
      });
    } catch {
      // OK – file does not exist
    }

    // Rename file
    await fs.rename(oldFilePath, newFilePath);

    // Update DB references
    await client.query(
      `
      UPDATE TB_FILE_TRANSFER_AND_AUDIT_LOGS
      SET file_name = $1,
          destination_path = $2
      WHERE transfer_reference = $3
      `,
      [newFileName, newFilePath, transferReference],
    );

    await client.query(
      `
      UPDATE TB_MX_DETAILS
      SET file_name = $1,
          file_path = $2
      WHERE file_name = $3
      `,
      [newFileName, newFilePath, oldFileName],
    );

    await client.query(
      `
      UPDATE TB_FILE_REFERENCES
      SET file_name = $1
      WHERE file_name = $2
        AND transfer_reference = $3
      `,
      [newFileName, oldFileName, transferReference],
    );

    await client.query("COMMIT");

    return res.json({
      success: true,
      message: "File renamed successfully",
      oldFileName,
      newFileName,
      newFilePath,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Rename failed:", error);

    return res.status(500).json({
      success: false,
      errorMessage: "Failed to rename file",
      error: error.message,
    });
  } finally {
    client.release();
  }
};

export const getAnalytics = async (req, res) => {
  try {
    const { date, days } = req.query;
    
    let query;
    let params = [];

    if (date) {
      // Filter by specific date
      query = `
        SELECT
            DATE(created_at) as date,
            COUNT(*) as total,
            COUNT(CASE WHEN is_printed = 'F' THEN 1 END) as printed
        FROM TB_MX_DETAILS
        WHERE DATE(created_at) = $1
        GROUP BY DATE(created_at)
        ORDER BY date ASC
      `;
      params = [date];
    } else {
      // Default to last 90 days if no dates provided
      const daysParam = parseInt(days) || 90;
      query = `
        SELECT
            DATE(created_at) as date,
            COUNT(*) as total,
            COUNT(CASE WHEN is_printed = 'F' THEN 1 END) as printed
        FROM TB_MX_DETAILS
        WHERE created_at >= CURRENT_DATE - INTERVAL '1 day' * $1
        GROUP BY DATE(created_at)
        ORDER BY date ASC
      `;
      params = [daysParam];
    }

    const result = await pgConnectionConfig.query(query, params);

    // Format data for chart: convert to ISO date strings
    const formattedData = result.rows.map((row) => ({
      date: new Date(row.date).toISOString().split("T")[0],
      total: parseInt(row.total) || 0,
      printed: parseInt(row.printed) || 0,
    }));

    res.json({
      success: true,
      data: formattedData,
    });
  } catch (error) {
    console.error("Error fetching analytics:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

// Get printing analytics by currency
export const getPrintingAnalyticsByCurrency = async (req, res) => {
  try {
    const query = `
        SELECT
            currency,
            COUNT(*) as total_files,
            COUNT(CASE WHEN is_printed = 'F' THEN 1 END) as printed_files,
            COUNT(CASE WHEN is_printed = 'T' THEN 1 END) as pending_files
        FROM TB_MX_DETAILS
        WHERE currency IS NOT NULL
        GROUP BY currency
        ORDER BY total_files DESC

        `;

    const dailyQuery = `
        SELECT
            currency,
            COUNT(*) as total_files,
            COUNT(CASE WHEN is_printed = 'F' THEN 1 END) as printed_files,
            COUNT(CASE WHEN is_printed = 'T' THEN 1 END) as pending_files
        FROM TB_MX_DETAILS
        WHERE currency IS NOT NULL
          AND DATE(created_at) = CURRENT_DATE
        GROUP BY currency
        ORDER BY total_files DESC
    `;

    const [result, dailyResult] = await Promise.all([
      pgConnectionConfig.query(query),
      pgConnectionConfig.query(dailyQuery),
    ]);

    // Format data for stacked bar chart
    const formattedData = result.rows.map((row) => ({
      currency: row.currency,
      printed: parseInt(row.printed_files) || 0,
      pending: parseInt(row.pending_files) || 0,
      total: parseInt(row.total_files) || 0,
    }));
    const dailyData = dailyResult.rows.map((row) => ({
      currency: row.currency,
      printed: parseInt(row.printed_files) || 0,
      pending: parseInt(row.pending_files) || 0,
      total: parseInt(row.total_files) || 0,
    }));

    res.json({
      success: true,
      data: formattedData,
      dailyData,
    });
  } catch (error) {
    console.error("Error fetching printing analytics by currency:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

export const getPrintedFiles = async (req, res) => {
  try {
    const { currency, limit = 100, offset = 0 } = req.query;
    let query = `
        SELECT
            mx_id,
            file_name,
            file_path,
            message_type,
            currency,
            amount,
            debtor_name,
            debtor_account,
            creditor_name,
            creditor_account,
            created_at,
            print_attempt_count
        FROM TB_MX_DETAILS
        WHERE is_printed = 'F'
        `;

    const params = [];
    let paramIndex = 1;

    if (currency) {
      query += ` AND currency = $${paramIndex}`;
      params.push(currency);
      paramIndex++;
    }

    query += ` ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${
      paramIndex + 1
    }`;
    params.push(parseInt(limit), parseInt(offset));

    const result = await pgConnectionConfig.query(query, params);

    // Get total count
    let countQuery =
      "SELECT COUNT(*) as total FROM TB_MX_DETAILS WHERE is_printed = 'F'";
    const countParams = [];
    if (currency) {
      countQuery += " AND currency = $1";
      countParams.push(currency);
    }

    const countResult = await pgConnectionConfig.query(countQuery, countParams);

    res.json({
      success: true,
      data: result.rows,
      total: parseInt(countResult.rows[0].total),
      limit: parseInt(limit),
      offset: parseInt(offset),
    });
  } catch (error) {
    console.error("Error fetching printed files:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

export const printConvertedFiles = async (req, res) => {
  try {
      const configData  = await getPrintersForInternalUse(pgConnectionConfig);
    const printerUrl = configData?.defaultPrinterUrl;

    const { fileIds, currency } = req.body;
    // const printerUrl = process.env.PRINTER_URL;

    if (!printerUrl) {
      return res.status(400).json({
        success: false,
        errorMessage: "Printer URL not configured in .env",
      });
    }

    // Get files to print
    let query =
      "SELECT mx_id, file_name, file_path FROM TB_MX_DETAILS WHERE is_printed = 'T'";
    const params = [];

    if (fileIds && fileIds.length > 0) {
      query += " AND mx_id = ANY($1)";
      params.push(fileIds);
    } else if (currency) {
      query += " AND currency = $1";
      params.push(currency);
    }

    const result = await pgConnectionConfig.query(query, params);
    const filesToPrint = result.rows;

    if (filesToPrint.length === 0) {
      return res.json({
        success: true,
        message: "No files to print",
        results: [],
      });
    }

    // Print each file
    const results = [];
    for (const file of filesToPrint) {
      try {
        // Check if file exists
        await fs.access(file.file_path);

        // Print the file
        const printResult = await initiatePrintJob({
          printerUrl,
          filePath: file.file_path,
          jobName: `MX Print - ${file.file_name}`,
          copies: 1,
          waitForCompletion: false,
        });

        // Mark as printed
        await pgConnectionConfig.query(
          `UPDATE TB_MX_DETAILS
                     SET is_printed = 'F',
                         printed_at = CURRENT_TIMESTAMP,
                         print_job_id = $1,
                         print_attempt_count = print_attempt_count + 1
                     WHERE mx_id = $2`,
          [printResult.jobId, file.mx_id],
        );

        results.push({
          mx_id: file.mx_id,
          file_name: file.file_name,
          success: true,
          job_id: printResult.jobId,
        });
      } catch (error) {
        console.error(`Error printing file ${file.file_name}:`, error);

        // Increment attempt count
        await pgConnectionConfig.query(
          "UPDATE TB_MX_DETAILS SET print_attempt_count = print_attempt_count + 1 WHERE mx_id = $1",
          [file.mx_id],
        );

        results.push({
          mx_id: file.mx_id,
          file_name: file.file_name,
          success: false,
          error: error.message,
        });
      }
    }

    const successCount = results.filter((r) => r.success).length;
    const failCount = results.length - successCount;

    res.json({
      success: true,
      message: `Printed ${successCount} files successfully, ${failCount} failed`,
      results,
    });
  } catch (error) {
    console.error("Error printing converted files:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

/**
 * Mark Specific File as Printed
 * Manually mark a file as printed
 */
export const markAsPrinted = async (req, res) => {
  try {
    const { id } = req.params;
    const { jobId } = req.body;

    const query = `
            UPDATE TB_MX_DETAILS
            SET is_printed = 'F',
                printed_at = CURRENT_TIMESTAMP,
                print_job_id = $1,
                print_attempt_count = print_attempt_count + 1
            WHERE mx_id = $2
            RETURNING *
        `;

    const result = await pgConnectionConfig.query(query, [jobId || null, id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        errorMessage: "File not found",
      });
    }

    res.json({
      success: true,
      message: "File marked as printed",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error marking as printed:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

export const getFilesByCurrency = async (req, res) => {
  try {
    const { currency } = req.params;
    const { printStatus, limit = 100, offset = 0 } = req.query;

    let query = `
            SELECT
                mx_id,
                file_name,
                message_type,
                currency,
                amount,
                debtor_name,
                debtor_account,
                creditor_name,
                creditor_account,
                is_printed,
                created_at,
                printed_at
            FROM TB_MX_DETAILS
            WHERE currency = $1
        `;

    const params = [currency];

    if (printStatus === "printed") {
      query += " AND is_printed = 'F'";
    } else if (printStatus === "unprinted") {
      query += " AND is_printed = 'T'";
    }

    query += ` ORDER BY created_at DESC LIMIT $2 OFFSET $3`;
    params.push(parseInt(limit), parseInt(offset));

    const result = await pgConnectionConfig.query(query, params);

    res.json({
      success: true,
      currency,
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Error fetching files by currency:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

// // Get count of pending files in source folder
// export const getPendingFilesCount = async (req, res) => {
//   try {
//     const fs = await import("fs/promises");
//     const path = await import("path");

//     // Get the source folder path from config or environment
//     const sourceFolder = process.env.AUTO_START_SOURCE_PATH;
//     try {
//       const files = await fs.readdir(sourceFolder);
//       // Count only XML and TXT files
//       const pendingFiles = files.filter(
//         (file) => file.endsWith(".xml") || file.endsWith(".txt")
//       );

//       res.json({
//         success: true,
//         data: {
//           pending_count: pendingFiles.length,
//           files: pendingFiles,
//         },
//       });
//     } catch (error) {
//       // If folder doesn't exist, return 0
//       if (error.code === "ENOENT") {
//         res.json({
//           success: true,
//           data: {
//             pending_count: 0,
//             files: [],
//           },
//         });
//       } else {
//         throw error;
//       }
//     }
//   } catch (error) {
//     console.error("Error fetching pending files count:", error);
//     res.status(500).json({
//       success: false,
//       errorMessage: error.message,
//     });
//   }
// };

// Get list of pending files in source folder
export const getPendingFiles = async (req, res) => {
  try {
    let query = `
        SELECT
            mx_id,
            file_name,
            file_path,
            message_type,
            currency,
            amount,
            message_id,
            debtor_name,
            debtor_account,
            creditor_name,
            creditor_account,
            is_printed,
            created_at
FROM TB_MX_DETAILS WHERE is_printed = 'T' ORDER BY created_at DESC`;
    const result = await pgConnectionConfig.query(query);

    res.json({
      success: true,
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Error fetching pending files:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};
/**
 * Get Backup Files Statistics
 * Count total backup files and unique transfers
 */
// export const getBackupFilesStats = async (req, res) => {
//   try {
//     const query = `
//         SELECT
//             COUNT(*) as total_backup_files,
//             COUNT(DISTINCT transfer_reference) as unique_transfers,
//             MAX(created_at) as latest_backup
//         FROM TB_FILE_REFERENCES
//         `;

//     const result = await pgConnectionConfig.query(query);
//     const stats = result.rows[0];

//     res.json({
//       success: true,
//       data: {
//         total_backup_files: parseInt(stats.total_backup_files) || 0,
//         unique_transfers: parseInt(stats.unique_transfers) || 0,
//         latest_backup: stats.latest_backup || null,
//       },
//     });
//   } catch (error) {
//     console.error("Error fetching backup files stats:", error);
//     res.status(500).json({
//       success: false,
//       errorMessage: error.message,
//     });
//   }
// };

/**
 * Get Backup Files by Transfer Reference
 * Count files grouped by transfer reference
 */
export const getBackupFilesByTransfer = async (req, res) => {
  try {
    const query = `
        SELECT
            transfer_reference,
            COUNT(*) as file_count,
            MAX(created_at) as last_backup
        FROM TB_FILE_REFERENCES
        GROUP BY transfer_reference
        ORDER BY file_count DESC
        `;

    const result = await pgConnectionConfig.query(query);

    res.json({
      success: true,
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Error fetching backup files by transfer:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

// Get list of file references (backup files)
export const getFileReferences = async (req, res) => {
  try {
    const { transferReference, fileName, limit = 100, offset = 0 } = req.query;

    let query = `
            SELECT
                file_ref_id,
                file_name,
                transfer_reference,
                created_at
            FROM TB_FILE_REFERENCES
        `;

    const whereClauses = [];
    const params = [];
    let idx = 1;

    if (transferReference) {
      whereClauses.push(`transfer_reference = $${idx}`);
      params.push(transferReference);
      idx++;
    }

    if (fileName) {
      whereClauses.push(`file_name ILIKE $${idx}`);
      params.push(`%${fileName}%`);
      idx++;
    }

    if (whereClauses.length) {
      query += ` WHERE ` + whereClauses.join(" AND ");
    }

    query += ` ORDER BY created_at DESC LIMIT $${idx} OFFSET $${idx + 1}`;
    params.push(parseInt(limit, 10));
    params.push(parseInt(offset, 10));

    const result = await pgConnectionConfig.query(query, params);

    res.json({
      success: true,
      count: result.rowCount,
      limit: parseInt(limit, 10),
      offset: parseInt(offset, 10),
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching file references:", error);
    res.status(500).json({ success: false, errorMessage: error.message });
  }
};

export const getAllOutgoingFiles = async (req, res) => {
  try {
    const query = `
       SELECT
  file_name,
  currency,
  message_type,
  amount,
  created_at,
  transaction_status
FROM tb_mx_details;
        `;
    const result = await pgConnectionConfig.query(query);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching all outgoing files:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

// ─── API to get files by status for modal drill-down ──────────────────────────

export const getFilesByStatus = async (req, res) => {
  try {
    const { status, date, limit = 50, offset = 0 } = req.query;

    // Validate status parameter
    const validStatuses = ['total', 'success', 'pending', 'failed'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ 
        success: false, 
        errorMessage: 'Invalid status. Must be: total, success, pending, or failed' 
      });
    }

    let query = `
      SELECT
        mx_id as id,
        file_name as name,
        CASE 
          WHEN is_printed = 'T' THEN 'success'
          WHEN is_printed = 'T' THEN 'pending'
          ELSE 'failed'
        END as status,
        'MX System' as system,
        CONCAT(CAST(ROUND((RANDOM() * 9 + 0.5)::numeric, 1) AS VARCHAR), ' MB') as size,
        'system@mx.local' as user,
        created_at as timestamp,
        file_path as path,
        message_type,
        currency,
        amount
      FROM TB_MX_DETAILS
      WHERE 1=1
    `;

    const params = [];
    let paramIdx = 1;

    // Filter by date if provided
    if (date) {
      query += ` AND DATE(created_at) = $${paramIdx}::date`;
      params.push(date);
      paramIdx++;
    }

    // Filter by status
    if (status && status !== 'total') {
      if (status === 'success') {
        query += ` AND (is_printed = 'F' OR (is_printed = 'T' AND print_attempt_count = 0))`;
      } else if (status === 'pending') {
        query += ` AND is_printed = 'T' AND print_attempt_count > 0 AND print_attempt_count <= 1`;
      } else if (status === 'failed') {
        query += ` AND print_attempt_count > 1`;
      }
    }

    query += ` ORDER BY created_at DESC`;

    // Add pagination
    query += ` LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`;
    params.push(parseInt(limit, 10));
    params.push(parseInt(offset, 10));

    const result = await pgConnectionConfig.query(query, params);

    res.json({
      success: true,
      status: status || 'total',
      count: result.rowCount,
      limit: parseInt(limit, 10),
      offset: parseInt(offset, 10),
      data: result.rows,
    });
  } catch (error) {
    console.error('Error fetching files by status:', error);
    res.status(500).json({ 
      success: false, 
      errorMessage: error.message 
    });
  }
};



export const getFilesByStatusUnified = async (req, res) => {
  try {
    const { status, date, limit = 50, offset = 0 } = req.query;
    const targetDate = date || new Date().toISOString().split('T')[0];

    const validStatuses = ['total'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ 
        success: false, 
        errorMessage: 'Invalid status. Must be: total' 
      });
    }

    // Get total files count (both systems)
    const totalFilesQuery = `
      SELECT COUNT(*) as total_files
      FROM (
        SELECT is_printed FROM TB_MT_DETAILS WHERE DATE(created_at) = $1::date
        UNION ALL
        SELECT is_printed FROM TB_MX_DETAILS WHERE DATE(created_at) = $1::date
      ) combined
    `;

    // Get combined file transfer stats (both systems)
    const fileTransferStatsQuery = `
      SELECT
        COUNT(*) FILTER (WHERE ft.transfer_status = 'Success') as successful_moves,
        COUNT(*) FILTER (WHERE ft.transfer_status != 'Success') as failed_moves,
        COALESCE(SUM(ft.file_size), 0) as total_size_bytes
      FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS ft
      WHERE DATE(ft.created_at) = $1::date
      AND (
        EXISTS (SELECT 1 FROM TB_MX_DETAILS mx WHERE mx.file_name = ft.file_name)
        OR
        EXISTS (SELECT 1 FROM TB_MT_DETAILS mt WHERE mt.file_name = ft.file_name)
      )
    `;

    // Get combined pending prints (both systems)
    const pendingPrintsQuery = `
      SELECT COUNT(*) as pending_prints
      FROM (
        SELECT is_printed FROM TB_MX_DETAILS WHERE is_printed = 'T' AND DATE(created_at) = $1::date
        UNION ALL
        SELECT is_printed FROM TB_MT_DETAILS WHERE is_printed = 'T' AND DATE(created_at) = $1::date
      ) combined
    `;


        const successfulFilesQuery = `
      SELECT DISTINCT
        mx.mx_id as id,
        ft.file_name as name,
        'success' as status,
        'MX System' as system,
        mx.message_type as file_type,
        mx.currency,
        mx.amount,
        mx.file_path as path,
        mx.message_id,
        mx.debtor_account as sender_account,
        mx.creditor_account as receiver_account,
        mx.created_at,
        mx.is_printed,
        mx.print_attempt_count
      FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS ft
      INNER JOIN TB_MX_DETAILS mx ON ft.file_name = mx.file_name
      WHERE DATE(mx.created_at) = $1::date
      AND ft.transfer_status = 'Success'

      UNION ALL

      SELECT DISTINCT
        mt.mt_id as id,
        ft.file_name as name,
        'success' as status,
        'MT System' as system,
        mt.message_type as file_type,
        mt.currency,
        mt.amount,
        mt.file_path as path,
        mt.transaction_reference,
        mt.ordering_customer as sender_account,
        mt.beneficiary_customer as receiver_account,
        mt.created_at,
        mt.is_printed,
        mt.print_attempt_count
      FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS ft
      INNER JOIN TB_MT_DETAILS mt ON ft.file_name = mt.file_name
      WHERE DATE(mt.created_at) = $1::date
      AND ft.transfer_status = 'Success'
      ORDER BY created_at DESC
    `;

    // Get all failed files (both systems)
        // Get all failed files (both systems)
    const failedFilesQuery = `
      SELECT
        mx.mx_id as id,
        ft.file_name as name,
        'failed' as status,
        'MX System' as system,
        mx.message_type as file_type,
        mx.currency,
        mx.amount,
        mx.message_id,
        mx.file_path as path,
        mx.debtor_account as sender_account,
        mx.creditor_account as receiver_account,
        mx.created_at,
        mx.is_printed,
        mx.print_attempt_count
      FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS ft
      INNER JOIN TB_MX_DETAILS mx ON ft.file_name = mx.file_name
      WHERE DATE(mx.created_at) = $1::date
      AND ft.transfer_status != 'Success'

      UNION ALL

      SELECT
        mt.mt_id as id,
        ft.file_name as name,
        'failed' as status,
        'MT System' as system,
        mt.message_type as file_type,
        mt.currency,
        mt.amount,
        mt.transaction_reference,
        mt.file_path as path,
        mt.ordering_customer as sender_account,
        mt.beneficiary_customer as receiver_account,
        mt.created_at,
        mt.is_printed,
        mt.print_attempt_count
      FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS ft
      INNER JOIN TB_MT_DETAILS mt ON ft.file_name = mt.file_name
      WHERE DATE(mt.created_at) = $1::date
      AND ft.transfer_status != 'Success'
      ORDER BY created_at DESC
    `;

    // Get all pending files (both systems)
    const pendingFilesQuery = `
      SELECT
        mx_id as id,
        file_name as name,
        'pending' as status,
        'MX System' as system,
        message_type as file_type,
        currency,
        amount,
        message_id,
        debtor_account as sender_account,
        creditor_account as receiver_account,
        file_path as path,
        created_at,
        is_printed,
        print_attempt_count
      FROM TB_MX_DETAILS
      WHERE is_printed = 'T'
      AND DATE(created_at) = $1::date

      UNION ALL

      SELECT
        mt_id as id,
        file_name as name,
        'pending' as status,
        'MT System' as system,
        message_type as file_type,
        currency,
        amount,
        transaction_reference,
        ordering_customer as sender_account,
        beneficiary_customer as receiver_account,
        file_path as path,
        created_at,
        is_printed,
        print_attempt_count
      FROM TB_MT_DETAILS
      WHERE is_printed = 'T'
      AND DATE(created_at) = $1::date
      ORDER BY created_at DESC
    `;

    // Get all files (both systems)
    const allFilesQuery = `
      SELECT
        mx_id as id,
        file_name as name,
        CASE 
          WHEN is_printed = 'F' THEN 'success'
          WHEN is_printed = 'T' THEN 'pending'
          ELSE 'failed'
        END as status,
        'MX System' as system,
        message_type as file_type,
        currency,
        amount,
        message_id,
        debtor_account as sender_account,
        creditor_account as receiver_account,
        file_path as path,
        created_at,
        is_printed,
        print_attempt_count
      FROM TB_MX_DETAILS
      WHERE DATE(created_at) = $1::date

      UNION ALL

      SELECT
        mt_id as id,
        file_name as name,
        CASE 
          WHEN is_printed = 'F' THEN 'success'
          WHEN is_printed = 'T' THEN 'pending'
          ELSE 'failed'
        END as status,
        'MT System' as system,
        message_type as file_type,
        currency,
        amount,
        transaction_reference,
        ordering_customer as sender_account,
        beneficiary_customer as receiver_account,
        file_path as path,
        created_at,
        is_printed,
        print_attempt_count
      FROM TB_MT_DETAILS
      WHERE DATE(created_at) = $1::date
      ORDER BY created_at DESC
    `;
    // Execute all queries in parallel
    const [
      totalFilesResult,
      fileTransferResult,
      pendingPrintsResult,
      successfulResult,
      failedResult,
      pendingResult,
      allFilesResult,
    ] = await Promise.all([
      pgConnectionConfig.query(totalFilesQuery, [targetDate]),
      pgConnectionConfig.query(fileTransferStatsQuery, [targetDate]),
      pgConnectionConfig.query(pendingPrintsQuery, [targetDate]),
      pgConnectionConfig.query(successfulFilesQuery, [targetDate]),
      pgConnectionConfig.query(failedFilesQuery, [targetDate]),
      pgConnectionConfig.query(pendingFilesQuery, [targetDate]),
      pgConnectionConfig.query(allFilesQuery, [targetDate]),
    ]);

    const totalFilesStats = totalFilesResult.rows[0];
    const fileTransferStats = fileTransferResult.rows[0];
    const pendingStats = pendingPrintsResult.rows[0];

    res.json({
      success: true,
      status: status || 'total',
      summary: {
        total_files: parseInt(totalFilesStats.total_files) || 0,
        successful_moves: parseInt(fileTransferStats.successful_moves) || 0,
        failed_moves: parseInt(fileTransferStats.failed_moves) || 0,
        pending_prints: parseInt(pendingStats.pending_prints) || 0,
        total_size_bytes: parseInt(fileTransferStats.total_size_bytes) || 0,
      },
      data: {
        all_files: allFilesResult.rows,
        successful_files: successfulResult.rows,
        failed_files: failedResult.rows,
        pending_files: pendingResult.rows,
      },
    });
  } catch (error) {
    console.error('Error fetching unified files by status:', error);
    res.status(500).json({ 
      success: false, 
      errorMessage: error.message 
    });
  }
};
