import fs from 'fs/promises';
import path from 'path';
import dotenv from 'dotenv';
import { initiatePrintJob } from '../utilities/printJobInitiator.js';

dotenv.config();

/**
 * List all files in the destination directory
 */
export const listDestinationFiles = async (req, res) => {
    try {
        const destinationPath = process.env.AUTO_START_DESTINATION_PATH || process.env.DESTINATION_PATH;

        if (!destinationPath) {
            return res.status(400).json({
                success: false,
                errorMessage: 'Destination path not configured in .env'
            });
        }

        // Check if directory exists
        try {
            await fs.access(destinationPath);
        } catch (error) {
            return res.status(404).json({
                success: false,
                errorMessage: `Destination directory not found: ${destinationPath}`
            });
        }

        // Read directory
        const files = await fs.readdir(destinationPath);

        // Get file details
        const fileDetails = await Promise.all(
            files.map(async (fileName) => {
                const filePath = path.join(destinationPath, fileName);
                try {
                    const stats = await fs.stat(filePath);

                    // Skip directories
                    if (!stats.isFile()) {
                        return null;
                    }

                    // Determine file type
                    const ext = path.extname(fileName).toLowerCase();
                    let fileType = 'UNKNOWN';

                    if (ext === '.xml') {
                        // Try to detect MX type from filename or content
                        if (fileName.includes('pacs.008') || fileName.includes('103')) {
                            fileType = 'pacs.008 (MX103)';
                        } else if (fileName.includes('pacs.009')) {
                            fileType = 'pacs.009';
                        } else if (fileName.includes('camt.053')) {
                            fileType = 'camt.053 (MX940)';
                        } else {
                            fileType = 'MX';
                        }
                    } else if (ext === '.txt' || ext === '.mt' || ext === '.swift') {
                        fileType = 'MT';
                    }

                    return {
                        fileName,
                        filePath,
                        fileSize: stats.size,
                        fileType,
                        extension: ext,
                        createdAt: stats.birthtime,
                        modifiedAt: stats.mtime,
                        sizeFormatted: formatFileSize(stats.size)
                    };
                } catch (error) {
                    console.error(`Error reading file ${fileName}:`, error);
                    return null;
                }
            })
        );

        // Filter out nulls and sort by date (newest first)
        const validFiles = fileDetails
            .filter(file => file !== null)
            .sort((a, b) => b.modifiedAt - a.modifiedAt);

        res.json({
            success: true,
            files: validFiles,
            totalFiles: validFiles.length,
            destinationPath
        });

    } catch (error) {
        console.error('Error listing destination files:', error);
        res.status(500).json({
            success: false,
            errorMessage: error.message
        });
    }
};

/**
 * Get file content for preview
 */
export const getFileContent = async (req, res) => {
    try {
        const { fileName } = req.params;
        const destinationPath = process.env.AUTO_START_DESTINATION_PATH || process.env.DESTINATION_PATH;

        if (!destinationPath) {
            return res.status(400).json({
                success: false,
                errorMessage: 'Destination path not configured'
            });
        }

        const filePath = path.join(destinationPath, fileName);

        // Security check: ensure file is within destination directory
        const normalizedPath = path.normalize(filePath);
        const normalizedDestination = path.normalize(destinationPath);

        if (!normalizedPath.startsWith(normalizedDestination)) {
            return res.status(403).json({
                success: false,
                errorMessage: 'Access denied'
            });
        }

        // Read file content
        const content = await fs.readFile(filePath, 'utf-8');
        const stats = await fs.stat(filePath);

        res.json({
            success: true,
            fileName,
            content,
            fileSize: stats.size,
            modifiedAt: stats.mtime
        });

    } catch (error) {
        console.error('Error reading file:', error);
        res.status(500).json({
            success: false,
            errorMessage: error.message
        });
    }
};

/**
 * Print a file from the destination folder
 */
export const printDestinationFile = async (req, res) => {
    try {
        const { fileName } = req.body;
        const destinationPath = process.env.AUTO_START_DESTINATION_PATH || process.env.DESTINATION_PATH;
        const printerUrl = `select printer url from tb_printers where is_default = true`; //process.env.PRINTER_URL;

        if (!printerUrl) {
            return res.status(400).json({
                success: false,
                errorMessage: 'Printer URL not configured in .env'
            });
        }

        if (!destinationPath) {
            return res.status(400).json({
                success: false,
                errorMessage: 'Destination path not configured'
            });
        }

        const filePath = path.join(destinationPath, fileName);

        // Security check
        const normalizedPath = path.normalize(filePath);
        const normalizedDestination = path.normalize(destinationPath);

        if (!normalizedPath.startsWith(normalizedDestination)) {
            return res.status(403).json({
                success: false,
                errorMessage: 'Access denied'
            });
        }

        // Check if file exists
        await fs.access(filePath);

        // Initiate print job
        const printResult = await initiatePrintJob({
            printerUrl,
            filePath,
            jobName: `Print ${fileName}`,
            copies: 1,
            waitForCompletion: true
        });

        res.json({
            success: true,
            message: 'File sent to printer successfully',
            printJobId: printResult.jobId,
            jobStatus: printResult.status,
            fileName
        });

    } catch (error) {
        console.error('Error printing file:', error);
        res.status(500).json({
            success: false,
            errorMessage: error.message
        });
    }
};

/**
 * Download a file from the destination folder
 */
export const downloadDestinationFile = async (req, res) => {
    try {
        const { fileName } = req.params;
        const destinationPath = process.env.AUTO_START_DESTINATION_PATH || process.env.DESTINATION_PATH;

        if (!destinationPath) {
            return res.status(400).json({
                success: false,
                errorMessage: 'Destination path not configured'
            });
        }

        const filePath = path.join(destinationPath, fileName);

        // Security check
        const normalizedPath = path.normalize(filePath);
        const normalizedDestination = path.normalize(destinationPath);

        if (!normalizedPath.startsWith(normalizedDestination)) {
            return res.status(403).json({
                success: false,
                errorMessage: 'Access denied'
            });
        }

        // Check if file exists
        await fs.access(filePath);

        // Send file
        res.download(filePath, fileName, (err) => {
            if (err) {
                console.error('Error downloading file:', err);
                if (!res.headersSent) {
                    res.status(500).json({
                        success: false,
                        errorMessage: 'Error downloading file'
                    });
                }
            }
        });

    } catch (error) {
        console.error('Error downloading file:', error);
        res.status(500).json({
            success: false,
            errorMessage: error.message
        });
    }
};

/**
 * Delete a file from the destination folder
 */
export const deleteDestinationFile = async (req, res) => {
    try {
        const { fileName } = req.params;
        const destinationPath = process.env.AUTO_START_DESTINATION_PATH || process.env.DESTINATION_PATH;

        if (!destinationPath) {
            return res.status(400).json({
                success: false,
                errorMessage: 'Destination path not configured'
            });
        }

        const filePath = path.join(destinationPath, fileName);

        // Security check
        const normalizedPath = path.normalize(filePath);
        const normalizedDestination = path.normalize(destinationPath);

        if (!normalizedPath.startsWith(normalizedDestination)) {
            return res.status(403).json({
                success: false,
                errorMessage: 'Access denied'
            });
        }

        // Delete file
        await fs.unlink(filePath);

        res.json({
            success: true,
            message: `File ${fileName} deleted successfully`
        });

    } catch (error) {
        console.error('Error deleting file:', error);
        res.status(500).json({
            success: false,
            errorMessage: error.message
        });
    }
};

// Helper function to format file size
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}
