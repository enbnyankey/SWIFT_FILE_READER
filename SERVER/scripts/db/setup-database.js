// One-step database setup for a new machine.
//   1. Creates the database (DB_NAME) if it doesn't exist yet.
//   2. Loads database/schema/full_schema.sql (every table, sequence, function, index and trigger).
//   3. Checks that every table is there.
//
// Reads DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME from SERVER\.env.
// Any of them can be overridden:  node scripts/db/setup-database.js --host localhost --password ***
// Running it again is safe: existing objects are kept, missing ones are added. No data is touched.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { readConnection, parseArgs } from './dbArgs.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = parseArgs(process.argv.slice(2));
const schemaFile = path.resolve(ROOT, args.file || 'database/schema/full_schema.sql');

const step = (n, text) => console.log(`\n[${n}/3] ${text}`);
const ok = (text) => console.log(`      OK  ${text}`);

const explain = (error, conn) => {
    if (error.code === 'ECONNREFUSED') return `Nothing is listening on ${conn.host}:${conn.port}. Is the PostgreSQL service running?`;
    if (error.code === 'ENOTFOUND') return `The host "${conn.host}" could not be found. Check DB_HOST in .env.`;
    if (error.code === '28P01') return `Wrong password for user "${conn.user}". Check DB_PASSWORD in .env.`;
    if (error.code === '28000') return `PostgreSQL refused the login for "${conn.user}" (check pg_hba.conf).`;
    if (error.code === '42501') return `User "${conn.user}" isn't allowed to do this. Use the postgres superuser or ask a DBA.`;
    return error.message;
};

const main = async () => {
    const conn = readConnection(args, ROOT);
    console.log('MX File Monitor - database setup');
    console.log(`Server: ${conn.host}:${conn.port}   Database: ${conn.database}   User: ${conn.user}`);

    if (!fs.existsSync(schemaFile)) {
        throw new Error(`Schema file not found: ${schemaFile}\nRun export-schema.bat on a machine that can reach the old database first.`);
    }
    const sql = fs
        .readFileSync(schemaFile, 'utf8')
        .split(/\r?\n/)
        .filter((line) => !line.startsWith('\\')) // ignore psql-only commands if the file came from pg_dump
        .join('\n');
    const expectedTables = [...sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?([\w."]+)/gi)].map((m) => m[1].replace(/"/g, '').split('.').pop().toLowerCase());

    // 1. Create the database if needed (connect to the built-in "postgres" database to do it).
    step(1, `Checking database "${conn.database}"`);
    const admin = new pg.Client({ ...conn, database: args['admin-db'] || 'postgres' });
    try {
        await admin.connect();
        const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [conn.database]);
        if (rowCount) ok('already exists');
        else {
            const name = `"${conn.database.replace(/"/g, '""')}"`;
            await admin.query(`CREATE DATABASE ${name} ENCODING 'UTF8' TEMPLATE template0`);
            ok('created');
        }
    } catch (error) {
        throw new Error(explain(error, conn));
    } finally {
        await admin.end().catch(() => {});
    }

    // 2. Load the schema in one transaction: either everything is created or nothing is.
    step(2, `Loading ${path.relative(ROOT, schemaFile)}`);
    const db = new pg.Client(conn);
    try {
        await db.connect();
        await db.query('BEGIN');
        await db.query(sql);
        await db.query('COMMIT');
        ok('schema loaded');
    } catch (error) {
        await db.query('ROLLBACK').catch(() => {});
        await db.end().catch(() => {});
        throw new Error(`${explain(error, conn)}${error.position ? `\n(near character ${error.position} of the schema file)` : ''}\nNothing was changed.`);
    }

    // 3. Verify.
    step(3, 'Verifying');
    const { rows } = await db.query(`SELECT lower(table_name) AS name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`);
    const have = new Set(rows.map((r) => r.name));
    const missing = expectedTables.filter((t) => !have.has(t));
    const counts = (await db.query(`SELECT
        (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public')::int AS functions,
        (SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND NOT t.tgisinternal)::int AS triggers,
        (SELECT count(*) FROM pg_indexes WHERE schemaname = 'public')::int AS indexes`)).rows[0];
    await db.end();
    if (missing.length) throw new Error(`These tables are still missing: ${missing.join(', ')}`);
    ok(`${expectedTables.length} tables, ${counts.indexes} indexes, ${counts.functions} functions, ${counts.triggers} triggers`);
    console.log(`\nDone. "${conn.database}" is ready - start the server with: npm start`);
};

main().catch((error) => {
    console.error(`\nSETUP FAILED: ${error.message}`);
    process.exitCode = 1;
});
