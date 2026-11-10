// Shared helpers for the database scripts: read DB_* from .env, allow --flags to override.
import fs from 'fs';
import path from 'path';

export const parseArgs = (argv) => {
    const args = {};
    for (let i = 0; i < argv.length; i += 1) {
        const token = argv[i];
        if (!token.startsWith('--')) continue;
        const [key, inline] = token.slice(2).split('=');
        if (inline !== undefined) args[key] = inline;
        else if (argv[i + 1] && !argv[i + 1].startsWith('--')) args[key] = argv[++i];
        else args[key] = true;
    }
    return args;
};

// Tolerant .env reader: handles "KEY = value", quotes and comments, like the server's .env.
const readEnvFile = (file) => {
    if (!fs.existsSync(file)) return {};
    const env = {};
    for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq < 1) continue;
        const key = line.slice(0, eq).trim();
        let value = line.slice(eq + 1).trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
        env[key] = value;
    }
    return env;
};

export const readConnection = (args, root) => {
    const env = { ...readEnvFile(path.join(root, args.env || '.env')), ...process.env };
    const pick = (flag, key, fallback) => String(args[flag] ?? env[key] ?? fallback ?? '').trim();
    const conn = {
        host: pick('host', 'DB_HOST', 'localhost'),
        port: Number(pick('port', 'DB_PORT', 5432)) || 5432,
        user: pick('user', 'DB_USER', 'postgres'),
        password: String(args.password ?? env.DB_PASSWORD ?? ''),
        database: pick('db', 'DB_NAME', 'MTMX_DB'),
        connectionTimeoutMillis: 15000,
    };
    if (!conn.password) throw new Error('No database password. Set DB_PASSWORD in SERVER\\.env or pass --password.');
    return conn;
};
