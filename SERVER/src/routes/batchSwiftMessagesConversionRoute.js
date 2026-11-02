import express from "express";
import { mt940ToMxConverter } from "../services/conversions/mt940ToMxConverter.js";
import { mt202ToMxConverter } from "../services/conversions/mt202ToMxConverter.js";
import { mt103ToMxConverter } from "../services/conversions/mt103ToMxConverter.js";
import { mx940ToMtConverter } from "../services/conversions/mx940ToMtConverter.js";
import { mx202ToMtConverter } from "../services/conversions/mx202ToMtConverter.js";
import { mx103ToMtConverter } from "../services/conversions/mx103ToMtConverter.js";
import fs from "fs/promises";
import path from "path";
import RemotePathValidator from "../utilities/remotePathValidator.js";
import { pgConnectionConfig } from "../utilities/pgConnectionConfig.js";
import { automatedFileTransferWithBackupAndAudit } from "../services/fileTransferAndAudit/automatedFileTransferAndAuditLog.js";
import {
  parseMxDetails,
  buildPrintableMxText,
  generateMxPrintFile,
} from "../services/conversions/mt103ToMxConverter.js";
import { initiatePrintJob } from "../utilities/printJobInitiator.js";
import { getPrintPathForInternalUse } from "../controllers/tbPrintPathsController.js";

const batchSwiftMessagesConversionRoute = express.Router();

const SUBDIR_NAMES = {
  MT103: "convertedMT103FilesDirectory",
  MT940: "convertedMT940FilesDirectory",
  MT202: "convertedMT202FilesDirectory",
  MX103: "convertedMX103FilesDirectory",
  MX940: "convertedMX940FilesDirectory",
  MX202: "convertedMX202FilesDirectory",
};

// --- Helper function to determine message type and converter details ---
const getConversionDetails = (content) => {
  const trimmedContent = content.trim();

  try {
    // --- MT Detection ---
    if (/\{1:F01[^{]+\}\{2:[IO]103/.test(trimmedContent)) {
      console.log("Detected MT103 pattern.");
      return {
        converter: mt103ToMxConverter,
        type: "MT103",
        targetType: "MX103",
        targetSubDir: SUBDIR_NAMES.MT103,
        targetExtension: ".xml",
      }; // Added targetType
    } else if (/\{1:F[0-9]{2}[^{]+\}\{2:[IO]940/.test(trimmedContent)) {
      console.log("Detected MT940 pattern.");
      return {
        converter: mt940ToMxConverter,
        type: "MT940",
        targetType: "MX940",
        targetSubDir: SUBDIR_NAMES.MT940,
        targetExtension: ".xml",
      }; // Added targetType
    } else if (/\{1:F[0-9]{2}[^{]+\}\{2:[IO]202/.test(trimmedContent)) {
      console.log("Detected MT202 pattern.");
      return {
        converter: mt202ToMxConverter,
        type: "MT202",
        targetType: "MX202",
        targetSubDir: SUBDIR_NAMES.MT202,
        targetExtension: ".xml",
      }; // Added targetType
    }

    // --- MX Detection ---
    else if (trimmedContent.startsWith("<")) {
      console.log("Detected XML structure. Determining MX type...");

      if (trimmedContent.includes("<BkToCstmrStmt")) {
        // camt.053
        console.log("Detected MX camt.053 (-> MT940).");
        return {
          converter: mx940ToMtConverter,
          type: "camt.053",
          targetType: "MT940",
          targetSubDir: SUBDIR_NAMES.MX940,
          targetExtension: ".mt",
        }; // Added targetType
      } else if (
        (trimmedContent.includes("<MsgDefIdr>pacs.009.") ||
          trimmedContent.includes("<Doc:MsgDefIdr>pacs.009.")) &&
        trimmedContent.includes("<FIToFICdtTrf")
      ) {
        // pacs.009
        console.log("Detected MX pacs.009 (-> MT202) based on MsgDefIdr.");
        return {
          converter: mx202ToMtConverter,
          type: "pacs.009",
          targetType: "MT202",
          targetSubDir: SUBDIR_NAMES.MX202,
          targetExtension: ".mt",
        }; // Added targetType
      } else if (trimmedContent.includes("<FIToFICstmrCdtTrf")) {
        // pacs.008
        console.log("Detected MX pacs.008 (-> MT103).");
        return {
          converter: mx103ToMtConverter,
          type: "pacs.008",
          targetType: "MT103",
          targetSubDir: SUBDIR_NAMES.MX103,
          targetExtension: ".mt",
        }; // Added targetType
      } else {
        console.warn(
          "XML detected, but type (camt.053, pacs.008, pacs.009) could not be determined.",
        );
        return { error: "Unsupported or unrecognized MX message type." };
      }
    }
    // --- Fallback ---
    else {
      console.warn("File content does not match known MT or XML patterns.");
      return {
        error:
          "Invalid or unrecognized file format: does not match known MT or XML patterns.",
      };
    }
  } catch (error) {
    console.error("Error during message type detection:", error);
    return { error: `Internal detection error: ${error.message}` };
  }
};

batchSwiftMessagesConversionRoute.post(
  "/batchSwiftMessagesConversion",
  async (req, res) => {
    const { sourceDirectory, destinationDirectory, conversionName } = req.body;

    // 1. Validate Input
    if (!sourceDirectory || !destinationDirectory || !conversionName) {
      return res
        .status(400)
        .json({
          errorMessage: "Source and Destination directories are required.",
        });
    }

    try {
      // 2. Validate directories using RemotePathValidator
      //    Credentials would need to be sourced, e.g., from request body (securely),
      //    environment variables, or a configuration service.
      //    For this example, we'll assume no explicit credentials are passed,
      //    relying on RemotePathValidator's fallback to environment variables
      //    or OS-level access.
      const sourcePathAccessible =
        await RemotePathValidator.validatePath(sourceDirectory);
      if (!sourcePathAccessible) {
        return res
          .status(400)
          .json({
            errorMessage: `Source directory is not accessible or does not exist: ${sourceDirectory}`,
          });
      }

      const destinationPathAccessible =
        await RemotePathValidator.validatePath(destinationDirectory);
      if (!destinationPathAccessible) {
        return res
          .status(400)
          .json({
            errorMessage: `Destination directory is not accessible or does not exist: ${destinationDirectory}`,
          });
      }

      // Optional: Further check if they are directories after confirming accessibility.
      // RemotePathValidator.validatePath confirms accessibility, but not necessarily type.
      // However, fs.readdir will fail if sourceDirectory is not a directory.
      // And fs.mkdir will handle destination directory creation.
      try {
        const sourceStats = await fs.stat(sourceDirectory);
        if (!sourceStats.isDirectory()) {
          return res
            .status(400)
            .json({ errorMessage: "Source path is not a directory." });
        }
        const destStats = await fs.stat(destinationDirectory);
        if (!destStats.isDirectory()) {
          // This might be acceptable if we intend to create it,
          // but RemotePathValidator should have already checked its existence.
          // If it exists and is not a directory, that's an issue.
          return res
            .status(400)
            .json({
              errorMessage: "Destination path exists but is not a directory.",
            });
        }
      } catch (err) {
        console.warn(
          `fs.stat check failed after RemotePathValidator success (Source: ${sourceDirectory}, Dest: ${destinationDirectory}):`,
          err.message,
        );
        // Depending on strictness, you might return an error or proceed if RemotePathValidator was successful.
        // For instance, if a network path was validated but fs.stat has issues with it directly.
      }

      // 3. Read files
      let files;
      try {
        files = await fs.readdir(sourceDirectory);
      } catch (readDirErr) {
        console.error(
          `Error reading source directory ${sourceDirectory}:`,
          readDirErr,
        );
        return res
          .status(500)
          .json({
            errorMessage: `Failed to read source directory: ${readDirErr.message}`,
          });
      }

      // --- Initialize arrays for results ---
      let successCount = 0;
      let errorCount = 0;
      const errors = [];
      const processedFiles = [];
      const successfulConversionDetails = [];

      // 4. Process each file
      for (const filename of files) {
        const sourceFilePath = path.join(sourceDirectory, filename);
        processedFiles.push(filename);
        let fileStats;
        let destinationFilePath = null;
        let contentToWrite = null;
        let conversionDetails = null;

        try {
          // Check if file
          fileStats = await fs.stat(sourceFilePath);
          if (!fileStats.isFile()) {
            console.log(`Skipping non-file entry: ${filename}`);
            processedFiles.pop();
            continue;
          }

          // Read file
          const fileContent = await fs.readFile(sourceFilePath, "utf-8");

          // Determine type
          conversionDetails = getConversionDetails(fileContent); // Assign to broader scope variable

          if (conversionDetails.error) {
            throw new Error(
              `Type detection failed: ${conversionDetails.error}`,
            );
          }

          // Destructure details (including new targetType)
          const { converter, type, targetType, targetSubDir, targetExtension } =
            conversionDetails;

          // Perform conversion
          const convertedResult = await converter(fileContent);

          // Check result
          if (
            convertedResult === null ||
            typeof convertedResult === "undefined" ||
            (typeof convertedResult === "object" &&
              convertedResult.status === "failed")
          ) {
            const errorMessage =
              typeof convertedResult === "object" && convertedResult.error
                ? convertedResult.error
                : `Conversion function for type ${type} returned null or invalid content.`;
            throw new Error(errorMessage);
          }

          // Prepare destination path
          const destinationSubDirPath = path.join(
            destinationDirectory,
            targetSubDir,
          );
          const targetFilename =
            path.basename(filename, path.extname(filename)) + targetExtension;
          destinationFilePath = path.join(
            destinationSubDirPath,
            targetFilename,
          ); // Assign to broader scope variable

          // Ensure subdir exists
          await fs.mkdir(destinationSubDirPath, { recursive: true });

          // Get content to write
          contentToWrite =
            typeof convertedResult === "object" && convertedResult.message
              ? convertedResult.message
              : convertedResult; // Assign to broader scope variable

          // Write file
          await fs.writeFile(destinationFilePath, contentToWrite);

          console.log(
            `Successfully converted ${filename} (${type}) to ${destinationFilePath}`,
          );
          successCount++;

          successfulConversionDetails.push({
            fileName: filename,
            sourcePath: sourceFilePath,
            destinationPath: destinationFilePath,
            initialMessageType: type,
            convertedMessageType: targetType,
            convertedMessage: contentToWrite,
          });
        } catch (err) {
          console.error(`Error processing file ${filename}:`, err.message);
          errorCount++;
          errors.push({
            file: filename,
            error: err.message || "Unknown processing error",
          });
        }
      }

      return res.status(200).json({
        message: `Batch conversion process finished. for : ${conversionName}`,
        totalFilesAttempted: processedFiles.length,
        successfulConversions: successCount,
        failedConversions: errorCount,
        errors: errors,
        successfulDetails: successfulConversionDetails,
      });
    } catch (error) {
      // Outer error handling
      console.error("Unhandled error during batch conversion:", error);
      return res
        .status(500)
        .json({
          errorMessage:
            "An unexpected server error occurred during batch conversion.",
        });
    }
  },
);

// NEW ENDPOINT: Trigger printing on already-moved files with extracted details
batchSwiftMessagesConversionRoute.post("/triggerPrint", async (req, res) => {
  try {
    console.log("[API] Print triggered for moved files");

    // Get printer configuration from database
    let printerConfig;
    try {
      printerConfig = await getPrintPathForInternalUse(pgConnectionConfig);
      console.log("[API] Printer config retrieved from database");
    } catch (configError) {
      console.warn(
        "[API] Failed to get printer config from DB:",
        configError.message,
      );
      return res.status(400).json({
        success: false,
        errorMessage:
          "Printer configuration not found in database. Please configure printer settings first.",
      });
    }

    const printerUrl = printerConfig?.printerUrl;
    if (!printerUrl) {
      return res.status(400).json({
        success: false,
        errorMessage: "Printer URL not configured",
      });
    }

    const destinationPath =
      printerConfig?.destinationPath || process.env.AUTO_START_DESTINATION_PATH;
    if (!destinationPath) {
      return res.status(400).json({
        success: false,
        errorMessage: "Destination path not configured",
      });
    }

    console.log(`[API] Printing from destination: ${destinationPath}`);
    console.log(`[API] Printer URL: ${printerUrl}`);

    // Get XML files from destination folder
    let files;
    try {
      files = await fs.readdir(destinationPath);
    } catch (err) {
      return res.status(400).json({
        success: false,
        errorMessage: `Cannot read destination folder: ${err.message}`,
      });
    }

    const xmlFiles = files.filter((f) => f.endsWith(".xml"));
    console.log(`[API] Found ${xmlFiles.length} XML files to print`);

    if (xmlFiles.length === 0) {
      return res.json({
        success: true,
        message: "No files to print",
        filesPrinted: 0,
        timestamp: new Date().toISOString(),
      });
    }

    // Print each file
    let printedCount = 0;
    const printResults = [];

    for (const file of xmlFiles) {
      const filePath = path.join(destinationPath, file);
      console.log(`[API] Processing: ${file}`);

      try {
        // Check file exists
        await fs.access(filePath);

        // Read file content
        const fileContent = await fs.readFile(filePath, "utf-8");
        console.log(`[API] File content read, extracting details...`);

        let details = null;
        let printFilePath = null;

        try {
          // Parse MX details from the file
          details = await parseMxDetails(fileContent);
          console.log(`[API] Details extracted:`, {
            messageId: details?.messageId,
            instructionId: details?.instructionId,
            amount: details?.amount,
            currency: details?.currency,
            debtorName: details?.debtorName,
            creditorName: details?.creditorName,
          });

          // Generate SWIFT Payment Advice print file using existing function
          const result = await generateMxPrintFile(fileContent, {
            outputDir: path.join(process.cwd(), "tmp_printouts"),
          });
          printFilePath = result.filePath;
          console.log(`[API] Payment advice generated: ${printFilePath}`);
        } catch (parseError) {
          console.warn(
            `[API] Could not parse details from ${file}:`,
            parseError.message,
          );
          // Continue with printing even if detail extraction fails
        }

        // Send to printer
        const printResult = await initiatePrintJob({
          printerUrl,
          filePath: printFilePath || filePath,
          jobName: `MX Print - ${details?.instructionId || file}`,
          copies: 1,
          waitForCompletion: false,
        });

        if (printResult?.jobId) {
          printedCount++;

          // Update database: mark file as printed
          try {
            const updateResult = await pgConnectionConfig.query(
              `UPDATE TB_MX_DETAILS 
                             SET is_printed = 'F',
                                 printed_at = CURRENT_TIMESTAMP,
                                 print_job_id = $1,
                                 print_attempt_count = print_attempt_count + 1
                             WHERE file_name = $2`,
              [printResult.jobId, file],
            );

            if (updateResult.rowCount === 0) {
              console.warn(
                `[API] ⚠️ No rows updated for: ${file}. Checking if file exists in DB...`,
              );

              // Check if file exists in database
              const checkResult = await pgConnectionConfig.query(
                `SELECT mx_id, file_name FROM TB_MX_DETAILS WHERE file_name = $1`,
                [file],
              );

              if (checkResult.rowCount === 0) {
                console.warn(`[API] ⚠️ File NOT found in DB: ${file}`);
                console.warn(`[API] Attempting to find similar files...`);

                // Try to find by partial match
                const partialResult = await pgConnectionConfig.query(
                  `SELECT mx_id, file_name FROM TB_MX_DETAILS WHERE file_name LIKE $1 LIMIT 5`,
                  [`%${file.split(".")[0]}%`],
                );
                console.log(`[API] Similar files found:`, partialResult.rows);
              } else {
                console.warn(
                  `[API] File found but not updated. DB says:`,
                  checkResult.rows,
                );
              }
            } else {
              console.log(
                `[API] ✓ Database updated: ${updateResult.rowCount} row(s) affected for: ${file}`,
              );
            }
          } catch (dbError) {
            console.error(
              `[API] ✗ Database error for ${file}:`,
              dbError.message,
            );
          }

          printResults.push({
            file,
            success: true,
            jobId: printResult.jobId,
            details: {
              messageId: details?.messageId,
              instructionId: details?.instructionId,
              amount: details?.amount,
              currency: details?.currency,
              debtorName: details?.debtorName,
              creditorName: details?.creditorName,
            },
          });
          console.log(
            `[API] ✓ Printed: ${file} (Job ID: ${printResult.jobId})`,
          );
        } else {
          printResults.push({
            file,
            success: false,
            error: "No jobId returned",
          });
          console.error(`[API] ✗ Failed to print: ${file}`);
        }
      } catch (err) {
        printResults.push({ file, success: false, error: err.message });
        console.error(`[API] ✗ Error printing ${file}:`, err.message);
      }
    }

    res.json({
      success: printedCount > 0,
      message: `Printed ${printedCount} of ${xmlFiles.length} files`,
      filesPrinted: printedCount,
      totalFiles: xmlFiles.length,
      results: printResults,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[API] ❌ Error:", error.message);
    return res.status(500).json({
      success: false,
      errorMessage: "An error occurred during printing",
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// NEW ENDPOINT: Generate print preview for MX/MT file
batchSwiftMessagesConversionRoute.post(
  "/generatePrintPreview",
  async (req, res) => {
    try {
      console.log("[API] Generate print preview requested");

      const { fileContent, filePath } = req.body;

      if (!fileContent && !filePath) {
        return res.status(400).json({
          success: false,
          errorMessage: "Either fileContent or filePath is required",
        });
      }

      let mxXml = fileContent;

      // If file path is provided, read the file
      if (filePath && !fileContent) {
        try {
          mxXml = await fs.readFile(filePath, "utf8");
        } catch (error) {
          return res.status(404).json({
            success: false,
            errorMessage: `File not found: ${filePath}`,
          });
        }
      }

      // Parse MX details
      const details = await parseMxDetails(mxXml);

      if (!details) {
        return res.status(400).json({
          success: false,
          errorMessage: "Could not parse MX message details",
        });
      }

      // Build printable text
      const printableText = buildPrintableMxText(details);

      console.log("[API] ✅ Print preview generated successfully");

      return res.status(200).json({
        success: true,
        message: "Print preview generated successfully",
        preview: printableText,
        details: {
          messageId: details.messageId,
          instructionId: details.instructionId,
          amount: details.amount,
          currency: details.currency,
          debtorName: details.debtorName,
          creditorName: details.creditorName,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error("[API] ❌ Error generating preview:", error.message);
      return res.status(500).json({
        success: false,
        errorMessage: "Failed to generate print preview",
        error: error.message,
      });
    }
  },
);

// NEW ENDPOINT: Confirm and print after preview
batchSwiftMessagesConversionRoute.post("/confirmAndPrint", async (req, res) => {
  try {
    console.log("[API] Confirm and print requested");

    const { fileContent, filePath, printerUrl } = req.body;

    if (!fileContent && !filePath) {
      return res.status(400).json({
        success: false,
        errorMessage: "Either fileContent or filePath is required",
      });
    }

    if (!printerUrl) {
      return res.status(400).json({
        success: false,
        errorMessage:
          "Printer URL is required. Configure PRINTER_URL in .env or provide it in the request body.",
      });
    }

    let mxXml = fileContent;
    let sourceFile = filePath;

    // If file path is provided, read the file
    if (filePath && !fileContent) {
      try {
        mxXml = await fs.readFile(filePath, "utf8");
      } catch (error) {
        return res.status(404).json({
          success: false,
          errorMessage: `File not found: ${filePath}`,
        });
      }
    }

    // Generate printable file
    const { filePath: printFilePath, details } = await generateMxPrintFile(
      mxXml,
      {
        outputDir: path.join(process.cwd(), "tmp_printouts"),
      },
    );

    console.log(`[API] Printable file generated: ${printFilePath}`);

    // Send to printer
    const printResult = await initiatePrintJob({
      printerUrl,
      filePath: printFilePath,
      jobName: `Payment Advice ${details?.instructionId || "N/A"}`,
      copies: 1,
      waitForCompletion: true,
    });

    console.log(`[API] ✅ Print job completed. Job ID: ${printResult.jobId}`);

    return res.status(200).json({
      success: true,
      message: "Document sent to printer successfully",
      printJobId: printResult.jobId,
      printFilePath,
      jobStatus: printResult.status,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[API] ❌ Error printing:", error.message);
    return res.status(500).json({
      success: false,
      errorMessage: "Failed to print document",
      error: error.message,
    });
  }
});

// NEW ENDPOINT: Conversion with print preview option
batchSwiftMessagesConversionRoute.post(
  "/triggerConversionWithPreview",
  async (req, res) => {
    try {
      console.log("[API] Conversion with preview option triggered");

      const {
        sourcePath = process.env.AUTO_START_SOURCE_PATH,
        destinationPath = process.env.AUTO_START_DESTINATION_PATH,
        backupPath = process.env.AUTO_START_BACKUP_PATH,
        enableBackup = (
          process.env.AUTO_START_ENABLE_BACKUP || "false"
        ).toLowerCase() === "true",
        skipPrinting = true, // Skip auto-printing to allow preview
        allowedExtensions = [".xml", ".txt", ".mt", ".swift"],
      } = req.body;

      // Validate required paths
      if (!sourcePath || !destinationPath) {
        return res.status(400).json({
          success: false,
          errorMessage: "Source and destination paths are required",
        });
      }

      // Temporarily disable auto-printing
      const originalPrintSetting = process.env.MX_AUTO_PRINT;
      // process.env.MX_AUTO_PRINT = 'false';

      const config = {
        sourcePath,
        destinationPath,
        backupPath: enableBackup ? backupPath : null,
        enableBackup,
        sourceCredentials: {
          username: process.env.SOURCE_PATH_USERNAME,
          password: process.env.SOURCE_PATH_PASSWORD,
          domain: process.env.SOURCE_PATH_DOMAIN,
        },
        destinationCredentials: {
          username: process.env.DESTINATION_PATH_USERNAME,
          password: process.env.DESTINATION_PATH_PASSWORD,
          domain: process.env.DESTINATION_PATH_DOMAIN,
        },
        backupCredentials: enableBackup
          ? {
              username: process.env.BACKUP_PATH_USERNAME,
              password: process.env.BACKUP_PATH_PASSWORD,
              domain: process.env.BACKUP_PATH_DOMAIN,
            }
          : {},
        allowedExtensions,
        transferReference: null,
        senderAccount: null,
        receiverAccount: null,
      };

      console.log("[API] Processing files (printing disabled for preview)...");

      const startTime = Date.now();
      const result = await automatedFileTransferWithBackupAndAudit(config);
      const duration = Date.now() - startTime;

      // Restore original print setting
      process.env.MX_AUTO_PRINT = originalPrintSetting;

      // Get list of converted files for preview
      const convertedFiles = [];
      try {
        const files = await fs.readdir(destinationPath);
        for (const file of files) {
          const fullPath = path.join(destinationPath, file);
          convertedFiles.push({
            fileName: file,
            filePath: fullPath,
          });
        }
      } catch (err) {
        console.warn("[API] Could not list converted files:", err.message);
      }

      if (result.wasSuccessful) {
        console.log(`[API] ✅ Conversion completed. Files ready for preview.`);
        return res.status(200).json({
          success: true,
          message:
            result.message ||
            "Conversion completed. Files ready for print preview.",
          duration: `${duration}ms`,
          convertedFiles,
          nextStep:
            "Use /generatePrintPreview to preview each file, then /confirmAndPrint to print",
          timestamp: new Date().toISOString(),
        });
      } else {
        return res.status(207).json({
          success: false,
          message: result.message,
          duration: `${duration}ms`,
          convertedFiles,
          timestamp: new Date().toISOString(),
        });
      }
    } catch (error) {
      console.error("[API] ❌ Error:", error.message);
      return res.status(500).json({
        success: false,
        errorMessage: "An error occurred during conversion",
        error: error.message,
      });
    }
  },
);

export default batchSwiftMessagesConversionRoute;
