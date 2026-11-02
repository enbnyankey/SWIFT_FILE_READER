import crypto from 'crypto';
import { promisify } from 'util';

const scryptAsync = promisify(crypto.scrypt);
const KEY_LENGTH = 64;

export async function hashPassword(password) {
	if (!password || typeof password !== 'string') {
		throw new Error('Password is required');
	}

	const salt = crypto.randomBytes(16).toString('hex');
	const derivedKey = await scryptAsync(password, salt, KEY_LENGTH);

	return `scrypt$${salt}$${Buffer.from(derivedKey).toString('hex')}`;
}

export async function verifyPassword(password, storedHash) {
	if (!password || !storedHash) {
		return false;
	}

	// Backward compatibility for legacy plaintext rows.
	if (!storedHash.startsWith('scrypt$')) {
		return password === storedHash;
	}

	const parts = storedHash.split('$');
	if (parts.length !== 3) {
		return false;
	}

	const [, salt, hashHex] = parts;
	const derivedKey = await scryptAsync(password, salt, KEY_LENGTH);
	const hashBuffer = Buffer.from(hashHex, 'hex');
	const derivedBuffer = Buffer.from(derivedKey);

	if (hashBuffer.length !== derivedBuffer.length) {
		return false;
	}

	return crypto.timingSafeEqual(hashBuffer, derivedBuffer);
}

