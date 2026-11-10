// Empty every table except the setup tables (folder paths, users, printers, schedules).
// Shows what will be cleared and asks you to type YES first. Cannot be undone.
//   node scripts/db/clear-data.js            (asks for confirmation)
//   node scripts/db/clear-data.js --yes      (no question - for scripts)
//   node scripts/db/clear-data.js --no-backup (skip the safety copy)
// Before deleting, the rows are saved to SERVER\backups\data-reset-<date>.json (a safety copy).
// Reads DB_HOST / DB_PORT / DB_USER / DB_PASSWORD / DB_NAME from SERVER\.env (override with --host etc.)
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { parseArgs, readConnection } from './dbArgs.js';

const KEEP = ['tb_printpaths', 'tb_mt_printpaths', 'tb_users', 'users', 'tb_printers', 'tb_scheduled_path_and_time'];

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = parseArgs(process.argv.slice(2));

const ask = (question) =>
    new Promise((resolve) => {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
        rl.question(question, (answer) => {
            rl.close();
            resolve(answer);
        });
    });

const main = async () => {
    const conn = readConnection(args, ROOT);
    const client = new pg.Client(conn);
    await client.connect();
    try {
        const { rows } = await client.query(
            `SELECT table_name FROM information_schema.tables
              WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`,
        );
        const all = rows.map((r) => r.table_name);
        const keep = all.filter((t) => KEEP.includes(t.toLowerCase()));
        const clear = all.filter((t) => !KEEP.includes(t.toLowerCase()));
        const count = async (t) => Number((await client.query(`SELECT count(*) FROM public.${client.escapeIdentifier(t)}`)).rows[0].count);

        console.log(`\nDatabase: ${conn.database} on ${conn.host}:${conn.port}\n`);
        console.log('KEPT (not touched):');
        for (const t of keep) console.log(`   ${t.padEnd(36)} ${String(await count(t)).padStart(7)} rows`);
        console.log('\nWILL BE EMPTIED:');
        let total = 0;
        for (const t of clear) {
            const n = await count(t);
            total += n;
            console.log(`   ${t.padEnd(36)} ${String(n).padStart(7)} rows`);
        }
        if (!clear.length) {
            console.log('   (nothing)');
            return;
        }
        console.log(`\n${total} rows in ${clear.length} tables will be deleted. This cannot be undone.`);

        if (!args.yes) {
            const answer = await ask('Type YES to continue (or NO to cancel): ');
            if (!/^\s*(yes|y)\s*$/i.test(answer)) {
                console.log(`Cancelled ("${answer.trim()}" is not YES) - nothing was changed.`);
                return;
            }
        }

        // Safety copy of everything about to be deleted (small tables, so a JSON file is enough).
        if (!args['no-backup'] && total > 0) {
            const dir = path.join(ROOT, 'backups');
            fs.mkdirSync(dir, { recursive: true });
            const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
            const file = path.join(dir, `data-reset-${stamp}.json`);
            const dump = { database: conn.database, savedAt: new Date().toISOString(), tables: {} };
            for (const t of clear) dump.tables[t] = (await client.query(`SELECT * FROM public.${client.escapeIdentifier(t)}`)).rows;
            fs.writeFileSync(file, JSON.stringify(dump, null, 1));
            console.log(`Safety copy saved: ${path.relative(ROOT, file)}`);
        }

        await client.query('BEGIN');
        await client.query(`TRUNCATE TABLE ${clear.map((t) => `public.${client.escapeIdentifier(t)}`).join(', ')} RESTART IDENTITY`);
        await client.query('COMMIT');

        // Prove it: count again.
        let left = 0;
        for (const t of clear) left += await count(t);
        if (left) throw new Error(`${left} rows are still there after clearing - another program may be writing to the database.`);
        console.log(`\nDone. ${clear.length} tables are now empty (0 rows); folder paths, users, printers and schedules kept.`);
        if (!args.quiet) console.log('Restart the server so it starts fresh:  Restart MX Monitor.bat');
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        await client.end();
    }
};

main().catch((error) => {
    console.error(`\nFAILED - nothing was changed: ${error.message}`);
    process.exitCode = 1;
});
