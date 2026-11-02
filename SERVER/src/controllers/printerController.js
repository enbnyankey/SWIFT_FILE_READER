import { sendFileToPrinter, waitForJobCompletion } from '../services/printer/printerService.js';

export const sendSwiftFileToPrinter = async (req, res) => {
    const {
        printerUrl,
        filePath,
        jobName,
        copies,
        // printerCredentials = {},
    } = req.body || {};

    if (!printerUrl || !filePath) {
        return res.status(400).json({
            errorMessage: 'Missing required fields: "printerUrl" and "filePath" are mandatory.',
        });
    }

    try {
        const result = await sendFileToPrinter({ printerUrl, filePath, jobName, copies });
        const jobId = result?.['job-attributes-tag']?.['job-id'] || 
                      result?.createJob?.['job-attributes-tag']?.['job-id'];

        // Optionally wait for physical completion
        if (jobId) {
            try {
                await waitForJobCompletion(printerUrl, jobId, { intervalMs: 2000, maxAttempts: 30 });
                console.info(`Print job ${jobId} completed successfully`);
            } catch (waitErr) {
                console.warn('Job did not complete successfully:', waitErr.message);
            }
        }

        return res.status(200).json({ 
            message: 'Print job submitted', 
            jobId, 
            raw: result 
        });
    } catch (error) {
        console.error('Error sending file to printer:', error);
        
        if (error.code === 'ENOENT') {
            return res.status(400).json({
                errorMessage: 'The provided "filePath" does not exist or is inaccessible.',
            });
        }
        
        return res.status(502).json({
            errorMessage: 'Failed to submit print job to the target printer.',
            details: error?.message,
        });
    }
};

/**
 * Get printer status and health information
 * Returns: connectivity, paper level, toner, errors, etc.
 */
export const getPrinterStatus = async (req, res) => {
    const { printerUrl } = req.query;

    if (!printerUrl) {
        return res.status(400).json({
            errorMessage: 'Missing required query parameter: "printerUrl"',
        });
    }

    try {
        const ipp = await import('ipp');
        const { Printer } = ipp.default;

        const printer = new Printer(printerUrl);
        
        // Get printer status
        const status = await new Promise((resolve, reject) => {
            printer.getStatus((err, res) => {
                if (err) reject(err);
                else resolve(res);
            });
        });

        const statusData = status?.['printer-attributes-tag'] || {};
        
        // Parse printer state and reasons
        const printerState = statusData['printer-state']?.[0] || 'unknown';
        const printerStateReasons = statusData['printer-state-reasons'] || [];
        const printerUptime = statusData['printer-uptime']?.[0];
        const markerLevels = statusData['marker-levels'] || [];
        const markerNames = statusData['marker-names'] || [];
        const markerTypes = statusData['marker-types'] || [];

        // Map state number to human-readable format
        const stateMap = {
            3: 'idle',
            4: 'processing',
            5: 'stopped',
        };

        const printerStateHuman = stateMap[printerState] || `unknown (${printerState})`;

        // Check for critical issues
        const issues = [];
        const warnings = [];
        
        printerStateReasons.forEach(reason => {
            const reasonLower = reason.toLowerCase();
            
            // Critical issues
            if (reasonLower.includes('media-low')) {
                warnings.push('⚠️ Paper level is low');
            }
            if (reasonLower.includes('media-empty') || reasonLower.includes('no-media')) {
                issues.push('❌ No paper in printer');
            }
            if (reasonLower.includes('toner-low')) {
                warnings.push('⚠️ Toner/Ink level is low');
            }
            if (reasonLower.includes('toner-empty')) {
                issues.push('❌ Toner/Ink is empty');
            }
            if (reasonLower.includes('cover-open')) {
                issues.push('❌ Printer cover is open');
            }
            if (reasonLower.includes('interlock-open')) {
                issues.push('❌ Printer interlock is open');
            }
            if (reasonLower.includes('offline')) {
                issues.push('❌ Printer is offline');
            }
            if (reasonLower.includes('door-open')) {
                issues.push('❌ Printer door is open');
            }
            if (reasonLower.includes('jam')) {
                issues.push('❌ Paper jam detected');
            }
            if (reasonLower.includes('service')) {
                issues.push('❌ Service required');
            }
        });

        // Build marker information
        const markers = [];
        markerNames.forEach((name, idx) => {
            const level = markerLevels[idx] || 0;
            const type = markerTypes[idx] || 'unknown';
            const percentage = Math.round((level / 100) * 100);
            
            markers.push({
                name: name,
                type: type,
                level: level,
                percentage: percentage,
                status: percentage > 20 ? 'ok' : percentage > 5 ? 'low' : 'critical',
            });

            if (percentage <= 20 && percentage > 5) {
                warnings.push(`⚠️ ${name} level is low (${percentage}%)`);
            }
            if (percentage <= 5) {
                issues.push(`❌ ${name} is critically low (${percentage}%)`);
            }
        });

        return res.status(200).json({
            success: true,
            printerUrl,
            connectivity: {
                status: 'connected',
                message: 'Printer is reachable'
            },
            printerState: {
                code: printerState,
                human: printerStateHuman,
                uptime: printerUptime ? `${Math.floor(printerUptime / 3600)} hours` : 'unknown',
            },
            markers: markers,
            issues: issues,
            warnings: warnings,
            all_reasons: printerStateReasons,
            healthStatus: issues.length === 0 ? 'healthy' : 'critical',
            overallStatus: issues.length > 0 ? 'error' : warnings.length > 0 ? 'warning' : 'ok',
        });
    } catch (error) {
        console.error('Error getting printer status:', error);

        // Determine if it's a connectivity issue
        const isConnectionError = error.code === 'ECONNREFUSED' || 
                                  error.code === 'EHOSTUNREACH' ||
                                  error.code === 'ENOTFOUND' ||
                                  error.message.includes('ECONNREFUSED');

        return res.status(isConnectionError ? 503 : 500).json({
            success: false,
            connectivity: {
                status: 'disconnected',
                message: isConnectionError ? 'Printer is unreachable or offline' : 'Failed to get printer status'
            },
            errorMessage: error.message,
            errorCode: error.code,
            overallStatus: 'error',
            issues: [
                isConnectionError 
                    ? '❌ Printer is offline or unreachable'
                    : '❌ Failed to communicate with printer'
            ],
        });
    }
};