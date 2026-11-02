// Example usage (e.g., in your controller)
// Make sure you have set ENCRYPTION_KEY in your .env file and it's loaded (e.g., using dotenv package)
// require('dotenv').config(); // if you use dotenv

// const { encrypt, decrypt } = require('./utils/encryptionUtil'); // Adjust path as needed
import {encrypt, decrypt} from '../utilities/encryptionService.js';

// To encrypt a password (or any sensitive string)
const originalPassword = "mySuperSecretPassword123!";
const encryptedPassword = encrypt(originalPassword);
console.log('Original:', originalPassword);
console.log('Encrypted:', encryptedPassword); // This is what you'd store in the DB

// To decrypt
if (encryptedPassword) {
    const decryptedPassword = decrypt(encryptedPassword);
    console.log('Decrypted:', decryptedPassword);

    // Test with tampered data (should fail decryption)
    const tamperedData = "00" + encryptedPassword.substring(2); // Change first byte of IV
    const tamperedDecryption = decrypt(tamperedData);
    console.log('Decryption of tampered data:', tamperedDecryption); // Should be null

    const tamperedAuthTag = encryptedPassword.substring(0, 32) + "00" + encryptedPassword.substring(34);
    const tamperedAuthTagDecryption = decrypt(tamperedAuthTag);
    console.log('Decryption of tampered auth tag:', tamperedAuthTagDecryption); // Should be null
}
