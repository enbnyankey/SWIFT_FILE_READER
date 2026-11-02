import dotenv from 'dotenv';

dotenv.config();

const DEFAULT_STAFF360_HOST = 'http://10.203.14.15:8080';

export const STAFF360_HOST = (process.env.STAFF360_HOST || DEFAULT_STAFF360_HOST).trim();
export const XAUTH_APP_KEY = (process.env.XAUTH_APP_KEY || '').trim();
export const XAUTH_APP_SECRET = (process.env.XAUTH_APP_SECRET || '').trim();
