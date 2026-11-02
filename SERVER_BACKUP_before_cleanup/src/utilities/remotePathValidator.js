import fs from 'fs/promises';
import path from 'path';
import { Client } from 'ssh2';
import SMB2 from '@marsaud/smb2';
import os from 'os';
import dotenv from 'dotenv';
import { promisify } from 'util';
import { exec } from 'child_process';

const execAsync = promisify(exec);
dotenv.config();

class RemotePathValidator {
    /**
     * Determine the type of path
     * @param {string} pathStr - Path to check
     * @returns {string} Path type: 'local', 'network', 'ssh'
     */
    static determinePathType(pathStr) {
        if (!pathStr) return 'invalid';
        
        // Local absolute path
        if (path.isAbsolute(pathStr) && !pathStr.startsWith('//') && !pathStr.startsWith('\\\\')) {
            return 'local';
        }
        
        // Network share path (Windows or Unix-like)
        if (pathStr.startsWith('//') || pathStr.startsWith('\\\\')) {
            return 'network';
        }
        
        // SSH path
        if (pathStr.startsWith('ssh://')) {
            return 'ssh';
        }
        
        return 'invalid';
    }

    /**
     * Validate and access a path based on its type
     * @param {string} pathStr - Path to validate
     * @param {Object} [credentials] - Credentials for network or SSH access
     * @param {string} [pathType] - Optional: pre-determined path type ('local', 'network', 'ssh')
     * @returns {Promise<boolean>} Whether path is accessible
     */
   static async validatePath(pathStr, credentials = {}, pathType = this.determinePathType(pathStr)) {
        // Ensure pathType is uppercase for consistent matching in the switch statement
        const upperCasePathType = pathType ? pathType.toUpperCase() : 'INVALID';
        console.log(`[RemotePathValidator.validatePath] Validating path: "${pathStr}", Received pathType: "${pathType}", Processed pathType: "${upperCasePathType}"`); // Enhanced Debug log
        switch (upperCasePathType) {
            case 'LOCAL':
                return this.validateLocalPath(pathStr);
            case 'NETWORK':
                return this.validateNetworkPath(pathStr, credentials);
            case 'SSH':
                return this.validateSSHPath(pathStr, credentials);
            default:
                throw new Error(`Unsupported path type for path: ${pathStr}`);
        }
    }

    /**
     * Validate local path
     * @param {string} pathStr - Local path to validate
     * @returns {Promise<boolean>} Whether path is accessible
     */
    static async validateLocalPath(pathStr) {
        try {
            await fs.access(pathStr, fs.constants.R_OK | fs.constants.W_OK);
            return true;
        } catch (err) {
            console.error(`Local path access error: ${pathStr}`, err);
            return false;
        }
    }

    /**
     * Parse network path into components
     * @param {string} pathStr - Network path
     * @returns {Object} Path components
     */
    static parseNetworkPath(pathStr) {
        // Remove leading slashes and normalize
        const normalizedPath = pathStr.replace(/^[/\\]+/, '').replace(/\\/g, '/');
        
        // Get server and share parts
        const parts = normalizedPath.split('/');
        const server = parts[0];
        const shareName = parts[1] || '';
        const restOfPath = parts.slice(2).join('/');
        
        return {
            server,
            shareName,
            restOfPath,
            fullSharePath: `//${server}/${shareName}`
        };
    }

    /**
     * Validate network share path
     * @param {string} pathStr - Network share path
     * @param {Object} credentials - Credentials for network share
     * @returns {Promise<boolean>} Whether path is accessible
     */
    static async validateNetworkPath(pathStr, providedCredentials = {}) {
        try {
            // Normalize path for cross-platform compatibility
            const normalizedPathForLog = pathStr.replace(/\\/g, '/');
            console.log(`Validating network path: ${normalizedPathForLog}`);

            // Use provided credentials, with generic environment variables as a fallback
            const finalCredentials = {
                username: providedCredentials.username || process.env.NETWORK_USERNAME || '',
                password: providedCredentials.password || process.env.NETWORK_PASSWORD || '',
                domain: providedCredentials.domain || process.env.NETWORK_DOMAIN || ''
            };
            
            console.log(`Using credentials - Username: ${finalCredentials.username ? 'provided' : 'default/env'}, Domain: ${finalCredentials.domain || 'N/A'}`);

            // Parse the network path
            const parsedPath = this.parseNetworkPath(pathStr); // Use original pathStr for parsing
            console.log('Parsed path:', parsedPath);

            // For Windows
            if (os.platform() === 'win32') {
                try {
                    // Check if the share exists first using the potentially updated fullSharePath
                    console.log(`Checking if share exists (Windows): ${parsedPath.fullSharePath}`);
                    const shareCheckResult = await this.checkWindowsNetworkShare(parsedPath.fullSharePath, finalCredentials);
                    
                    if (!shareCheckResult) {
                        console.error(`Cannot access network share (Windows): ${parsedPath.fullSharePath}`);
                        return false;
                    }
                    
                    // If share exists, check specific directory if provided
                    if (parsedPath.restOfPath) {
                        // Construct the full UNC path for fs.access
                        const fullUncPath = `${parsedPath.fullSharePath.replace(/\//g, '\\')}\\${parsedPath.restOfPath.replace(/\//g, '\\')}`;
                        console.log(`Checking specific directory (Windows): ${fullUncPath}`);
                        
                        try {
                            await fs.access(fullUncPath, fs.constants.R_OK | fs.constants.W_OK);
                            console.log(`Directory exists and is accessible (Windows): ${fullUncPath}`);
                            return true;
                        } catch (accessErr) {
                            console.error(`Directory does not exist or permission denied (Windows): ${fullUncPath}`, accessErr.message);
                            return false;
                        }
                    }
                    // If no specific subdirectory was given, share access is enough
                    return true;
                } catch (err) {
                    console.error(`Windows network validation error:`, err);
                    return false;
                }
            }

            // For Unix-like systems (Linux/macOS) - SMB/CIFS
            try {
                console.log(`Trying SMB2 connection to: ${parsedPath.fullSharePath} for path: /${parsedPath.restOfPath || ''}`);
                
                const smbClient = new SMB2({
                    share: parsedPath.fullSharePath, // e.g., //server/share
                    domain: finalCredentials.domain,
                    username: finalCredentials.username,
                    password: finalCredentials.password,
                    autoCloseTimeout: 5000, // Optional: close connection after 5s inactivity
                    debug: process.env.NODE_ENV === 'development' // Enable debug logs in development
                });

                const pathToCheckOnShare = parsedPath.restOfPath ? `/${parsedPath.restOfPath.replace(/\\/g, '/')}` : '/';
                console.log(`Checking SMB2 path: ${pathToCheckOnShare}`);

                await new Promise((resolve, reject) => {
                    // Use stat to check for existence and basic accessibility
                    smbClient.stat(pathToCheckOnShare, (err, stats) => {
                        smbClient.close(() => { // Ensure client is closed
                            if (err) {
                                console.error(`SMB2 stat error for "${pathToCheckOnShare}" on share "${parsedPath.fullSharePath}":`, err.message);
                                reject(err);
                            } else if (stats) {
                                console.log(`SMB2 stat successful for: ${pathToCheckOnShare}`, stats.isDirectory() ? '(Directory)' : '(File)');
                                resolve(stats);
                            } else {
                                // Should not happen if err is null, but as a safeguard
                                const unknownError = new Error(`SMB2 stat for "${pathToCheckOnShare}" returned no error and no stats.`);
                                console.error(unknownError.message);
                                reject(unknownError);
                            }
                        });
                    });
                });
                
                console.log('SMB validation successful for:', pathStr);
                return true;
            } catch (smbErr) {
                // Error already logged by the promise reject or smbClient instantiation
                console.error(`SMB client operation or connection error for ${pathStr}:`, smbErr.message);
                return false;
            }
        } catch (err) {
            console.error(`Network path validation error for ${pathStr}:`, err.message);
            return false;
        }
    }

    /**
     * Establishes a temporary Windows network session to a share.
     * @param {string} sharePath - Network share path (e.g., //server/share or \\server\share)
     * @param {Object} credentials - Network credentials { username, password, domain }
     * @returns {Promise<boolean>} Whether the session was established successfully.
     */
    static async establishWinNetworkSession(sharePath, credentials) {
        // Format for net use command (ensure backslashes)
        const formattedSharePath = sharePath.replace(/\//g, '\\');
        console.log(`Checking Windows network share with net use: ${formattedSharePath}`);

        let userArg = '';
        if (credentials.username) {
            userArg = `/user:${credentials.domain ? credentials.domain + '\\' : ''}${credentials.username}`;
            if (credentials.password) { // Password should only be included if username is present
                userArg += ` "${credentials.password}"`;
            } else {
                 userArg += ` ""`; // Empty password if username provided but no password
            }
        }

        const connectCommand = `net use "${formattedSharePath}" ${userArg} /persistent:no`;
        // Log command without password for security
        const loggableCommand = `net use "${formattedSharePath}" ${credentials.username ? `/user:${credentials.domain ? credentials.domain + '\\' : ''}${credentials.username} "********"` : ''} /persistent:no`;
        console.log(`Executing command (password hidden): ${loggableCommand}`);

        try {
            await execAsync(connectCommand);
            console.log(`Successfully established session to share: ${formattedSharePath}`);
            return true;
        } catch (execErr) {
            console.error(`Command execution failed for establishing session to "${formattedSharePath}": ${execErr.message}`);
            if (execErr.stdout) console.log(`Command stdout: ${execErr.stdout}`);
            if (execErr.stderr) console.error(`Command stderr: ${execErr.stderr}`);
            return false;
        }
    }

    /**
     * Terminates a Windows network session to a share.
     * @param {string} sharePath - Network share path (e.g., //server/share or \\server\share)
     * @returns {Promise<boolean>} Whether the session was terminated successfully.
     */
    static async terminateWinNetworkSession(sharePath) {
        const formattedSharePath = sharePath.replace(/\//g, '\\');
        const disconnectCommand = `net use "${formattedSharePath}" /delete /yes`;
        console.log(`Terminating session to share: ${formattedSharePath} using command: ${disconnectCommand}`);
        try {
            await execAsync(disconnectCommand);
            console.log(`Successfully disconnected from share: ${formattedSharePath}`);
            return true;
        } catch (execErr) {
            console.warn(`Failed to disconnect from network share ${formattedSharePath}: ${execErr.message}. The connection might remain open.`);
            return false;
        }
    }

    static async checkWindowsNetworkShare(sharePath, credentials) {
        const formattedSharePath = sharePath.replace(/\//g, '\\'); // Used for logging consistency
        try {
            // Attempt to connect
            const connected = await this.establishWinNetworkSession(sharePath, credentials);
            if (!connected) return false;

            // Attempt to disconnect (cleanup)
            try {
                await this.terminateWinNetworkSession(sharePath);
            } catch (cleanupErr) {
                console.warn(`Failed to clean up (disconnect) network connection to ${formattedSharePath}: ${cleanupErr.message}. This might leave the connection open.`);
                // Continue, as the primary check (connection) was successful.
            }
            return true;
        } catch (execErr) {
            console.error(`Command execution failed for "${formattedSharePath}": ${execErr.message}`);
            // Error already logged by establishWinNetworkSession

            // Attempt to clean up even on failure, in case a partial connection was made
            // This might be redundant if establishWinNetworkSession doesn't leave partial connections,
            // but can be a safeguard.
            try {
                await this.terminateWinNetworkSession(sharePath);
            } catch (cleanupErrOnFail) {
                // Ignore error during cleanup on failure
            }
            return false;
        }
    }

    /**
     * Validate SSH path
     * @param {string} pathStr - SSH path (e.g., ssh://user@host:/path/to/dir)
     * @param {Object} providedCredentials - Credentials for SSH { username, password, privateKey, host, port }
     * @returns {Promise<boolean>} Whether path is accessible
     */
    static async validateSSHPath(pathStr, providedCredentials = {}) {
        // Remove 'ssh://' prefix
        const cleanPathInput = pathStr.replace(/^ssh:\/\//i, '');
        
        // Regex to parse user, host, port, and path. Port and path are optional.
        // Example: user@host:port/path/to/file or host/path/to/file or user@host/path/to/file
        const sshPathRegex = /^(?:([^@:]+)@)?([^:/]+)(?::(\d+))?(?:[:/](.*))?$/;
        const match = cleanPathInput.match(sshPathRegex);

        if (!match) {
            console.error(`Invalid SSH path format: ${pathStr}`);
            return false;
        }

        const parsedUser = match[1];
        const parsedHost = match[2];
        const parsedPort = match[3];
        const remotePath = match[4] ? (match[4].startsWith('/') ? match[4] : `/${match[4]}`) : '.'; // Default to current dir if no path

        // Merge provided credentials with parsed and default values
        const finalCredentials = {
            host: providedCredentials.host || parsedHost,
            port: parseInt(providedCredentials.port || parsedPort || process.env.SSH_PORT || '22', 10),
            username: providedCredentials.username || parsedUser || process.env.SSH_USERNAME || '',
            password: providedCredentials.password || process.env.SSH_PASSWORD, // Can be undefined if using private key
            privateKey: providedCredentials.privateKeyPath || process.env.SSH_PRIVATE_KEY_PATH // Path to key file
        };

        if (!finalCredentials.host || !finalCredentials.username) {
            console.error(`SSH validation error: Host and username are required. Host: ${finalCredentials.host}, User: ${finalCredentials.username}`);
            return false;
        }
        
        console.log(`Validating SSH path: ssh://${finalCredentials.username}@${finalCredentials.host}:${finalCredentials.port}${remotePath}`);
        if (finalCredentials.privateKey) console.log(`Using private key: ${finalCredentials.privateKey}`);

        return new Promise((resolve) => {
            const conn = new Client();
            const connectionConfig = {
                host: finalCredentials.host,
                port: finalCredentials.port,
                username: finalCredentials.username,
            };

            if (finalCredentials.password) {
                connectionConfig.password = finalCredentials.password;
            } else if (finalCredentials.privateKey) {
                try {
                    connectionConfig.privateKey = fs.readFileSync(finalCredentials.privateKey); // Use fs.readFileSync, not fs/promises
                } catch (keyReadError) {
                    console.error(`SSH private key error: Could not read key file ${finalCredentials.privateKey}: ${keyReadError.message}`);
                    resolve(false);
                    return;
                }
            } else {
                console.error('SSH authentication error: No password or private key provided.');
                resolve(false);
                return;
            }

            conn.on('ready', () => {
                console.log('SSH connection ready.');
                conn.sftp((err, sftp) => {
                    if (err) {
                        console.error(`SSH SFTP session error: ${err.message}`);
                        conn.end();
                        resolve(false);
                        return;
                    }
                    console.log(`SFTP session started. Checking path: ${remotePath}`);
                    // Use sftp.stat to check if the path exists and is accessible
                    sftp.stat(remotePath, (statErr, stats) => {
                        sftp.end(); // Close SFTP session
                        conn.end(); // Close SSH connection

                        if (statErr) {
                            console.error(`SSH path access error for "${remotePath}": ${statErr.message} (Code: ${statErr.code})`);
                            resolve(false);
                        } else {
                            console.log(`SSH path "${remotePath}" accessible. Type: ${stats.isDirectory() ? 'Directory' : 'File'}`);
                            resolve(true);
                        }
                    });
                });
            }).on('error', (err) => {
                console.error(`SSH connection error to ${finalCredentials.host}:${finalCredentials.port} as ${finalCredentials.username}: ${err.message}`);
                if (err.level === 'client-authentication') {
                    console.error('Authentication failed. Check username, password, or private key.');
                }
                resolve(false);
            }).connect(connectionConfig);
        });
    }
}

export default RemotePathValidator;