import { pgConnectionConfig } from "../utilities/pgConnectionConfig.js";
import fs from "fs/promises";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import {  insertFileBackupIntoDb, insertFileReferenceIntoDb   } from "../utilities/insertConversionsAndLogsToDb.js";

/**
 * Get MT path configuration from database
 */
const getMTPathConfiguration = async (configurationName) => {
  try {
    const query = `
      SELECT 
        print_path_id,
        configuration_name,
        source_path,
        source_path_type,
        source_path_credentials,
        destination_path,
        destination_path_type,
        destination_path_credentials,
        backup_path,
        backup_path_type,
        backup_path_credentials,
        allowed_extensions,
        is_active,
        enable_backup
      FROM TB_MT_PRINTPATHS
      WHERE configuration_name = $1 AND is_active = true
    `;

    const result = await pgConnectionConfig.query(query, [configurationName]);

    if (result.rows.length === 0) {
      throw new Error(`MT path configuration not found: ${configurationName}`);
    }

    return result.rows[0];
  } catch (error) {
    console.error("Error fetching MT path configuration:", error);
    throw error;
  }
};

/**
 * Get all active MT path configurations
 */
export const getFolderPaths = async (req, res) => {
  try {
    const query = `
      SELECT 
        print_path_id,
        configuration_name,
        source_path,
        destination_path,
        backup_path,
        allowed_extensions,
        is_active,
        enable_backup,
        created_at,
        updated_at
      FROM TB_MT_PRINTPATHS
      WHERE is_active = true
      ORDER BY created_at DESC
    `;


    const latestQuery = `
    SELECT 
    print_path_id,
        configuration_name,
        source_path,
        destination_path,
        backup_path,
        allowed_extensions,
        is_active,
        enable_backup,
        created_at,
        updated_at
        FROM TB_MT_PRINTPATHS
        WHERE is_active = true
        ORDER BY created_at DESC
        LIMIT 1`
    const result = await pgConnectionConfig.query(query);
    const lastResult = await pgConnectionConfig.query(latestQuery);

    res.json({
      success: true,
      data: result.rows,
      lastUpdated: lastResult.rows[0],
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Error fetching MT path configurations:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

/**
 * Create new MT path configuration
 */
export const createFolderPaths = async (req, res) => {
  try {
    const {
      configuration_name,
      source_path,
      source_path_type = "local",
      source_path_credentials = null,
      destination_path,
      destination_path_type = "local",
      destination_path_credentials = null,
      backup_path = null,
      backup_path_type = "local",
      backup_path_credentials = null,
      allowed_extensions = ["txt", "mt"],
      enable_backup = true,
    } = req.body;

    if (!configuration_name || !source_path || !destination_path) {
      return res.status(400).json({
        success: false,
        message:
          "configuration_name, source_path, and destination_path are required",
      });
    }

    const query = `
      INSERT INTO TB_MT_PRINTPATHS (
        configuration_name,
        source_path,
        source_path_type,
        source_path_credentials,
        destination_path,
        destination_path_type,
        destination_path_credentials,
        backup_path,
        backup_path_type,
        backup_path_credentials,
        allowed_extensions,
        enable_backup,
        is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, true)
      RETURNING print_path_id, configuration_name, source_path, destination_path, backup_path
    `;

    const result = await pgConnectionConfig.query(query, [
      configuration_name,
      source_path,
      source_path_type,
      source_path_credentials,
      destination_path,
      destination_path_type,
      destination_path_credentials,
      backup_path,
      backup_path_type,
      backup_path_credentials,
      JSON.stringify(allowed_extensions),
      enable_backup,
    ]);

    res.json({
      success: true,
      message: "MT path configuration created successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error creating MT path configuration:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

/**
 * Update MT path configuration
 */
export const updateFolderPaths = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Configuration ID is required",
      });
    }

    // Build dynamic UPDATE query
    const allowedFields = [
      "source_path",
      "source_path_type",
      "source_path_credentials",
      "destination_path",
      "destination_path_type",
      "destination_path_credentials",
      "backup_path",
      "backup_path_type",
      "backup_path_credentials",
      "allowed_extensions",
      "enable_backup",
      "is_active",
    ];

    const setFields = [];
    const values = [];
    let paramCount = 1;

    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key)) {
        setFields.push(`${key} = $${paramCount}`);
        values.push(
          key === "allowed_extensions" ? JSON.stringify(value) : value,
        );
        paramCount++;
      }
    }

    if (setFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields to update",
      });
    }

    setFields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const query = `
      UPDATE TB_MT_PRINTPATHS
      SET ${setFields.join(", ")}
      WHERE print_path_id = $${paramCount}
      RETURNING *
    `;

    const result = await pgConnectionConfig.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Configuration not found",
      });
    }

    res.json({
      success: true,
      message: "MT path configuration updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error updating MT path configuration:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

/**
 * Extract SWIFT MT message type from file content
 * Examples: MT103, MT202, MT940, MT950, etc.
 */
const extractMTMessageType = (content) => {
  if (!content) {
    console.log(`[extractMTMessageType] ❌ Content is empty/null`);
    return "MT000";
  }

  console.log(`\n[extractMTMessageType] ========== STARTING DETECTION ==========`);
  console.log(`[extractMTMessageType] Content length: ${content.length}`);
  console.log(`[extractMTMessageType] First 150 chars:\n${content.substring(0, 150)}`);

  // PRIORITY 1: Block 2 pattern {2:.NNN
  const block2Match = content.match(/\{2:.(\d{3})/);
  console.log(`[extractMTMessageType] Block2 regex: /\\{2:.(\\d{3})/`);
  console.log(`[extractMTMessageType] Block2 match result:`, block2Match);
  if (block2Match) {
    const typeCode = block2Match[1];
    console.log(`[extractMTMessageType] ✓✓✓ FOUND: MT${typeCode} from Block 2`);
    return `MT${typeCode}`;
  }

  // PRIORITY 2: Block 4 pattern
  const block4Match = content.match(/\{4:\s*:?(\d{3})/);
  console.log(`[extractMTMessageType] Block4 regex: /\\{4:\\s*:?(\\d{3})/`);
  console.log(`[extractMTMessageType] Block4 match result:`, block4Match);
  if (block4Match) {
    const typeCode = block4Match[1];
    console.log(`[extractMTMessageType] ✓ FOUND: MT${typeCode} from Block 4`);
    return `MT${typeCode}`;
  }

  // PRIORITY 3: Field patterns
  console.log(`[extractMTMessageType] Checking field patterns...`);
  if (content.includes(':103:')) {
    console.log(`[extractMTMessageType] ✓ FOUND: MT103 via :103: field`);
    return 'MT103';
  }
  if (content.includes(':202:')) return 'MT202';
  if (content.includes(':940:')) return 'MT940';

  // PRIORITY 4: Old pattern :0: with country code
  const match = content.match(/^:0:\s*([A-Z]{2})(\d{3})/m);
  console.log(`[extractMTMessageType] Old :0: pattern: /^:0:\\s*([A-Z]{2})(\\d{3})/m`);
  console.log(`[extractMTMessageType] Old :0: match result:`, match);
  if (match) {
    const typeCode = `${match[1]}${match[2]}`;
    console.log(`[extractMTMessageType] ✓ FOUND: ${typeCode} from :0: pattern`);
    return typeCode;
  }

  // PRIORITY 5: Last resort - MT pattern
  const fileMatch = content.match(/MT(\d{3})/);
  console.log(`[extractMTMessageType] MT pattern regex: /MT(\\d{3})/`);
  console.log(`[extractMTMessageType] MT pattern match result:`, fileMatch);
  if (fileMatch) {
    console.log(`[extractMTMessageType] ✓ FOUND: MT${fileMatch[1]} from MT pattern`);
    return `MT${fileMatch[1]}`;
  }

  console.log(`[extractMTMessageType] ❌ NO MATCH FOUND - RETURNING MT000`);
  console.log(`[extractMTMessageType] ========== END DETECTION ==========\n`);
  return "MT000";
};

/**
 * Extract SWIFT field value from MT format
 * SWIFT uses :TAG: format, e.g., :20: for Reference
 */
const extractSWIFTField = (content, fieldTag) => {
  const regex = new RegExp(`:${fieldTag}:([^:]*?)(?=:[0-9A-Z]+:|$)`, "s");
  const match = content.match(regex);
  return match ? match[1].trim() : null;
  
};

/**
 * Parse MT file details from SWIFT text format
 */
const parseMTDetailsFromFile = (fileName, filePath, fileContent) => {
  try {
    const messageType = extractMTMessageType(fileContent);

    const transactionReference =
      extractSWIFTField(fileContent, "20") || uuidv4();
    const amountStr = extractSWIFTField(fileContent, "32A") || null;
    const amount = amountStr ? parseFloat(amountStr.substring(9)) : null;
    const currency =
      extractSWIFTField(fileContent, "32A")?.substring(6, 9) || null;
    const valueDate =
      extractSWIFTField(fileContent, "32A")?.substring(0, 6) || null;
    const senderBIC = extractSWIFTField(fileContent, "50") || null;
    const receiverBIC = extractSWIFTField(fileContent, "59") || null;
    const orderingCustomer =
      extractSWIFTField(fileContent, "50K") || senderBIC || null;
    const beneficiaryCustomer =
      extractSWIFTField(fileContent, "59") || receiverBIC || null;
    const orderingInstitution =
      extractSWIFTField(fileContent, "52A") || senderBIC || null;
    const beneficiaryInstitution =
      extractSWIFTField(fileContent, "57A") || receiverBIC || null;
    const intermediaryBIC = extractSWIFTField(fileContent, "56A") || null;
    const accountWithInstitution =
      extractSWIFTField(fileContent, "57A") || null;
    const remittanceInfo = extractSWIFTField(fileContent, "70") || null;
    const detailsOfCharges = extractSWIFTField(fileContent, "71A") || null;
    const transactionStatus =
      extractSWIFTField(fileContent, "23E") || "PENDING";

    return {
      file_name: fileName,
      file_path: filePath,
      message_type: messageType,
      message_id: transactionReference,
      transaction_reference: transactionReference,
      related_reference: extractSWIFTField(fileContent, "21"),
      value_date: valueDate,
      amount: amount,
      currency: currency,
      ordering_customer: orderingCustomer,
      ordering_institution: orderingInstitution,
      beneficiary_customer: beneficiaryCustomer,
      beneficiary_institution: beneficiaryInstitution,
      sender_bic: senderBIC,
      receiver_bic: receiverBIC,
      intermediary_bic: intermediaryBIC,
      account_with_institution: accountWithInstitution,
      remittance_info: remittanceInfo,
      details_of_charges: detailsOfCharges,
      transaction_status: transactionStatus,
      raw_content: fileContent,
      is_printed: "T",
      print_attempt_count: 0,
      processed_by: "SYSTEM",
      created_at: new Date(),
      updated_at: new Date(),
    };
  } catch (error) {
    console.error(`Error parsing MT file ${fileName}:`, error);
    throw error;
  }
};

/**
 * Insert MT details into TB_MT_DETAILS table
 */
const insertMTDetailsToDb = async (mtDetails) => {
  try {
    console.log(`[DB] Attempting to insert MT details for: ${mtDetails.file_name}`);
    console.log(`[DB] Message Type: ${mtDetails.message_type}`);
    console.log(`[DB] Amount: ${mtDetails.amount}, Currency: ${mtDetails.currency}`);

    const query = `
      INSERT INTO TB_MT_DETAILS (
        file_name, file_path, message_type, message_id, transaction_reference,
        related_reference, value_date, amount, currency, ordering_customer,
        ordering_institution, beneficiary_customer, beneficiary_institution,
        sender_bic, receiver_bic, intermediary_bic, account_with_institution,
        remittance_info, details_of_charges, transaction_status, raw_content,
        is_printed, print_attempt_count, processed_by, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15, $16, $17, $18, $19, $20,
        $21, $22, $23, $24, $25, $26
      )
      RETURNING mt_id;
    `;

    const truncate = (str, maxLen) => str ? String(str).substring(0, maxLen) : null;

    const result = await pgConnectionConfig.query(query, [
      truncate(mtDetails.file_name, 255),
      truncate(mtDetails.file_path, 500),
      truncate(mtDetails.message_type, 20),
      truncate(mtDetails.message_id, 255),
      truncate(mtDetails.transaction_reference, 255),
      truncate(mtDetails.related_reference, 255),
      truncate(mtDetails.value_date, 6),
      mtDetails.amount,
      truncate(mtDetails.currency, 3),
      truncate(mtDetails.ordering_customer, 255),
      truncate(mtDetails.ordering_institution, 255),
      truncate(mtDetails.beneficiary_customer, 255),
      truncate(mtDetails.beneficiary_institution, 255),
      truncate(mtDetails.sender_bic, 11),
      truncate(mtDetails.receiver_bic, 11),
      truncate(mtDetails.intermediary_bic, 11),
      truncate(mtDetails.account_with_institution, 255),
      truncate(mtDetails.remittance_info, 500),
      truncate(mtDetails.details_of_charges, 255),
      truncate(mtDetails.transaction_status, 50),
      mtDetails.raw_content,
      mtDetails.is_printed,
      mtDetails.print_attempt_count,
      truncate(mtDetails.processed_by, 100),
      mtDetails.created_at,
      mtDetails.updated_at,
    ]);

    console.log(`[DB] ✓ Insert successful! MT ID: ${result.rows[0].mt_id}`);
    return { wasSuccessful: true, data: { mtId: result.rows[0].mt_id } };

  } catch (error) {
    console.error(`[DB] ✗ Insert failed for ${mtDetails.file_name}:`);
    console.error(`[DB] Error Code: ${error.code}`);
    console.error(`[DB] Error Message: ${error.message}`);
    console.error(`[DB] Error Detail: ${error.detail}`);
    return { wasSuccessful: false, errorMessage: error.message };
  }
};
/**
 * Insert transfer audit log
 */
const insertTransferAuditLog = async (
  fileName,
  sourcePath,
  destinationPath,
  status,
  fileSize = 0,
  backupPath = null,
  transferReference = null,
  transferAmount = null,
  senderAccount = 'SYSTEM',
  receiverAccount = 'SYSTEM',
) => {
  try {
    const query = `
      INSERT INTO TB_FILE_TRANSFER_AND_AUDIT_LOGS (
        file_name,
        source_path,
        source_path_type,
        destination_path,
        destination_path_type,
        has_backup,
        backup_path,
        backup_path_type,
        transfer_status,
        file_size,
        transfer_amount,
        transfer_reference,
        sender_account,
        receiver_account,
        created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, CURRENT_TIMESTAMP)
      RETURNING transfer_reference;
    `;

    const truncate = (str, maxLen) => str ? String(str).substring(0, maxLen) : null;

    const result = await pgConnectionConfig.query(query, [
      truncate(fileName, 255),
      truncate(sourcePath, 500),
      'LOCAL',
      truncate(destinationPath, 500),
      'LOCAL',
      backupPath ? true : false,
      truncate(backupPath, 500),
      backupPath ? 'LOCAL' : null,
      truncate(status, 50),
      fileSize,
      transferAmount,
      truncate(transferReference || uuidv4(), 50),
      truncate(senderAccount, 255),
      truncate(receiverAccount, 255),
    ]);

    return result.rows[0].transfer_reference;
  } catch (error) {
    console.error('Error inserting audit log:', error);
    throw error;
  }
};

/**
 * Create backup of file
 */
const createBackup = async (fileName, filePath, backupPath) => {
  try {
    if (!backupPath) return null;

    const backupFileName = `${Date.now()}_${fileName}`;
    const backupFilePath = path.join(backupPath, backupFileName);

    await fs.mkdir(backupPath, { recursive: true });
    await fs.copyFile(filePath, backupFilePath);

    return backupFilePath;
  } catch (error) {
    console.error(`Error creating backup for ${fileName}:`, error);
    throw error;
  }
};

const getNearestExistingParent = async (targetPath) => {
  let currentPath = path.resolve(targetPath);

  while (true) {
    try {
      const stats = await fs.stat(currentPath);
      if (stats.isDirectory()) {
        return currentPath;
      }

      return path.dirname(currentPath);
    } catch {
      const parent = path.dirname(currentPath);
      if (parent === currentPath) {
        return null;
      }
      currentPath = parent;
    }
  }
};

const validateRuntimePaths = async ({ sourcePath, destinationPath, backupPath, enableBackup }) => {
  if (!sourcePath || !destinationPath) {
    throw new Error("Source path and destination path are required");
  }

  const normalizedSourcePath = path.resolve(sourcePath);
  const normalizedDestinationPath = path.resolve(destinationPath);
  const normalizedBackupPath = backupPath ? path.resolve(backupPath) : null;

  try {
    await fs.access(normalizedSourcePath, fs.constants.R_OK);
  } catch {
    throw new Error(
      `Source path is not readable or does not exist: ${normalizedSourcePath}`,
    );
  }

  const destinationParent = await getNearestExistingParent(normalizedDestinationPath);
  if (!destinationParent) {
    throw new Error(`Destination path is invalid: ${normalizedDestinationPath}`);
  }

  try {
    await fs.access(destinationParent, fs.constants.W_OK);
  } catch {
    throw new Error(
      `Destination path parent is not writable: ${destinationParent}. Update MT configuration to a folder this service account can write to.`,
    );
  }

  if (enableBackup && normalizedBackupPath) {
    const backupParent = await getNearestExistingParent(normalizedBackupPath);
    if (!backupParent) {
      throw new Error(`Backup path is invalid: ${normalizedBackupPath}`);
    }

    try {
      await fs.access(backupParent, fs.constants.W_OK);
    } catch {
      throw new Error(
        `Backup path parent is not writable: ${backupParent}. Update MT configuration to a folder this service account can write to.`,
      );
    }
  }

  return {
    sourcePath: normalizedSourcePath,
    destinationPath: normalizedDestinationPath,
    backupPath: normalizedBackupPath,
  };
};

/**
 * Move file from source to destination
 */
const moveFile = async (sourcePath, destinationPath) => {
  try {
    try {
      await fs.rename(sourcePath, destinationPath);
      return true;
    } catch (error) {
      if (error.code === "EXDEV") {
        await fs.copyFile(sourcePath, destinationPath);
        await fs.unlink(sourcePath);
        return true;
      }
      throw error;
    }
  } catch (error) {
    console.error(
      `Error moving file from ${sourcePath} to ${destinationPath}:`,
      error,
    );
    throw error;
  }
};

/**
 * Internal logic for processing MT files (can be called by API or file watcher)
 */
export const processMTFilesLogic = async (
  sourcePath,
  destinationPath,
  backupPath,
  enableBackup,
  allowedExtensions,
) => {
  const results = {
    successful: [],
    failed: [],
  };

  try {
    const validatedPaths = await validateRuntimePaths({
      sourcePath,
      destinationPath,
      backupPath,
      enableBackup,
    });

    const runtimeSourcePath = validatedPaths.sourcePath;
    const runtimeDestinationPath = validatedPaths.destinationPath;
    const runtimeBackupPath = validatedPaths.backupPath;

    await fs.mkdir(runtimeDestinationPath, { recursive: true });

    const files = await fs.readdir(runtimeSourcePath, { withFileTypes: true });

    const mtFiles = files.filter(
      (file) =>
        file.isFile() &&
        (file.name.endsWith(".txt") || file.name.match(/MT\d{3}/i)),
    );

    if (mtFiles.length === 0) {
      console.log(`No MT files found in: ${runtimeSourcePath}`);
      return results;
    }

    console.log(`Found ${mtFiles.length} MT files to process`);

    for (const file of mtFiles) {
      try {
        const sourceFilePath = path.join(runtimeSourcePath, file.name);
        const destFilePath = path.join(runtimeDestinationPath, file.name);

        console.log(`Processing file: ${file.name}`);

        // Check if file exists before processing
        try {
          await fs.stat(sourceFilePath);
        } catch (statError) {
          console.warn(`⚠️  Skipping file - does not exist: ${sourceFilePath}`);
          results.skipped = (results.skipped || []);
          results.skipped.push({
            fileName: file.name,
            reason: 'File not found',
          });
          continue;
        }

        // Read file content
        let fileContent;
        try {
          fileContent = await fs.readFile(sourceFilePath, "utf-8");
        } catch (readError) {
          throw new Error(`Failed to read file: ${readError.message}`);
        }

        const fileStats = await fs.stat(sourceFilePath);

        // Parse MT details
        let mtDetails;
        try {
          mtDetails = parseMTDetailsFromFile(
            file.name,
            destFilePath,
            fileContent,
          );
          console.log(
            `Parsed MT details for ${file.name}:`,
            mtDetails.message_type,
          );
        } catch (parseError) {
          throw new Error(`Failed to parse MT details: ${parseError.message}`);
        }

        // Create backup if enabled
        let backupFilePath = null;
        if (enableBackup && runtimeBackupPath) {
          try {
            backupFilePath = await createBackup(
              file.name,
              sourceFilePath,
              runtimeBackupPath,
            );
            console.log(`Backup created: ${backupFilePath}`);
          } catch (backupError) {
            console.warn(`Backup failed (continuing): ${backupError.message}`);
          }
        }

        // Move file
        try {
          await moveFile(sourceFilePath, destFilePath);
          console.log(`File moved to: ${destFilePath}`);
        } catch (moveError) {
          throw new Error(`Failed to move file: ${moveError.message}`);
        }

        // Insert MT details into database
        let mtId;
        try {
          const mtDetailsResult = await insertMTDetailsToDb(mtDetails);
          console.log(`[DB-INSERT] insertMTDetailsToDb returned:`, mtDetailsResult);
          console.log(`[DB-INSERT] wasSuccessful: ${mtDetailsResult.wasSuccessful}`);
          console.log(`[DB-INSERT] data: `, mtDetailsResult.data);
          
          if (mtDetailsResult.wasSuccessful && mtDetailsResult.data) {
            mtId = mtDetailsResult.data.mtId;
            console.log(`✓ MT details inserted with ID: ${mtId}`);
          } else {
            console.warn(`✗ MT details insert failed: ${mtDetailsResult.errorMessage}`);
          }
        } catch (dbError) {
          console.warn(`Error inserting MT details (continuing): ${dbError.message}`);
        }

        // Insert transfer audit log
        let transferRef = null;
        try {
          transferRef = await insertTransferAuditLog(
            file.name,
            sourcePath,
            destFilePath,
            "Success",
            fileStats.size,
            backupFilePath,
            mtDetails.transaction_reference,
            mtDetails.amount,
            mtDetails.ordering_customer || 'N/A',
            mtDetails.beneficiary_customer || 'N/A',
          );
          console.log(`Audit log created: ${transferRef}`);
        } catch (auditError) {
          console.warn(`Audit log failed (continuing): ${auditError.message}`);
        }

        // Insert file reference for backup tracking
        if (transferRef && mtId) {
          console.log(`[BACKUP-TRACKING] Calling insertFileReferenceIntoDb for: ${file.name} (mtId: ${mtId}, transferRef: ${transferRef})`);
          const refResult = await insertFileReferenceIntoDb({
            fileName: file.name,
            transferReference: transferRef,
            mtId: mtId,
          });
          if (refResult.wasSuccessful) {
            console.log(`[BACKUP-TRACKING] ✓ MT file reference created for: ${file.name}`);
          } else {
            console.warn(`[BACKUP-TRACKING] ✗ File reference creation failed: ${refResult.errorMessage}`);
          }
        } else {
          console.warn(`[BACKUP-TRACKING] ⚠️  Skipped file reference insert - transferRef: ${transferRef}, mtId: ${mtId}`);
        }

        // Insert backup metadata if backup was created
        if (backupFilePath && mtId) {
          console.log(`[BACKUP-TRACKING] Calling insertFileBackupIntoDb  for: ${file.name} (mtId: ${mtId}, backupPath: ${backupFilePath})`);
          const backupResult = await insertFileBackupIntoDb ({
            fileName: file.name,
            originalPath: sourceFilePath,
            backupPath: backupFilePath,
            fileSize: fileStats.size,
            mtId: mtId,
          });
          if (backupResult.wasSuccessful) {
            console.log(`[BACKUP-TRACKING] ✓ MT backup metadata recorded for: ${file.name}`);
          } else {
            console.warn(`[BACKUP-TRACKING] ✗ Backup metadata creation failed: ${backupResult.errorMessage}`);
          }
        } else {
          console.warn(`[BACKUP-TRACKING] ⚠️  Skipped backup metadata insert - backupFilePath: ${backupFilePath}, mtId: ${mtId}`);
        }

        results.successful.push({
          fileName: file.name,
          mtId: mtId,
          messageType: mtDetails.message_type,
          amount: mtDetails.amount,
          currency: mtDetails.currency,
        });

        console.log(`✓ Successfully processed: ${file.name}`);
      } catch (error) {
        console.error(`✗ Error processing file ${file.name}:`, error.message);

        // Record the failure in the audit log (once per file per day), as the MX flow does,
        // so failed MT transfers show up on the dashboard instead of only in the console.
        try {
          const alreadyLogged = await pgConnectionConfig.query(
            `SELECT 1 FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS
             WHERE file_name = $1 AND transfer_status = 'Failed' AND created_at >= CURRENT_DATE
             LIMIT 1`,
            [file.name],
          );
          if (alreadyLogged.rowCount === 0) {
            await insertTransferAuditLog(
              file.name,
              path.join(runtimeSourcePath, file.name),
              path.join(runtimeDestinationPath, file.name),
              "Failed",
            );
          }
        } catch (auditError) {
          console.warn(`Failed-transfer audit log not written for ${file.name}: ${auditError.message}`);
        }

        results.failed.push({
          fileName: file.name,
          error: error.message,
        });
      }
    }
  } catch (error) {
    console.error("Error processing MT files:", error);
  }

  return results;
};

/**
 * Process MT files from source folder
 * Supports both direct path specification and database configuration
 */
export const processMTFiles = async (req, res) => {
  try {
    let sourcePath, destinationPath, backupPath, enableBackup;
    const {
      configurationName,
      sourcePath: reqSourcePath,
      destinationPath: reqDestPath,
      backupPath: reqBackupPath,
      enableBackup: reqEnableBackup,
    } = req.body;

    // Get paths from database configuration if configurationName is provided
    if (configurationName) {
      try {
        const config = await getMTPathConfiguration(configurationName);
        sourcePath = config.source_path;
        destinationPath = config.destination_path;
        backupPath = config.backup_path;
        enableBackup = config.enable_backup;
      } catch (error) {
        return res.status(400).json({
          success: false,
          message: error.message,
        });
      }
    } else {
      // Use paths from request body
      sourcePath = reqSourcePath;
      destinationPath = reqDestPath;
      backupPath = reqBackupPath;
      enableBackup = reqEnableBackup !== undefined ? reqEnableBackup : true;
    }

    if (!sourcePath || !destinationPath) {
      return res.status(400).json({
        success: false,
        message:
          "sourcePath and destinationPath are required (either via configurationName or directly)",
      });
    }

    const results = {
      successful: [],
      failed: [],
    };

    try {
      await fs.mkdir(destinationPath, { recursive: true });

      const files = await fs.readdir(sourcePath, { withFileTypes: true });

      const mtFiles = files.filter(
        (file) =>
          file.isFile() &&
          (file.name.endsWith(".txt") || file.name.match(/MT\d{3}/i)),
      );

      if (mtFiles.length === 0) {
        return res.json({
          success: false,
          message: `No MT .txt files found in: ${sourcePath}`,
          results,
        });
      }

      for (const file of mtFiles) {
        try {
          const sourceFilePath = path.join(sourcePath, file.name);
          const destFilePath = path.join(destinationPath, file.name);

          const fileContent = await fs.readFile(sourceFilePath, "utf-8");
          const fileStats = await fs.stat(sourceFilePath);

          const mtDetails = parseMTDetailsFromFile(
            file.name,
            destFilePath,
            fileContent,
          );

          let backupFilePath = null;
          if (enableBackup && backupPath) {
            backupFilePath = await createBackup(
              file.name,
              sourceFilePath,
              backupPath,
            );
          }

          await moveFile(sourceFilePath, destFilePath);
          const mtDetailsResult = await insertMTDetailsToDb(mtDetails);
          let mtId = null;
          if (mtDetailsResult.wasSuccessful && mtDetailsResult.data) {
            mtId = mtDetailsResult.data.mtId;
          }

          const transferRef = await insertTransferAuditLog(
            file.name,
            sourcePath,
            destFilePath,
            "Success",
            fileStats.size,
            backupFilePath,
            mtDetails.transaction_reference,
            mtDetails.amount,
            mtDetails.ordering_customer || 'N/A',
            mtDetails.beneficiary_customer || 'N/A',
          );

          // Insert file reference for backup tracking
          if (transferRef && mtId) {
            console.log(`[BACKUP-TRACKING] Calling insertFileReferenceIntoDb for: ${file.name} (mtId: ${mtId}, transferRef: ${transferRef})`);
            const refResult = await insertFileReferenceIntoDb({
              fileName: file.name,
              transferReference: transferRef,
              mtId: mtId,
            });
            if (refResult.wasSuccessful) {
              console.log(`[BACKUP-TRACKING] ✓ MT file reference created for: ${file.name}`);
            } else {
              console.warn(`[BACKUP-TRACKING] ✗ File reference creation failed: ${refResult.errorMessage}`);
            }
          } else {
            console.warn(`[BACKUP-TRACKING] ⚠️  Skipped file reference insert - transferRef: ${transferRef}, mtId: ${mtId}`);
          }

          // Insert backup metadata if backup was created
          if (backupFilePath && mtId) {
            console.log(`[BACKUP-TRACKING] Calling insertFileBackupIntoDb  for: ${file.name} (mtId: ${mtId}, backupPath: ${backupFilePath})`);
            const backupResult = await insertFileBackupIntoDb ({
              fileName: file.name,
              originalPath: sourceFilePath,
              backupPath: backupFilePath,
              fileSize: fileStats.size,
              mtId: mtId,
            });
            if (backupResult.wasSuccessful) {
              console.log(`[BACKUP-TRACKING] ✓ MT backup metadata recorded for: ${file.name}`);
            } else {
              console.warn(`[BACKUP-TRACKING] ✗ Backup metadata creation failed: ${backupResult.errorMessage}`);
            }
          } else {
            console.warn(`[BACKUP-TRACKING] ⚠️  Skipped backup metadata insert - backupFilePath: ${backupFilePath}, mtId: ${mtId}`);
          }

          results.successful.push({
            fileName: file.name,
            transferReference: transferRef,
            messageType: mtDetails.message_type,
            amount: mtDetails.amount,
            currency: mtDetails.currency,
          });
        } catch (error) {
          await insertTransferAuditLog(
            file.name,
            sourcePath,
            path.join(destinationPath, file.name),
            `Failed: ${error.message}`,
            0,
            null,
            null,
            null,
            'N/A',
            'N/A',
          );

          results.failed.push({
            fileName: file.name,
            error: error.message,
          });
        }
      }

      const successCount = results.successful.length;
      const failCount = results.failed.length;

      res.json({
        success: successCount > 0,
        message: `Transfer completed - ${successCount} successful, ${failCount} failed out of ${mtFiles.length} files`,
        configurationName: configurationName || null,
        sourcePath: sourcePath,
        destinationPath: destinationPath,
        results,
      });
    } catch (error) {
      console.error("Error processing MT files:", error);
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  } catch (error) {
    console.error("Error in processMTFiles:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Get MT Dashboard Stats
 */
export const getMTDashboardStats = async (req, res) => {
  try {
    // Extract date from query parameters, default to today
    const dateParam = req.query.date;
    const targetDate = dateParam || new Date().toISOString().split('T')[0];
    
    console.log(`[getMTDashboardStats] Fetching stats for date:`, targetDate);

    const totalQuery = `
        SELECT
            COUNT(*) as total_files,
            COUNT(CASE WHEN is_printed = 'F' THEN 1 END) as printed_files,
            COUNT(CASE WHEN is_printed = 'T' THEN 1 END) as pending_print,
            COUNT(CASE WHEN print_attempt_count > 1 AND is_printed = 'T' THEN 1 END) as failed_prints
        FROM TB_MT_DETAILS
        WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
    `;

    const backupStatsQuery = 
    ` SELECT DISTINCT
            fr.file_ref_id, fr.file_name, fr.transfer_reference, fr.created_at,
            mx.mt_id, mx.is_printed, ft.transfer_status
        FROM TB_FILE_REFERENCES fr
        INNER JOIN TB_MT_DETAILS mx ON fr.file_name = mx.file_name
        INNER JOIN TB_FILE_TRANSFER_AND_AUDIT_LOGS ft ON mx.file_name = ft.file_name
        WHERE mx.is_printed = 'F'
        AND ft.transfer_status = 'Success'
        AND (mx.created_at >= $1::date AND mx.created_at < $1::date + INTERVAL '1 day')
        ORDER BY fr.created_at DESC
        LIMIT 10
    `;

    const backupCountQuery = `
		  SELECT
            COUNT(DISTINCT fr.file_ref_id) as total_backup_files,
            COUNT(DISTINCT fr.transfer_reference) as unique_transfers,
            MAX(fr.created_at) as latest_backup
        FROM TB_FILE_REFERENCES fr
        INNER JOIN TB_MT_DETAILS mx ON fr.file_name = mx.file_name
        INNER JOIN TB_FILE_TRANSFER_AND_AUDIT_LOGS ft ON mx.file_name = ft.file_name
        WHERE mx.is_printed = 'F'
        AND ft.transfer_status = 'Success'
        AND (mx.created_at >= $1::date AND mx.created_at < $1::date + INTERVAL '1 day')`;

    const currencyQuery = `
        SELECT
            currency,
            COUNT(*) as count,
            SUM(CASE WHEN is_printed = 'T' THEN 1 ELSE 0 END) as printed_count
        FROM TB_MT_DETAILS
        WHERE currency IS NOT NULL
        AND (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
        GROUP BY currency
        ORDER BY count DESC
    `;

    const recentQuery = `
        SELECT
            mt_id,
            message_type,
            file_name,
            file_path,
            currency,
            ordering_customer,
            beneficiary_customer,
            amount,
            is_printed,
            created_at,
            printed_at
        FROM TB_MT_DETAILS
        WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
        ORDER BY created_at DESC
        LIMIT 10
    `;

    const dailyPrintedStatsQuery = `
        SELECT
            COUNT(*) as total_printed,
            COUNT(DISTINCT currency) as unique_currencies,
            COALESCE(SUM(amount), 0) as total_amount
        FROM TB_MT_DETAILS
        WHERE is_printed = 'F'
        AND (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
    `;

    const dailyPendingStatsQuery = `
        SELECT
            COUNT(*) as total_pending,
            COUNT(DISTINCT currency) as unique_currencies,
            COALESCE(SUM(amount), 0) as total_amount
        FROM TB_MT_DETAILS
        WHERE is_printed = 'T'
        AND (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
    `;

    const dailyFailedStatsQuery = `
        SELECT
            COUNT(*) as total_failed,
            COUNT(DISTINCT currency) as unique_currencies,
            COALESCE(SUM(amount), 0) as total_amount
        FROM TB_MT_DETAILS
        WHERE print_attempt_count > 1 
        AND is_printed = 'T'
        AND (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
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
        INNER JOIN TB_MT_DETAILS mt ON mt.file_name = ft.file_name
        WHERE (ft.created_at >= $1::date AND ft.created_at < $1::date + INTERVAL '1 day')
          AND (mt.created_at >= $1::date AND mt.created_at < $1::date + INTERVAL '1 day')
      )
      SELECT
        COUNT(*) as total_moved,
        COUNT(*) FILTER (WHERE transfer_status = 'Success') as successful_moves,
        COUNT(*) FILTER (WHERE transfer_status != 'Success') as failed_moves,
        COALESCE(SUM(file_size), 0) as total_size_bytes
      FROM daily_logs
      WHERE rn = 1
    `;

    // Unique successfully moved MT files for the selected date (no retry inflation)
    const movedCountQuery = `
      WITH successful_moves AS (
        SELECT DISTINCT ON (ft.file_name)
          ft.file_name,
          ft.created_at
        FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS ft
        INNER JOIN TB_MT_DETAILS mt ON mt.file_name = ft.file_name
        WHERE ft.transfer_status = 'Success'
          AND (ft.created_at >= $1::date AND ft.created_at < $1::date + INTERVAL '1 day')
          AND (mt.created_at >= $1::date AND mt.created_at < $1::date + INTERVAL '1 day')
        ORDER BY ft.file_name, ft.created_at DESC
      )
      SELECT
        COUNT(*) AS total_moved_files,
        COUNT(*) AS moved_files_today
      FROM successful_moves
    `;

    const dailyTotalStatsQuery = `
        SELECT
            COUNT(*) as total_files
        FROM TB_MT_DETAILS
        WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
    `;

    

    const [
      totalResult,
      currencyResult,
      recentResult,
      dailyPrintedStatsResult,
      dailyPendingStatsResult,
      dailyFailedStatsResult,
      dailyMovedStatsResult,
      dailyTotalStatsResult,
      backupStatsResult, 
      backupCountResult,
      movedCountResult,
    ] = await Promise.all([
      pgConnectionConfig.query(totalQuery, [targetDate]),
      pgConnectionConfig.query(currencyQuery, [targetDate]),
      pgConnectionConfig.query(recentQuery, [targetDate]),
      pgConnectionConfig.query(dailyPrintedStatsQuery, [targetDate]),
      pgConnectionConfig.query(dailyPendingStatsQuery, [targetDate]),
      pgConnectionConfig.query(dailyFailedStatsQuery, [targetDate]),
      pgConnectionConfig.query(dailyMovedStatsQuery, [targetDate]),
      pgConnectionConfig.query(dailyTotalStatsQuery, [targetDate]),
      pgConnectionConfig.query(backupStatsQuery, [targetDate]),
      pgConnectionConfig.query(backupCountQuery, [targetDate]),
      pgConnectionConfig.query(movedCountQuery, [targetDate]),
    ]);

    const stats = totalResult.rows[0];
    const dailyPrintedStats = dailyPrintedStatsResult.rows[0];
    const dailyPendingStats = dailyPendingStatsResult.rows[0];
    const dailyFailedStats = dailyFailedStatsResult.rows[0];
    const dailyMovedStats = dailyMovedStatsResult.rows[0];
    const dailyTotalStats = dailyTotalStatsResult.rows[0];
    const movedStatsCounts = movedCountResult.rows[0];


    // Map backup files with all necessary fields
    const mappedBackupFiles = backupStatsResult.rows.map(row => ({
      file_ref_id: row.file_ref_id,
      file_name: row.file_name,
      transfer_reference: row.transfer_reference,
      created_at: row.created_at,
      mt_id: row.mt_id,
      is_printed: row.is_printed,
      transfer_status: row.transfer_status,
    }));


    const totalFiles = parseInt(stats.total_files) || 0;
    const successfulMoves = parseInt(dailyMovedStats.successful_moves) || 0;
    const failedMoves = parseInt(dailyMovedStats.failed_moves) || 0;
    // Transfer-pending = files not yet successfully moved and not failed on latest attempt
    const pendingTransfers = Math.max(0, totalFiles - successfulMoves - failedMoves);

    res.json({
      success: true,
      data: {
        totals: {
          total_files: totalFiles,
          printed_files: parseInt(stats.printed_files) || 0,
          pending_print: parseInt(stats.pending_print) || 0,
          failed_prints: parseInt(stats.failed_prints) || 0,
          pending_transfers: pendingTransfers,
        },
        moved_files_today: {
          total_moved_files: parseInt(movedStatsCounts.total_moved_files) || 0,
          moved_files_today: parseInt(movedStatsCounts.moved_files_today) || 0,
        },
        daily_stats: {
          printed: {
            total_printed: parseInt(dailyPrintedStats.total_printed) || 0,
            unique_currencies:
              parseInt(dailyPrintedStats.unique_currencies) || 0,
            total_amount: parseFloat(dailyPrintedStats.total_amount) || 0,
          },
          pending: {
            total_pending: parseInt(dailyPendingStats.total_pending) || 0,
            unique_currencies:
              parseInt(dailyPendingStats.unique_currencies) || 0,
            total_amount: parseFloat(dailyPendingStats.total_amount) || 0,
          },
          failed: {
            total_failed: parseInt(dailyFailedStats.total_failed) || 0,
            unique_currencies:
              parseInt(dailyFailedStats.unique_currencies) || 0,
            total_amount: parseFloat(dailyFailedStats.total_amount) || 0,
          },
          moved: {
            total_moved: parseInt(dailyMovedStats.total_moved) || 0,
            successful_moves: successfulMoves,
            failed_moves: failedMoves,
            pending_transfers: pendingTransfers,
            total_size_bytes: parseInt(dailyMovedStats.total_size_bytes) || 0,
          },
          total: {
            total_files: parseInt(dailyTotalStats.total_files) || 0,
          },
          daily_transactions: {
            by_currency: currencyResult.rows,
            recent_files: recentResult.rows,
            backup_files: mappedBackupFiles,
            backup_stats: backupCountResult.rows[0],
          },
        },
      },
    });
  } catch (error) {
    console.error("Error fetching MT dashboard stats:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

/**
 * DIAGNOSTIC: Check data integrity for backup query
 * Helps identify why the backup query returns no results
 */
export const getDiagnosticBackupData = async (req, res) => {
  try {
    const { date } = req.query;
    const targetDate = date || new Date().toISOString().split('T')[0];

    console.log(`[DIAGNOSTIC] Checking backup data for date: ${targetDate}`);

    // Check 1: Files in TB_MT_DETAILS with is_printed = 'F' (printed)
    const mtDetailsQuery = `
      SELECT file_name, is_printed, created_at
      FROM TB_MT_DETAILS
      WHERE is_printed = 'F'
      AND (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
      ORDER BY created_at DESC
    `;

    // Check 2: Files in TB_FILE_TRANSFER_AND_AUDIT_LOGS with transfer_status = 'Success'
    const auditLogsQuery = `
      SELECT DISTINCT file_name, transfer_status, created_at
      FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS
      WHERE transfer_status = 'Success'
      AND (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
      ORDER BY created_at DESC
    `;

    // Check 3: Files in TB_FILE_REFERENCES
    const fileReferencesQuery = `
      SELECT file_name, transfer_reference, created_at
      FROM TB_FILE_REFERENCES
      WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
      ORDER BY created_at DESC
    `;

    // Check 4: The actual backup query result (should match both MT_DETAILS and AUDIT_LOGS)
    const backupQueryResult = `
      SELECT DISTINCT
        fr.file_name, fr.transfer_reference, fr.created_at as ref_created,
        mx.is_printed, mx.created_at as mt_created,
        ft.transfer_status, ft.created_at as audit_created
      FROM TB_FILE_REFERENCES fr
      INNER JOIN TB_MT_DETAILS mx ON fr.file_name = mx.file_name
      INNER JOIN TB_FILE_TRANSFER_AND_AUDIT_LOGS ft ON mx.file_name = ft.file_name
      WHERE mx.is_printed = 'F'
      AND ft.transfer_status = 'Success'
      AND (mx.created_at >= $1::date AND mx.created_at < $1::date + INTERVAL '1 day')
      ORDER BY fr.created_at DESC
    `;

    // Check 5: Find files that are "printed" but not in file references
    const orphanedPrintedQuery = `
      SELECT DISTINCT mt.file_name, mt.is_printed, mt.created_at
      FROM TB_MT_DETAILS mt
      LEFT JOIN TB_FILE_REFERENCES fr ON mt.file_name = fr.file_name
      WHERE mt.is_printed = 'F'
      AND (mt.created_at >= $1::date AND mt.created_at < $1::date + INTERVAL '1 day')
      AND fr.file_ref_id IS NULL
      ORDER BY mt.created_at DESC
    `;

    // Check 6: Find files that are "transferred successfully" but not in file references
    const orphanedTransfersQuery = `
      SELECT DISTINCT ft.file_name, ft.transfer_status, ft.created_at
      FROM TB_FILE_TRANSFER_AND_AUDIT_LOGS ft
      LEFT JOIN TB_FILE_REFERENCES fr ON ft.file_name = fr.file_name
      WHERE ft.transfer_status = 'Success'
      AND (ft.created_at >= $1::date AND ft.created_at < $1::date + INTERVAL '1 day')
      AND fr.file_ref_id IS NULL
      ORDER BY ft.created_at DESC
    `;

    const [
      mtDetailsResult,
      auditLogsResult,
      fileReferencesResult,
      backupResult,
      orphanedPrintedResult,
      orphanedTransfersResult,
    ] = await Promise.all([
      pgConnectionConfig.query(mtDetailsQuery, [targetDate]),
      pgConnectionConfig.query(auditLogsQuery, [targetDate]),
      pgConnectionConfig.query(fileReferencesQuery, [targetDate]),
      pgConnectionConfig.query(backupQueryResult, [targetDate]),
      pgConnectionConfig.query(orphanedPrintedQuery, [targetDate]),
      pgConnectionConfig.query(orphanedTransfersQuery, [targetDate]),
    ]);

    res.json({
      success: true,
      date: targetDate,
      diagnostics: {
        printed_files_in_mt_details: {
          count: mtDetailsResult.rows.length,
          files: mtDetailsResult.rows,
          description: "Files with is_printed = 'F' (should be printed)",
        },
        successful_transfers_in_audit_logs: {
          count: auditLogsResult.rows.length,
          files: auditLogsResult.rows,
          description: "Files with transfer_status = 'Success'",
        },
        files_in_references: {
          count: fileReferencesResult.rows.length,
          files: fileReferencesResult.rows,
          description: "All files in TB_FILE_REFERENCES",
        },
        backup_query_result: {
          count: backupResult.rows.length,
          files: backupResult.rows,
          description: "ACTUAL backup query result (should match if data is consistent)",
        },
        orphaned_printed_files: {
          count: orphanedPrintedResult.rows.length,
          files: orphanedPrintedResult.rows,
          description: "Printed files NOT in TB_FILE_REFERENCES (data issue)",
        },
        orphaned_transferred_files: {
          count: orphanedTransfersResult.rows.length,
          files: orphanedTransfersResult.rows,
          description: "Successfully transferred files NOT in TB_FILE_REFERENCES (data issue)",
        },
      },
      analysis: {
        is_data_consistent: backupResult.rows.length > 0 && 
                           mtDetailsResult.rows.length > 0 && 
                           auditLogsResult.rows.length > 0,
        has_orphaned_data: orphanedPrintedResult.rows.length > 0 || orphanedTransfersResult.rows.length > 0,
      },
    });
  } catch (error) {
    console.error('[DIAGNOSTIC] Error:', error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

/**
 * Get MT stats for a specific date
 */
export const getMTStatsByDate = async (req, res) => {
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
      FROM TB_MT_DETAILS
      WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
    `;

    const printedStatsQuery = `
      SELECT
        COUNT(*) as total_printed,
        COUNT(DISTINCT currency) as unique_currencies,
        COALESCE(SUM(amount), 0) as total_amount
      FROM TB_MT_DETAILS
      WHERE is_printed = 'F'
        AND (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
    `;

    const pendingStatsQuery = `
      SELECT
        COUNT(*) as total_pending,
        COUNT(DISTINCT currency) as unique_currencies,
        COALESCE(SUM(amount), 0) as total_amount
      FROM TB_MT_DETAILS
      WHERE is_printed = 'T'
        AND (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
    `;

    const failedStatsQuery = `
      SELECT
        COUNT(*) as total_failed,
        COUNT(DISTINCT currency) as unique_currencies,
        COALESCE(SUM(amount), 0) as total_amount
      FROM TB_MT_DETAILS
      WHERE print_attempt_count > 1
        AND is_printed = 'T'
        AND (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
    `;

    const movedStatsQuery = `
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
        INNER JOIN TB_MT_DETAILS mt ON mt.file_name = ft.file_name
        WHERE (ft.created_at >= $1::date AND ft.created_at < $1::date + INTERVAL '1 day')
          AND (mt.created_at >= $1::date AND mt.created_at < $1::date + INTERVAL '1 day')
      )
      SELECT
        COUNT(*) as total_moved,
        COUNT(*) FILTER (WHERE transfer_status = 'Success') as successful_moves,
        COUNT(*) FILTER (WHERE transfer_status != 'Success') as failed_moves,
        COALESCE(SUM(file_size), 0) as total_size_bytes
      FROM daily_logs
      WHERE rn = 1
    `;

    // Files for that date
    const filesQuery = `
      

	  SELECT
        mt_id,
        beneficiary_customer,
        ordering_customer,
        message_type,
        file_name,
        file_path,
        currency,
        amount,
		transaction_reference,
        is_printed,
        created_at,
        printed_at
      FROM TB_MT_DETAILS
      WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
      ORDER BY created_at DESC
    `;

    // Backup files for that date (printed AND successfully transferred)
    const backupFilesQuery = `
      SELECT DISTINCT
        fr.file_ref_id, fr.file_name, fr.transfer_reference, fr.created_at,
        mx.mt_id, mx.is_printed, ft.transfer_status
      FROM TB_FILE_REFERENCES fr
      INNER JOIN TB_MT_DETAILS mx ON fr.file_name = mx.file_name
      INNER JOIN TB_FILE_TRANSFER_AND_AUDIT_LOGS ft ON mx.file_name = ft.file_name
      WHERE mx.is_printed = 'F'
      AND ft.transfer_status = 'Success'
      AND (mx.created_at >= $1::date AND mx.created_at < $1::date + INTERVAL '1 day')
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
      filesResult,
      backupFilesResult,
    ] = await Promise.all([
      pgConnectionConfig.query(totalStatsQuery, [date]),
      pgConnectionConfig.query(printedStatsQuery, [date]),
      pgConnectionConfig.query(pendingStatsQuery, [date]),
      pgConnectionConfig.query(failedStatsQuery, [date]),
      pgConnectionConfig.query(movedStatsQuery, [date]),
      pgConnectionConfig.query(filesQuery, [date]),
      pgConnectionConfig.query(backupFilesQuery, [date]),
    ]);

    // --- Extract rows ---
    const totalStats = totalResult.rows[0];
    const printedStats = printedResult.rows[0];
    const pendingStats = pendingResult.rows[0];
    const failedStats = failedResult.rows[0];
    const movedStats = movedResult.rows[0];
    const files = filesResult.rows;
    const backupFiles = backupFilesResult.rows;

    // --- Response: same shape as daily_stats ---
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
        },
        files,
        daily_transactions: {
          backup_files: backupFiles,
        },
      },
    });
  } catch (error) {
    console.error('Error fetching MT stats by date:', error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

/**
 * Get today's MT files
 */
export const getMTTodaysFiles = async (req, res) => {
  try {
    const dateParam = req.query.date;
    const targetDate = dateParam || new Date().toISOString().split('T')[0];
    
    console.log(`[getMTTodaysFiles] Fetching files for date:`, targetDate);

    const todaysFilesQuery = `
        SELECT
            mt_id,
            message_type,
            file_name,
            file_path,
            currency,
            amount,
            ordering_customer,
            beneficiary_customer,
            is_printed,
            created_at,
            printed_at,
            print_attempt_count
      
        FROM TB_MT_DETAILS
        WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
        ORDER BY created_at DESC
    `;

    const result = await pgConnectionConfig.query(todaysFilesQuery, [targetDate]);

    res.json({
      success: true,
      data: {
        daily_transactions: {
          todays_files: result.rows,
          total_count: result.rows.length,
        },
      },
    });
  } catch (error) {
    console.error("Error fetching MT files:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

/**
 * Get Pending MT Files
 */
export const getMTPendingFiles = async (req, res) => {
  try {
    const query = `
        SELECT
            mt_id,
            file_name,
            file_path,
            message_type,
            currency,
            amount,
            transaction_reference,
            ordering_customer,
            beneficiary_customer,
            is_printed,
            created_at
        FROM TB_MT_DETAILS 
        WHERE is_printed = 'T' 
        ORDER BY created_at DESC
    `;
    const result = await pgConnectionConfig.query(query);

    res.json({
      success: true,
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Error fetching pending MT files:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

/**
 * Get MT Files by Currency
 */
export const getMTFilesByCurrency = async (req, res) => {
  try {
    const { currency } = req.params;
    const { printStatus, limit = 100, offset = 0 } = req.query;

    let query = `
        SELECT
            mt_id,
            file_name,
            message_type,
            currency,
            amount,
            ordering_customer,
            beneficiary_customer,
            is_printed,
            created_at,
            printed_at
        FROM TB_MT_DETAILS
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
    console.error("Error fetching MT files by currency:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

/**
 * Print MT Files
 */
export const printMTFiles = async (req, res) => {
  try {
    const { fileIds, currency } = req.body;

    // Get files to print
    let query =
      "SELECT mt_id, file_name, file_path FROM TB_MT_DETAILS WHERE is_printed = 'T'";
    const params = [];

    if (fileIds && fileIds.length > 0) {
      query += " AND mt_id = ANY($1)";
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
        message: "No MT files to print",
        results: [],
      });
    }

    // Mark as printed
    const results = [];
    for (const file of filesToPrint) {
      try {
        // Mark as printed
        await pgConnectionConfig.query(
          `UPDATE TB_MT_DETAILS
           SET is_printed = 'F',
               printed_at = CURRENT_TIMESTAMP,
               print_attempt_count = print_attempt_count + 1
           WHERE mt_id = $1`,
          [file.mt_id],
        );

        // Create file reference for printed file tracking
        const printRef = uuidv4();
        const printRefResult = await insertFileReferenceIntoDb({
          fileName: file.file_name,
          transferReference: printRef,
          mtId: file.mt_id,
        });
        if (printRefResult.wasSuccessful) {
          console.log(`MT file reference created for printed file: ${file.file_name}`);
        } else {
          console.warn(`File reference creation failed for printed file: ${printRefResult.errorMessage}`);
        }

        results.push({
          mt_id: file.mt_id,
          file_name: file.file_name,
          success: true,
        });
      } catch (error) {
        console.error(
          `Error marking MT file ${file.file_name} as printed:`,
          error,
        );

        await pgConnectionConfig.query(
          "UPDATE TB_MT_DETAILS SET print_attempt_count = print_attempt_count + 1 WHERE mt_id = $1",
          [file.mt_id],
        );

        results.push({
          mt_id: file.mt_id,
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
      message: `Printed ${successCount} MT files successfully, ${failCount} failed`,
      results,
    });
  } catch (error) {
    console.error("Error printing MT files:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

/**
 * Mark MT File as Printed
 */
export const markMTAsPrinted = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
        UPDATE TB_MT_DETAILS
        SET is_printed = 'F',
            printed_at = CURRENT_TIMESTAMP,
            print_attempt_count = print_attempt_count + 1
        WHERE mt_id = $1
        RETURNING *
    `;

    const result = await pgConnectionConfig.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        errorMessage: "MT file not found",
      });
    }

    res.json({
      success: true,
      message: "MT file marked as printed",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error marking MT file as printed:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
  }
};

/**
 * Get MT Printing Analytics by Currency
 */
export const getMTPrintingAnalyticsByCurrency = async (req, res) => {
  try {
    const query = `
        SELECT
            currency,
            COUNT(*) as total_files,
            COUNT(CASE WHEN is_printed = 'F' THEN 1 END) as printed_files,
            COUNT(CASE WHEN is_printed = 'T' THEN 1 END) as pending_files
        FROM TB_MT_DETAILS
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
        FROM TB_MT_DETAILS
        WHERE currency IS NOT NULL
          AND (created_at >= CURRENT_DATE AND created_at < CURRENT_DATE + INTERVAL '1 day')
        GROUP BY currency
        ORDER BY total_files DESC
    `;

    const [result, dailyResult] = await Promise.all([
      pgConnectionConfig.query(query),
      pgConnectionConfig.query(dailyQuery),
    ]);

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
    console.error("Error fetching MT printing analytics by currency:", error);
    res.status(500).json({
      success: false,
      errorMessage: error.message,
    });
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
        FROM TB_MT_DETAILS
        WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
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
        FROM TB_MT_DETAILS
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

/**
 * Print MT Files from Destination Folder (No Conversion)
 * Picks up MT files from the destination folder and sends them directly to printer
 * Generates a printable template for each file before printing
 */
export const printMTFilesFromDestination = async (req, res) => {
  try {
    const startTime = Date.now();
    const fs = await import('fs/promises');
    const path = await import('path');
    const { initiatePrintJob } = await import('../utilities/printJobInitiator.js');
    const { generateMtPrintFile } = await import('../services/conversions/mtPrintTemplateGenerator.js');

    // Get destination path from request or database
    const { destinationPath: requestDestPath, printerUrl: requestPrinterUrl } = req.body || {};
    
    let destinationPath = requestDestPath;
    let printerUrl = requestPrinterUrl || process.env.PRINTER_URL;

    // If destination path not provided, get from database
    if (!destinationPath) {
      try {
        const dbConfig = await pgConnectionConfig.query(
          'SELECT destination_path FROM TB_MT_PRINTPATHS WHERE is_active = true ORDER BY print_path_id DESC LIMIT 1'
        );
        if (dbConfig.rows.length > 0) {
          destinationPath = dbConfig.rows[0].destination_path;
          console.log(`[MT Print] Got destination path from DB: ${destinationPath}`);
        }
      } catch (dbError) {
        console.warn('Could not fetch destination path from database:', dbError.message);
      }
    }

    // Fallback to environment variables
    if (!destinationPath) {
      destinationPath = process.env.AUTO_START_DESTINATION_PATH || process.env.DESTINATION_PATH;
    }

    // If no printer URL from request or env, try to get from database
    if (!printerUrl) {
      try {
        const printerResult = await pgConnectionConfig.query(
          'SELECT printer_ip FROM TB_PRINTERS WHERE is_active = true ORDER BY printer_id DESC LIMIT 1'
        );
        if (printerResult.rows.length > 0) {
          printerUrl = printerResult.rows[0].printer_ip;
          console.log(`[MT Print] Got printer URL from DB: ${printerUrl}`);
        }
      } catch (dbError) {
        console.warn('Could not fetch printer URL from database:', dbError.message);
      }
    }

    if (!destinationPath) {
      return res.status(400).json({
        success: false,
        errorMessage: 'Destination path not configured in database, .env or request body',
      });
    }

    if (!printerUrl) {
      return res.status(400).json({
        success: false,
        errorMessage: 'Printer URL not configured in database, .env or request body',
      });
    }

    console.log(`[MT Print] Starting print from destination: ${destinationPath}`);
    console.log(`[MT Print] Printer URL: ${printerUrl}`);

    // Read files from destination folder
    let files;
    try {
      await fs.access(destinationPath);
      files = await fs.readdir(destinationPath);
    } catch (err) {
      return res.status(400).json({
        success: false,
        errorMessage: `Cannot access destination folder: ${err.message}`,
      });
    }

    // Filter for MT files (.txt, .mt extensions)
    const mtFiles = files.filter(f => {
      const ext = path.extname(f).toLowerCase();
      return ['.txt', '.mt'].includes(ext);
    });

    console.log(`[MT Print] Found ${mtFiles.length} MT files in destination`);

    if (mtFiles.length === 0) {
      return res.json({
        success: true,
        message: 'No MT files to print',
        filesPrinted: 0,
        timestamp: new Date().toISOString(),
      });
    }

    // Print each file
    const results = [];
    let printedCount = 0;
    const outputDir = path.join(process.cwd(), 'tmp_printouts');

    for (const fileName of mtFiles) {
      try {
        const filePath = path.join(destinationPath, fileName);

        console.log(`[MT Print] Processing: ${fileName}`);

        // Read MT file content
        const mtContent = await fs.readFile(filePath, 'utf8');

        // Generate printable template
        let printFilePath = filePath;
        try {
          const printResult = await generateMtPrintFile(mtContent, { outputDir });
          printFilePath = printResult.filePath;
          console.log(`[MT Print] Generated printable for ${fileName}: ${printFilePath}`);
        } catch (genError) {
          console.warn(`[MT Print] Could not generate printable for ${fileName}:`, genError.message);
          // Continue with original file if template generation fails
        }

        // Initiate print job with generated template (or original file)
        const printResult = await initiatePrintJob({
          printerUrl,
          filePath: printFilePath,
          jobName: `MT Print - ${fileName}`,
          copies: 1,
          waitForCompletion: false,
        });

        console.log(`[MT Print] Job initiated for ${fileName}. Job ID: ${printResult.jobId}`);

        // Try to update database if file exists in TB_MT_DETAILS
        try {
          const updateResult = await pgConnectionConfig.query(
            `UPDATE TB_MT_DETAILS 
             SET is_printed = 'F',
                 printed_at = CURRENT_TIMESTAMP,
                 print_job_id = $1,
                 print_attempt_count = print_attempt_count + 1
             WHERE file_name = $2 AND is_printed = 'T'
             RETURNING mt_id, file_name`,
            [printResult.jobId, fileName]
          );

          if (updateResult.rows.length > 0) {
            console.log(`[MT Print] Database updated for ${fileName}`);
          }
        } catch (dbErr) {
          console.warn(`[MT Print] Could not update database for ${fileName}:`, dbErr.message);
        }

        printedCount++;
        results.push({
          fileName,
          filePath,
          success: true,
          jobId: printResult.jobId,
          status: 'sent_to_printer',
        });
      } catch (printError) {
        console.error(`[MT Print] Error printing ${fileName}:`, printError.message);
        results.push({
          fileName,
          success: false,
          error: printError.message,
          status: 'failed',
        });
      }
    }

    const duration = ((Date.now() - startTime) / 1000).toFixed(1);

    res.json({
      success: true,
      message: `Printed ${printedCount} out of ${mtFiles.length} MT files`,
      filesPrinted: printedCount,
      totalFiles: mtFiles.length,
      results,
      duration: `${duration}s`,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[MT Print] Fatal error:', error);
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
    const targetDate = date || new Date().toISOString().split('T')[0];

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
        mt_id as id,
        file_name as name,
        CASE 
          WHEN is_printed = 'F' THEN 'success'
          WHEN is_printed = 'T' THEN 'pending'
          ELSE 'failed'
        END as status,
        'MT System' as system,
        CONCAT(CAST(ROUND((RANDOM() * 9 + 0.5)::numeric, 1) AS VARCHAR), ' MB') as size,
        'system@mt.local' as user,
        created_at as timestamp,
        file_path as path,
        file_name,
        created_at
      FROM TB_MT_DETAILS
      WHERE (created_at >= $1::date AND created_at < $1::date + INTERVAL '1 day')
    `;

    const params = [targetDate];
    let paramIdx = 2;

    // Filter by status - removed to spool ALL records (both printed and pending)
    // All files are included regardless of print status
    // The CASE statement still categorizes them as: success (printed), pending (not printed), or failed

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
    console.error('Error fetching MT files by status:', error);
    res.status(500).json({ 
      success: false, 
      errorMessage: error.message 
    });
  }
};
