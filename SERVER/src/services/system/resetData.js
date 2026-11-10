// "Reset application data": empty every table except the setup tables.
// Same rules as scripts/db/clear-data.js (the .bat version).
import fs from 'fs';
import path from 'path';
import { pgConnectionConfig } from '../../utilities/pgConnectionConfig.js';

export const KEEP_TABLES = ['tb_printpaths', 'tb_mt_printpaths', 'tb_users', 'users', 'tb_printers', 'tb_scheduled_path_and_time'];
const quote = (name) => `"${String(name).replace(/"/g, '""')}"`;

export const previewReset = async () => {
    const { rows } = await pgConnectionConfig.query(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`,
    );
    const out = { keep: [], clear: [] };
    for (const { table_name: t } of rows) {
        const { rows: c } = await pgConnectionConfig.query(`SELECT count(*)::int AS n FROM public.${quote(t)}`);
        (KEEP_TABLES.includes(t.toLowerCase()) ? out.keep : out.clear).push({ table: t, rows: c[0].n });
    }
    out.totalToClear = out.clear.reduce((s, t) => s + t.rows, 0);
    return out;
};

export const resetData = async ({ by = 'unknown' } = {}) => {
    const preview = await previewReset();
    const tables = preview.clear.map((t) => t.table);
    if (!tables.length) return { cleared: [], deletedRows: 0, backupFile: null };

    const client = await pgConnectionConfig.connect();
    try {
        // Safety copy first (the tables are small), in SERVER/backups.
        let backupFile = null;
        if (preview.totalToClear > 0) {
            const dir = path.join(process.cwd(), 'backups');
            fs.mkdirSync(dir, { recursive: true });
            const stamp = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
            backupFile = path.join(dir, `data-reset-${stamp}.json`);
            const dump = { savedAt: new Date().toISOString(), resetBy: by, tables: {} };
            for (const t of tables) dump.tables[t] = (await client.query(`SELECT * FROM public.${quote(t)}`)).rows;
            fs.writeFileSync(backupFile, JSON.stringify(dump, null, 1));
        }
        await client.query('BEGIN');
        await client.query(`TRUNCATE TABLE ${tables.map((t) => `public.${quote(t)}`).join(', ')} RESTART IDENTITY`);
        await client.query('COMMIT');
        console.log(`[RESET] ${by} cleared ${tables.length} tables (${preview.totalToClear} rows). Safety copy: ${backupFile || 'none (empty)'}`);
        return { cleared: tables, deletedRows: preview.totalToClear, backupFile: backupFile ? path.relative(process.cwd(), backupFile) : null };
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};
