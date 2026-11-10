// Export the full database structure (no data) to database/schema/full_schema.sql.
// Works without pg_dump: it reads PostgreSQL's catalog with the app's own `pg` driver.
//
//   node scripts/db/export-schema.js                 (uses DB_* from .env)
//   node scripts/db/export-schema.js --host 10.203.14.50 --db MTMX_DB --user postgres --password ***
//   node scripts/db/export-schema.js --out some/other/file.sql
//
// The generated SQL is safe to run more than once (IF NOT EXISTS / OR REPLACE everywhere).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { readConnection, parseArgs } from './dbArgs.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = parseArgs(process.argv.slice(2));
const conn = readConnection(args, ROOT);
const outFile = path.resolve(ROOT, args.out || 'database/schema/full_schema.sql');

const SKIP_SCHEMAS = `('pg_catalog', 'information_schema', 'pg_toast')`;
// Objects that belong to an extension are recreated by CREATE EXTENSION, so skip them.
const NOT_FROM_EXTENSION = (oidCol) => `NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = ${oidCol} AND d.deptype = 'e')`;

const client = new pg.Client(conn);
const q = async (sql, values) => (await client.query(sql, values)).rows;
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;

const main = async () => {
    await client.connect();
    // Empty search_path makes PostgreSQL write fully-qualified names (public.x), like pg_dump does.
    await client.query("SELECT pg_catalog.set_config('search_path', '', false)");
    const [{ version }] = await q('SELECT version()');
    const out = [];
    const emit = (...lines) => out.push(...lines);

    emit(
        '-- ============================================================',
        `-- MX File Monitor - full database schema (structure only, no data)`,
        `-- Exported from ${conn.host}:${conn.port}/${conn.database} on ${new Date().toISOString()}`,
        `-- Source server: ${version.split(',')[0]}`,
        '-- Safe to run more than once. Load it with:  setup-database.bat',
        '-- ============================================================',
        '',
        'SET client_min_messages = warning;',
        'SET check_function_bodies = false;',
        '',
    );

    // ── Schemas & extensions ──
    const schemas = await q(`SELECT format('%I', nspname) AS name FROM pg_namespace
        WHERE nspname NOT IN ${SKIP_SCHEMAS} AND nspname NOT LIKE 'pg\\_%' AND nspname <> 'public' ORDER BY 1`);
    schemas.forEach((s) => emit(`CREATE SCHEMA IF NOT EXISTS ${s.name};`));
    const exts = await q(`SELECT format('%I', extname) AS name, format('%I', n.nspname) AS schema FROM pg_extension e
        JOIN pg_namespace n ON n.oid = e.extnamespace WHERE extname <> 'plpgsql' ORDER BY 1`);
    exts.forEach((e) => emit(`CREATE EXTENSION IF NOT EXISTS ${e.name} WITH SCHEMA ${e.schema};`));
    if (schemas.length || exts.length) emit('');

    // ── Custom types (enums / domains) ──
    const enums = await q(`SELECT format('%I.%I', n.nspname, t.typname) AS name, n.nspname, t.typname,
            array_agg(e.enumlabel ORDER BY e.enumsortorder) AS labels
        FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace JOIN pg_enum e ON e.enumtypid = t.oid
        WHERE n.nspname NOT IN ${SKIP_SCHEMAS} AND ${NOT_FROM_EXTENSION('t.oid')} GROUP BY 1, 2, 3 ORDER BY 1`);
    for (const t of enums) {
        emit(`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = ${lit(t.nspname)} AND t.typname = ${lit(t.typname)}) THEN`,
            `  CREATE TYPE ${t.name} AS ENUM (${t.labels.map(lit).join(', ')});`, 'END IF; END $$;');
    }
    const domains = await q(`SELECT format('%I.%I', n.nspname, t.typname) AS name, n.nspname, t.typname, format_type(t.typbasetype, t.typtypmod) AS base,
            t.typnotnull, t.typdefault,
            (SELECT string_agg(' CONSTRAINT ' || quote_ident(c.conname) || ' ' || pg_get_constraintdef(c.oid), '') FROM pg_constraint c WHERE c.contypid = t.oid) AS checks
        FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE t.typtype = 'd' AND n.nspname NOT IN ${SKIP_SCHEMAS} AND ${NOT_FROM_EXTENSION('t.oid')} ORDER BY 1`);
    for (const d of domains) {
        emit(`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = ${lit(d.nspname)} AND t.typname = ${lit(d.typname)}) THEN`,
            `  CREATE DOMAIN ${d.name} AS ${d.base}${d.typdefault ? ` DEFAULT ${d.typdefault}` : ''}${d.typnotnull ? ' NOT NULL' : ''}${d.checks || ''};`, 'END IF; END $$;');
    }
    if (enums.length || domains.length) emit('');

    // ── Sequences (except ones owned by identity columns) ──
    const seqs = await q(`SELECT format('%I.%I', s.schemaname, s.sequencename) AS name, s.data_type::text AS type,
            s.increment_by, s.min_value, s.max_value, s.start_value, s.cache_size, s.cycle
        FROM pg_sequences s
        JOIN pg_class c ON c.relname = s.sequencename JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = s.schemaname
        WHERE s.schemaname NOT IN ${SKIP_SCHEMAS}
          AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype = 'i')
          AND ${NOT_FROM_EXTENSION('c.oid')}
        ORDER BY 1`);
    emit('-- ─────────── Sequences ───────────');
    for (const s of seqs) {
        emit(`CREATE SEQUENCE IF NOT EXISTS ${s.name} AS ${s.type} INCREMENT BY ${s.increment_by} MINVALUE ${s.min_value} MAXVALUE ${s.max_value} START WITH ${s.start_value} CACHE ${s.cache_size}${s.cycle ? ' CYCLE' : ''};`);
    }
    emit('');

    // ── Tables ──
    const tables = await q(`SELECT c.oid, format('%I.%I', n.nspname, c.relname) AS name, c.relkind
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relkind IN ('r', 'p') AND n.nspname NOT IN ${SKIP_SCHEMAS} AND NOT c.relispartition AND ${NOT_FROM_EXTENSION('c.oid')}
        ORDER BY n.nspname, c.relname`);
    emit('-- ─────────── Tables ───────────');
    for (const t of tables) {
        const cols = await q(`SELECT format('%I', a.attname) AS name, format_type(a.atttypid, a.atttypmod) AS type,
                a.attnotnull, a.attidentity, a.attgenerated, pg_get_expr(d.adbin, d.adrelid) AS def,
                CASE WHEN a.attcollation <> t.typcollation AND a.attcollation <> 0 THEN (SELECT format('%I.%I', cn.nspname, co.collname) FROM pg_collation co JOIN pg_namespace cn ON cn.oid = co.collnamespace WHERE co.oid = a.attcollation) END AS coll
            FROM pg_attribute a JOIN pg_type t ON t.oid = a.atttypid
            LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
            WHERE a.attrelid = $1 AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attnum`, [t.oid]);
        const lines = cols.map((c) => {
            let line = `    ${c.name} ${c.type}`;
            if (c.coll) line += ` COLLATE ${c.coll}`;
            if (c.attidentity) line += ` GENERATED ${c.attidentity === 'a' ? 'ALWAYS' : 'BY DEFAULT'} AS IDENTITY`;
            else if (c.attgenerated === 's') line += ` GENERATED ALWAYS AS (${c.def}) STORED`;
            else if (c.def) line += ` DEFAULT ${c.def}`;
            if (c.attnotnull) line += ' NOT NULL';
            return line;
        });
        let partition = '';
        if (t.relkind === 'p') [{ partition }] = await q(`SELECT ' PARTITION BY ' || pg_get_partkeydef($1) AS partition`, [t.oid]);
        emit(`CREATE TABLE IF NOT EXISTS ${t.name} (`, lines.join(',\n'), `)${partition};`, '');
    }

    // ── Sequence ownership (so SERIAL columns behave like the original) ──
    const owned = await q(`SELECT format('%I.%I', sn.nspname, s.relname) AS seq, format('%I.%I', tn.nspname, t.relname) AS tbl, format('%I', a.attname) AS col
        FROM pg_depend d
        JOIN pg_class s ON s.oid = d.objid AND s.relkind = 'S' JOIN pg_namespace sn ON sn.oid = s.relnamespace
        JOIN pg_class t ON t.oid = d.refobjid JOIN pg_namespace tn ON tn.oid = t.relnamespace
        JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = d.refobjsubid
        WHERE d.deptype = 'a' AND sn.nspname NOT IN ${SKIP_SCHEMAS} ORDER BY 1`);
    if (owned.length) {
        emit('-- ─────────── Sequence ownership ───────────');
        owned.forEach((o) => emit(`ALTER SEQUENCE ${o.seq} OWNED BY ${o.tbl}.${o.col};`));
        emit('');
    }

    // ── Functions & procedures ──
    const funcs = await q(`SELECT pg_get_functiondef(p.oid) AS def FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname NOT IN ${SKIP_SCHEMAS} AND p.prokind IN ('f', 'p') AND ${NOT_FROM_EXTENSION('p.oid')}
        ORDER BY n.nspname, p.proname`);
    if (funcs.length) {
        emit('-- ─────────── Functions ───────────');
        funcs.forEach((f) => emit(`${f.def.trim()};`, ''));
    }

    // ── Constraints: primary keys / unique / check / exclusion first, foreign keys last ──
    const constraints = await q(`SELECT format('%I.%I', n.nspname, c.relname) AS tbl, n.nspname, c.relname, format('%I', k.conname) AS name, k.conname, k.contype,
            pg_get_constraintdef(k.oid) AS def
        FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname NOT IN ${SKIP_SCHEMAS} AND k.contype IN ('p', 'u', 'c', 'x', 'f') AND k.conislocal AND ${NOT_FROM_EXTENSION('c.oid')}
        ORDER BY (k.contype = 'f'), (k.contype <> 'p'), 1, 4`);
    if (constraints.length) emit('-- ─────────── Constraints ───────────');
    for (const k of constraints) {
        emit(`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace`,
            `  WHERE n.nspname = ${lit(k.nspname)} AND c.relname = ${lit(k.relname)} AND k.conname = ${lit(k.conname)}) THEN`,
            `  ALTER TABLE ${k.tbl} ADD CONSTRAINT ${k.name} ${k.def};`, 'END IF; END $$;');
    }
    if (constraints.length) emit('');

    // ── Indexes not created by a constraint ──
    const indexes = await q(`SELECT pg_get_indexdef(i.indexrelid) AS def
        FROM pg_index i JOIN pg_class ic ON ic.oid = i.indexrelid JOIN pg_class t ON t.oid = i.indrelid JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname NOT IN ${SKIP_SCHEMAS} AND NOT EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conindid = i.indexrelid)
          AND ${NOT_FROM_EXTENSION('t.oid')}
        ORDER BY t.relname, ic.relname`);
    if (indexes.length) {
        emit('-- ─────────── Indexes ───────────');
        indexes.forEach((i) => emit(`${i.def.replace(/^CREATE (UNIQUE )?INDEX /, 'CREATE $1INDEX IF NOT EXISTS ')};`));
        emit('');
    }

    // ── Views ──
    const views = await q(`SELECT format('%I.%I', n.nspname, c.relname) AS name, c.relkind, pg_get_viewdef(c.oid, true) AS def
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relkind IN ('v', 'm') AND n.nspname NOT IN ${SKIP_SCHEMAS} AND ${NOT_FROM_EXTENSION('c.oid')} ORDER BY 1`);
    if (views.length) {
        emit('-- ─────────── Views ───────────');
        views.forEach((v) => emit(v.relkind === 'm'
            ? `CREATE MATERIALIZED VIEW IF NOT EXISTS ${v.name} AS\n${v.def.trim().replace(/;$/, '')};`
            : `CREATE OR REPLACE VIEW ${v.name} AS\n${v.def.trim().replace(/;$/, '')};`, ''));
    }

    // ── Triggers ──
    const triggers = await q(`SELECT pg_get_triggerdef(tg.oid) AS def FROM pg_trigger tg JOIN pg_class c ON c.oid = tg.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE NOT tg.tgisinternal AND n.nspname NOT IN ${SKIP_SCHEMAS} ORDER BY c.relname, tg.tgname`);
    if (triggers.length) {
        emit('-- ─────────── Triggers ───────────');
        triggers.forEach((t) => emit(`${t.def.replace(/^CREATE (CONSTRAINT )?TRIGGER /, 'CREATE OR REPLACE $1TRIGGER ')};`));
        emit('');
    }

    // ── Comments ──
    const comments = await q(`
        SELECT format('COMMENT ON TABLE %I.%I IS %L;', n.nspname, c.relname, d.description) AS sql
          FROM pg_description d JOIN pg_class c ON c.oid = d.objoid AND d.classoid = 'pg_class'::regclass AND d.objsubid = 0
          JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r', 'p', 'v', 'm') AND n.nspname NOT IN ${SKIP_SCHEMAS}
        UNION ALL
        SELECT format('COMMENT ON COLUMN %I.%I.%I IS %L;', n.nspname, c.relname, a.attname, d.description)
          FROM pg_description d JOIN pg_class c ON c.oid = d.objoid AND d.classoid = 'pg_class'::regclass
          JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = d.objsubid
          JOIN pg_namespace n ON n.oid = c.relnamespace WHERE d.objsubid > 0 AND n.nspname NOT IN ${SKIP_SCHEMAS}
        ORDER BY 1`);
    if (comments.length) {
        emit('-- ─────────── Comments ───────────');
        comments.forEach((c) => emit(c.sql));
        emit('');
    }

    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, `${out.join('\n')}\n`);
    console.log(`Schema written to ${path.relative(ROOT, outFile)}`);
    console.log(`  ${tables.length} tables, ${seqs.length} sequences, ${funcs.length} functions, ${constraints.length} constraints, ${indexes.length} indexes, ${views.length} views, ${triggers.length} triggers`);
};

main()
    .catch((error) => {
        console.error(`\nExport failed: ${error.message}`);
        process.exitCode = 1;
    })
    .finally(() => client.end().catch(() => {}));
