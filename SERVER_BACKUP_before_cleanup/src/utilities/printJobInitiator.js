import { sendFileToPrinter, waitForJobCompletion } from '../services/printer/printerService.js';

/**
 * Initiates a print job by sending a file to a printer
 * @param {Object} options - Print job configuration
 * @param {string} options.printerUrl - The IPP printer endpoint URL
 * @param {string} options.filePath - Path to the file to print
 * @param {string} [options.jobName] - Optional name for the print job
 * @param {number} [options.copies=1] - Number of copies to print
 * @param {boolean} [options.waitForCompletion=true] - Whether to wait for job completion
 * @param {number} [options.pollInterval=2000] - Polling interval in milliseconds
 * @param {number} [options.maxAttempts=30] - Maximum polling attempts
 * @returns {Promise<Object>} Print job result with jobId and status
 */
export const initiatePrintJob = async (options) => {
    const {
        printerUrl,
        filePath,
        jobName = 'Print Job',
        copies = 1,
        waitForCompletion = true,
        pollInterval = 2000,
        maxAttempts = 30
    } = options;

    // Validate required parameters
    if (!printerUrl) {
        throw new Error('printerUrl is required');
    }

    if (!filePath) {
        throw new Error('filePath is required');
    }

    try {
        console.info(`Initiating print job: ${jobName}`);
        console.info(`Printer: ${printerUrl}`);
        console.info(`File: ${filePath}`);
        console.info(`Copies: ${copies}`);

        // Send file to printer
        const result = await sendFileToPrinter({
            printerUrl,
            filePath,
            jobName,
            copies
        });

        // Extract job ID from result
        const jobId = result?.['job-attributes-tag']?.['job-id'] || 
                     result?.createJob?.['job-attributes-tag']?.['job-id'];

        if (!jobId) {
            throw new Error('Failed to retrieve job ID from printer response');
        }

        console.info(`Print job created successfully. Job ID: ${jobId}`);

        // Wait for job completion if requested
        let jobStatus = 'submitted';
        if (waitForCompletion && jobId) {
            try {
                console.info(`Waiting for job ${jobId} to complete...`);
                await waitForJobCompletion(printerUrl, jobId, {
                    intervalMs: pollInterval,
                    maxAttempts: maxAttempts
                });
                jobStatus = 'completed';
                console.info(`Print job ${jobId} completed successfully`);
            } catch (waitErr) {
                jobStatus = 'unknown';
                console.warn(`Job completion status unknown: ${waitErr.message}`);
            }
        }

        return {
            success: true,
            jobId,
            jobName,
            status: jobStatus,
            printerUrl,
            filePath,
            copies,
            timestamp: new Date().toISOString(),
            raw: result
        };

    } catch (error) {
        console.error('Error initiating print job:', error);

        // Handle specific error cases
        if (error.code === 'ENOENT') {
            throw new Error(`File not found: ${filePath}`);
        }

        if (error.code === 'ECONNREFUSED') {
            throw new Error(`Unable to connect to printer: ${printerUrl}`);
        }

        if (error.code === 'ETIMEDOUT') {
            throw new Error(`Connection to printer timed out: ${printerUrl}`);
        }

        throw new Error(`Failed to initiate print job: ${error.message}`);
    }
};

/**
 * Convenience function to quickly print a file without waiting for completion
 * @param {string} printerUrl - The IPP printer endpoint URL
 * @param {string} filePath - Path to the file to print
 * @param {number} [copies=1] - Number of copies to print
 * @returns {Promise<Object>} Print job result with jobId
 */
export const quickPrint = async (printerUrl, filePath, copies = 1) => {
    return initiatePrintJob({
        printerUrl,
        filePath,
        copies,
        waitForCompletion: false
    });
};

/**
 * Usage Examples:
 * 
 * // Basic usage with waiting for completion
 * const result = await initiatePrintJob({
 *     printerUrl: 'http://192.168.1.100:631/ipp/print',
 *     filePath: '/path/to/document.pdf',
 *     jobName: 'Invoice #12345',
 *     copies: 2
 * });
 * 
 * // Quick print without waiting
 * const result = await quickPrint(
 *     'http://192.168.1.100:631/ipp/print',
 *     '/path/to/document.pdf',
 *     1
 * );
 * 
 * // Custom polling configuration
 * const result = await initiatePrintJob({
 *     printerUrl: 'http://192.168.1.100:631/ipp/print',
 *     filePath: '/path/to/large-file.pdf',
 *     waitForCompletion: true,
 *     pollInterval: 5000,  // Check every 5 seconds
 *     maxAttempts: 60       // Wait up to 5 minutes
 * });
 */