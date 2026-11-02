import PG from 'pg';
import dotenv from 'dotenv';
dotenv.config();
const { Pool } = PG;

const toNumber = (value, fallback) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const pgConnectionConfig = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: toNumber(process.env.DB_PORT, 5432),
    // These two were in .env but never applied to the pool.
    max: toNumber(process.env.DB_MAX_CONNECTIONS, 10),
    idleTimeoutMillis: toNumber(process.env.DB_IDLE_TIMEOUT, 30000),
    connectionTimeoutMillis: toNumber(process.env.DB_TIMEOUT, 30000),
    // Keep long-lived connections to the DB server healthy across the network.
    keepAlive: true,
});

// Without this handler, a dropped idle connection (network blip, DB restart)
// emits an unhandled 'error' event and crashes the whole server.
pgConnectionConfig.on('error', (error) => {
    console.error('[DB] Idle connection error (pool will reconnect on next query):', error.message);
});
