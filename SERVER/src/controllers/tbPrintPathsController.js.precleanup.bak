// import RemotePathValidator from "../utilities/remotePathValidator.js";
// import fs from "fs/promises";
// import { encrypt, decrypt } from "../utilities/encryptionService.js";

// export const addNewPrintPath = async (req, res, pgConnection) => {
//   const {
//     sourcePath,
//     sourcePathType,
//     sourcePathCredentials,

//     destinationPath,
//     destinationPathType,
//     destinationPathCredentials,

//     backupPath,
//     backupPathType,
//     backupPathCredentials,

//     configurationName,
//     allowedExtensions && allowedExtensions.length > 0 ? JSON.stringify(allowedExtensions) : null, // fixed,
//   } = req.body;

//   try {
//     const validTypes = ["LOCAL", "NETWORK", "SSH"];

//     if (!sourcePath || !destinationPath) {
//       return res.status(400).json({ errorMessage: "Source and destination paths are required." });
//     }

//     if (!validTypes.includes(sourcePathType)) {
//       return res.status(400).json({ errorMessage: "Invalid sourcePathType." });
//     }

//     if (!validTypes.includes(destinationPathType)) {
//       return res.status(400).json({ errorMessage: "Invalid destinationPathType." });
//     }

//     if (backupPath && !validTypes.includes(backupPathType)) {
//       return res.status(400).json({ errorMessage: "Invalid backupPathType." });
//     }

//     // Encrypt credentials
//     const enc = (type, creds) =>
//       type !== "LOCAL" && creds?.password
//         ? { ...creds, password: encrypt(creds.password) }
//         : null;

//     const finalSourceCreds = enc(sourcePathType, sourcePathCredentials);
//     const finalDestCreds = enc(destinationPathType, destinationPathCredentials);
//     const finalBackupCreds = backupPath ? enc(backupPathType, backupPathCredentials) : null;

//     // Validate access
//     const validate = async (path, type, creds) => {
//       if (type === "LOCAL") {
//         await fs.access(path);
//         return true;
//       }
//       return RemotePathValidator.validatePath(path, creds || {});
//     };

//     await validate(sourcePath, sourcePathType, sourcePathCredentials);
//     await validate(destinationPath, destinationPathType, destinationPathCredentials);

//     if (backupPath) {
//       await validate(backupPath, backupPathType, backupPathCredentials);
//     }

//     const query = `
//       INSERT INTO tb_printPaths (
//         source_path, source_path_type, source_path_credentials,
//         destination_path, destination_path_type, destination_path_credentials,
//         backup_path, backup_path_type, backup_path_credentials,
//         configuration_name, allowed_extensions,
//         created_at
//       )
//       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())
//       RETURNING print_path_id
//     `;

//     const values = [
//       sourcePath,
//       sourcePathType,
//       finalSourceCreds ? JSON.stringify(finalSourceCreds) : null,

//       destinationPath,
//       destinationPathType,
//       finalDestCreds ? JSON.stringify(finalDestCreds) : null,

//       backupPath || null,
//       backupPath ? backupPathType : null,
//       finalBackupCreds ? JSON.stringify(finalBackupCreds) : null,

//       configurationName || null,
//       allowedExtensions ? JSON.stringify(allowedExtensions) : null,
//     ];

//     const result = await pgConnection.query(query, values);

//     return res.status(201).json({
//       message: "Print path created successfully",
//       printPathId: result.rows[0].print_path_id,
//     });
//   } catch (error) {
//     console.error(error);
//     return res.status(500).json({ errorMessage: error.message });
//   }
// };




// export const getAllPrintPaths = async (req, res, pgConnection) => {
//   try {
//     const result = await pgConnection.query(`
//       SELECT
//         print_path_id,
//         source_path, source_path_type,
//         destination_path, destination_path_type,
//         backup_path, backup_path_type,
//         configuration_name, allowed_extensions,
//         created_at
//       FROM tb_printPaths
//       ORDER BY print_path_id DESC
//     `);

//     return res.status(200).json({ printPaths: result.rows });
//   } catch (error) {
//     return res.status(500).json({ errorMessage: error.message });
//   }
// };



// export const getLatestPrintPath = async (req, res, pgConnection) => {
//   try {
//     const result = await pgConnection.query(`
//       SELECT
//         print_path_id,
//         source_path, source_path_type,
//         destination_path, destination_path_type,
//         backup_path, backup_path_type,
//         configuration_name, allowed_extensions,
//         created_at
//       FROM tb_printPaths
//       ORDER BY print_path_id DESC
//       LIMIT 1
//     `);

//     if (!result.rows.length) {
//       return res.status(404).json({ errorMessage: "No print paths found." });
//     }

//     return res.status(200).json({ printPath: result.rows[0] });
//   } catch (error) {
//     return res.status(500).json({ errorMessage: error.message });
//   }
// };

// export const getPrintPathForInternalUse = async (pgConnection) => {
//   const result = await pgConnection.query(`
//     SELECT
//         p.source_path,
//         p.source_path_type,
//         p.source_path_credentials,
//         p.destination_path,
//         p.destination_path_type,
//         p.destination_path_credentials,
//         p.backup_path,
//         p.backup_path_type,
//         p.backup_path_credentials,
//         p.configuration_name,
//         p.allowed_extensions,
//         pr.printer_ip AS printer_url
//     FROM tb_printPaths p
//     CROSS JOIN LATERAL (
//         SELECT printer_ip
//         FROM tb_printers
//         ORDER BY PRINTER_ID DESC
//         LIMIT 1
//     ) pr
//     ORDER BY p.print_path_id DESC
//     LIMIT 1;
//   `);

//   if (!result.rows.length) {
//     throw new Error("No print paths configured.");
//   }

//   const row = result.rows[0];

//   const dec = (creds) =>
//     creds?.password ? { ...creds, password: decrypt(creds.password) } : creds;

//   return {
//     sourcePath: row.source_path,
//     sourcePathType: row.source_path_type,
//     sourcePathCredentials: dec(row.source_path_credentials),

//     destinationPath: row.destination_path,
//     destinationPathType: row.destination_path_type,
//     destinationPathCredentials: dec(row.destination_path_credentials),

//     backupPath: row.backup_path,
//     backupPathType: row.backup_path_type,
//     backupPathCredentials: dec(row.backup_path_credentials),

//     configurationName: row.configuration_name,
//     allowedExtensions: (() => {
//       try {
//         if (!row.allowed_extensions) return [];
//         if (typeof row.allowed_extensions === 'string') {
//           return JSON.parse(row.allowed_extensions);
//         }
//         return Array.isArray(row.allowed_extensions) ? row.allowed_extensions : [];
//       } catch (e) {
//         console.warn("Failed to parse allowed_extensions:", row.allowed_extensions, e.message);
//         return [];
//       }
//     })(),

//     printerUrl: row.printer_url,
//   };
// };



import RemotePathValidator from "../utilities/remotePathValidator.js";
import fs from "fs/promises";
import { encrypt, decrypt } from "../utilities/encryptionService.js";

export const addNewPrintPath = async (req, res, pgConnection) => {
  const {
    sourcePath,
    sourcePathType,
    sourcePathCredentials,

    destinationPath,
    destinationPathType,
    destinationPathCredentials,

    backupPath,
    backupPathType,
    backupPathCredentials,

    configurationName,
    allowedExtensions,
  } = req.body;

  try {
    const validTypes = ["LOCAL", "NETWORK", "SSH"];

    if (!sourcePath || !destinationPath) {
      return res.status(400).json({ errorMessage: "Source and destination paths are required." });
    }

    if (!validTypes.includes(sourcePathType)) {
      return res.status(400).json({ errorMessage: "Invalid sourcePathType." });
    }

    if (!validTypes.includes(destinationPathType)) {
      return res.status(400).json({ errorMessage: "Invalid destinationPathType." });
    }

    if (backupPath && !validTypes.includes(backupPathType)) {
      return res.status(400).json({ errorMessage: "Invalid backupPathType." });
    }

    const enc = (type, creds) =>
      type !== "LOCAL" && creds?.password
        ? { ...creds, password: encrypt(creds.password) }
        : null;

    const finalSourceCreds = enc(sourcePathType, sourcePathCredentials);
    const finalDestCreds = enc(destinationPathType, destinationPathCredentials);
    const finalBackupCreds = backupPath ? enc(backupPathType, backupPathCredentials) : null;

    const validate = async (path, type, creds) => {
      if (type === "LOCAL") {
        await fs.access(path);
        return true;
      }
      return RemotePathValidator.validatePath(path, creds || {});
    };

    await validate(sourcePath, sourcePathType, sourcePathCredentials);
    await validate(destinationPath, destinationPathType, destinationPathCredentials);

    if (backupPath) {
      await validate(backupPath, backupPathType, backupPathCredentials);
    }

    const query = `
      INSERT INTO tb_printPaths (
        source_path, source_path_type, source_path_credentials,
        destination_path, destination_path_type, destination_path_credentials,
        backup_path, backup_path_type, backup_path_credentials,
        configuration_name, allowed_extensions,
        created_at
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())
      RETURNING print_path_id
    `;

    const values = [
      sourcePath,
      sourcePathType,
      finalSourceCreds ? JSON.stringify(finalSourceCreds) : null,

      destinationPath,
      destinationPathType,
      finalDestCreds ? JSON.stringify(finalDestCreds) : null,

      backupPath || null,
      backupPath ? backupPathType : null,
      finalBackupCreds ? JSON.stringify(finalBackupCreds) : null,

      configurationName || null,
      allowedExtensions && allowedExtensions.length > 0 ? JSON.stringify(allowedExtensions) : null, // fixed: prevents [] from being stored
    ];

    const result = await pgConnection.query(query, values);

    return res.status(201).json({
      message: "Print path created successfully",
      printPathId: result.rows[0].print_path_id,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ errorMessage: error.message });
  }
};

export const getAllPrintPaths = async (req, res, pgConnection) => {
  try {
    const result = await pgConnection.query(`
      SELECT
        print_path_id,
        source_path, source_path_type,
        destination_path, destination_path_type,
        backup_path, backup_path_type,
        configuration_name, allowed_extensions,
        created_at
      FROM tb_printPaths
      ORDER BY print_path_id DESC
    `);

    return res.status(200).json({ printPaths: result.rows });
  } catch (error) {
    return res.status(500).json({ errorMessage: error.message });
  }
};

export const getLatestPrintPath = async (req, res, pgConnection) => {
  try {
    const result = await pgConnection.query(`
      SELECT
        print_path_id,
        source_path, source_path_type,
        destination_path, destination_path_type,
        backup_path, backup_path_type,
        configuration_name, allowed_extensions,
        created_at
      FROM tb_printPaths
      ORDER BY print_path_id DESC
      LIMIT 1
    `);

    if (!result.rows.length) {
      return res.status(404).json({ errorMessage: "No print paths found." });
    }

    return res.status(200).json({ printPath: result.rows[0] });
  } catch (error) {
    return res.status(500).json({ errorMessage: error.message });
  }
};

export const getPrintPathForInternalUse = async (pgConnection) => {
  const result = await pgConnection.query(`
    SELECT
        p.source_path,
        p.source_path_type,
        p.source_path_credentials,
        p.destination_path,
        p.destination_path_type,
        p.destination_path_credentials,
        p.backup_path,
        p.backup_path_type,
        p.backup_path_credentials,
        p.configuration_name,
        p.allowed_extensions,
        pr.printer_ip AS printer_url
    FROM tb_printPaths p
    CROSS JOIN LATERAL (
        SELECT printer_ip
        FROM tb_printers
        ORDER BY PRINTER_ID DESC
        LIMIT 1
    ) pr
    ORDER BY p.print_path_id DESC
    LIMIT 1;
  `);

  if (!result.rows.length) {
    throw new Error("No print paths configured.");
  }

  const row = result.rows[0];

  const dec = (creds) =>
    creds?.password ? { ...creds, password: decrypt(creds.password) } : creds;

  return {
    sourcePath: row.source_path,
    sourcePathType: row.source_path_type,
    sourcePathCredentials: dec(row.source_path_credentials),

    destinationPath: row.destination_path,
    destinationPathType: row.destination_path_type,
    destinationPathCredentials: dec(row.destination_path_credentials),

    backupPath: row.backup_path,
    backupPathType: row.backup_path_type,
    backupPathCredentials: dec(row.backup_path_credentials),

    configurationName: row.configuration_name,
    allowedExtensions: (() => {
      try {
        if (!row.allowed_extensions) return [];
        if (typeof row.allowed_extensions === 'string') {
          return JSON.parse(row.allowed_extensions);
        }
        return Array.isArray(row.allowed_extensions) ? row.allowed_extensions : [];
      } catch (e) {
        console.warn("Failed to parse allowed_extensions:", row.allowed_extensions, e.message);
        return [];
      }
    })(),

    printerUrl: row.printer_url,
  };
};