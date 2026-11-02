import crypto from 'crypto';
import dotenv from 'dotenv';
dotenv.config();

// Ensure ENCRYPTION_KEY is set in your environment variables
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY;
// console.log('ENCRYPTION_KEY:', process.env.ENCRYPTION_KEY); // Debugging line to check the key
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16; // For AES, this is always 16
const AUTH_TAG_LENGTH = 16; // GCM auth tag length

if (!ENCRYPTION_KEY || ENCRYPTION_KEY.length !== 64) { // 32 bytes = 64 hex characters
    console.error('FATAL ERROR: ENCRYPTION_KEY is not defined or is not a 64-character hex string (32 bytes).');
    console.error('Please generate a 32-byte key and set it as ENCRYPTION_KEY in your .env file.');
    // In a real application, you might want to throw an error or exit
    // For now, we'll log and let it potentially fail later to highlight the issue.
    // throw new Error('ENCRYPTION_KEY is not defined or invalid.');
}

const key = Buffer.from(ENCRYPTION_KEY, 'hex');

/**
 * Encrypts plaintext using AES-256-GCM.
 * @param {string} text The plaintext to encrypt.
 * @returns {string} A string containing the IV, auth tag, and ciphertext, concatenated and hex-encoded.
 *                   Format: iv(hex) + authTag(hex) + encryptedText(hex)
 *                   Returns null if encryption fails.
 */
export const encrypt =(text)=> {
    if (!text) {
        return null;
    }
    try {
        const iv = crypto.randomBytes(IV_LENGTH);
        const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
        let encrypted = cipher.update(text, 'utf8', 'hex');
        encrypted += cipher.final('hex');
        const authTag = cipher.getAuthTag();
        // Prepend IV and authTag to the encrypted text for storage
        return iv.toString('hex') + authTag.toString('hex') + encrypted;
    } catch (error) {
        console.error('Encryption failed:', error);
        return null;
    }
}

/**
 * Decrypts text that was encrypted using AES-256-GCM.
 * @param {string} encryptedTextHex The hex-encoded string containing IV, auth tag, and ciphertext.
 *                                  Format: iv(hex) + authTag(hex) + encryptedText(hex)
 * @returns {string|null} The decrypted plaintext, or null if decryption fails.
 */
export const decrypt =(encryptedTextHex)=> {
    if (!encryptedTextHex) {
        return null;
    }
    try {
        const ivHexLength = IV_LENGTH * 2; // 16 bytes = 32 hex characters
        const authTagHexLength = AUTH_TAG_LENGTH * 2; // 16 bytes = 32 hex characters

        const iv = Buffer.from(encryptedTextHex.substring(0, ivHexLength), 'hex');
        const authTag = Buffer.from(encryptedTextHex.substring(ivHexLength, ivHexLength + authTagHexLength), 'hex');
        const encryptedText = encryptedTextHex.substring(ivHexLength + authTagHexLength);

        const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
        decipher.setAuthTag(authTag);
        let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    } catch (error) {
        console.error('Decryption failed:', error);
        // Common errors: Invalid key, incorrect IV, tampered data (auth tag mismatch)
        return null;
    }
}
