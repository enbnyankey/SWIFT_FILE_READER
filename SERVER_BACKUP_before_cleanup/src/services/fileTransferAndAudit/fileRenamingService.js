import fs from "fs/promises";
import path from "path";
import { pgConnectionConfig } from "../../utilities/pgConnectionConfig.js";

/**
 * Renames a file based on its transfer reference and updates related DB records.
 * Can be used within an existing transaction by passing the dbClient.
 * 
 * @param {string} transferReference - The unique transfer reference
 * @param {object} [existingClient] - Optional existing PG client for transaction
 */
export const renameFileByTransferReference = async (transferReference, existingClient = null) => {
  const client = existingClient || await pgConnectionConfig.connect();
  const shouldRelease = !existingClient;

  try {
    if (shouldRelease) {
      await client.query("BEGIN");
    }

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
      throw new Error(`No file found for transferReference: ${transferReference}`);
    }

    const { file_name: oldFileName, destination_path: oldFilePath } = result.rows[0];

    const directory = path.dirname(oldFilePath);
    const extension = path.extname(oldFileName);

    const newFileName = `${transferReference}${extension}`;
    const newFilePath = path.join(directory, newFileName);

    // Only rename if the name is actually different
    if (oldFileName !== newFileName) {
      // Ensure old file exists
      await fs.access(oldFilePath);

      // Prevent overwrite
      try {
        await fs.access(newFilePath);
        throw new Error("A file already exists with this transfer reference");
      } catch (err) {
        if (err.message === "A file already exists with this transfer reference") throw err;
        // OK – file does not exist
      }

      // Rename file on disk
      await fs.rename(oldFilePath, newFilePath);

      // Update DB references
      await client.query('UPDATE TB_FILE_TRANSFER_AND_AUDIT_LOGS SET file_name = $1, destination_path = $2 WHERE transfer_reference = $3', [newFileName, newFilePath, transferReference]);
      await client.query('UPDATE TB_MX_DETAILS SET file_name = $1, file_path = $2 WHERE file_name = $3', [newFileName, newFilePath, oldFileName]);
      await client.query('UPDATE TB_FILE_REFERENCES SET file_name = $1 WHERE file_name = $2 AND transfer_reference = $3', [newFileName, oldFileName, transferReference]);
    }

    if (shouldRelease) await client.query("COMMIT");

    return { success: true, message: "File renamed successfully", oldFileName, newFileName, newFilePath };
  } catch (error) {
    if (shouldRelease) await client.query("ROLLBACK");
    throw error;
  } finally {
    if (shouldRelease) client.release();
  }
};