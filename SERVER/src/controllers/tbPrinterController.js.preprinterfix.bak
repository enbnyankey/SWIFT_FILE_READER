import { pgConnectionConfig } from "../utilities/pgConnectionConfig.js";
import { encrypt, decrypt } from "../utilities/encryptionService.js";
import fs from "fs/promises";
import dotenv from "dotenv";
import path from "path";

export const getLatestPrinterId = async (req, res, pgConnection) => {
  try {
    const result = await pgConnection.query(`
      SELECT printer_id, printer_name, printer_ip, printer_model, is_default, created_at
      FROM tb_printers
      ORDER BY printer_id DESC
      LIMIT 1
    `);

    if (!result.rows.length) {
      return res
        .status(404)
        .json({ errorMessage: "No printers found in tb_printers." });
    }

    return res.status(200).json({
      printer: result.rows[0],
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ errorMessage: error.message });
  }
};

export const getAllPrinters = async (req, res, pgConnection) => {
  try {
    const result = await pgConnection.query(`   
            SELECT
                printer_id,
                printer_name, printer_ip,
                is_default, created_at  
            FROM tb_printers
            ORDER BY printer_id DESC
        `);
    return res.status(200).json({ printers: result.rows });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ errorMessage: error.message });
  }
};

export const getPrinterById = async (req, res, pgConnection) => {
  const { printerId } = req.params;
  try {
    const result = await pgConnection.query(
      `
            SELECT
                printer_id,
                printer_name, printer_ip,                              
                is_default, created_at  
            FROM tb_printers
            WHERE printer_id = $1
        `,
      [printerId],
    );
    if (!result.rows.length) {
      return res.status(404).json({ errorMessage: "Printer not found." });
    }
    return res.status(200).json({ printer: result.rows[0] });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ errorMessage: error.message });
  }
};

export const addNewPrinter = async (req, res, pgConnection) => {
  try {
    const { printerName, printerUrl, printer_model, isDefault } = req.body;
    if (!printerName) {
      return res.status(400).json({ errorMessage: "printerName is required." });
    }
    const query = ` 
            INSERT INTO tb_printers (
                printer_name, printer_ip, printer_model, is_default, created_at
            )
            VALUES ($1, $2, $3, $4, NOW())
            RETURNING printer_id, printer_name, printer_ip, printer_model, is_default, created_at
        `;
    const values = [
      printerName,
      printerUrl || "",
      printer_model || "",
      isDefault || false,
    ];
    const result = await pgConnection.query(query, values);
    return res.status(201).json({
      message: "Printer added successfully",
      printer: result.rows[0],
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ errorMessage: error.message });
  }
};

export const deletePrinterById = async (req, res, pgConnection) => {
  const { printerId } = req.params;
  try {
    const deleteQuery = `
          DELETE FROM tb_printers
          WHERE printer_id = $1
          RETURNING *;
        `;
    const result = await pgConnection.query(deleteQuery, [printerId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Printer not found" });
    }
    return res.status(200).json({ message: "Printer deleted successfully" });
  } catch (error) {
    console.error("Error deleting printer:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

export const getLastTwoPrinters = async (req, res, pgConnection) => {
  try {
    const result = await pgConnection.query(`
      SELECT printer_id, printer_name, printer_ip, printer_model, is_default, created_at, status
      FROM tb_printers
      ORDER BY printer_id DESC
      LIMIT 2
    `);

    if (!result.rows.length) {
      return res
        .status(404)
        .json({ errorMessage: "No printers found in tb_printers." });
    }

    return res.status(200).json({
      printers: result.rows,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ errorMessage: error.message });
  }
};

export const getPrintersForInternalUse = async (pgConnection) => {
  try {
    const result = await pgConnection.query(`
            SELECT
                printer_id,
                printer_name,
                printer_ip,
                printer_model,
                is_default,
                created_at
            FROM tb_printers
            ORDER BY printer_id DESC
        `);
    return result.rows;
  } catch (error) {
    console.error("Error fetching printers for internal use:", error);
    throw error;
  }
};