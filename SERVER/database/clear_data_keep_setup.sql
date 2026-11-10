-- ============================================================================
-- Empty every table EXCEPT the setup tables below. Cannot be undone - back up first.
--
-- Kept:  tb_printpaths (MX folder paths), tb_mt_printpaths (MT folder paths),
--        tb_users + users (logins), tb_printers, tb_scheduled_path_and_time
-- Cleared: everything else (MX/MT file records, transfer & audit logs, file references,
--          backups, notifications, conversions, parsed messages, password resets ...).
-- ID counters of the cleared tables restart at 1.
--
-- Run in pgAdmin (Query Tool) or:  psql -h localhost -U postgres -d MTMX_DB -f clear_data_keep_setup.sql
-- No CASCADE on purpose: if a kept table ever depended on a cleared one, this stops with an
-- error instead of silently emptying the kept table too.
-- ============================================================================
BEGIN;

DO $$
DECLARE
    keep_tables text[] := ARRAY['tb_printpaths', 'tb_mt_printpaths', 'tb_users', 'users', 'tb_printers', 'tb_scheduled_path_and_time'];
    targets text;
BEGIN
    SELECT string_agg(format('%I.%I', table_schema, table_name), ', ' ORDER BY table_name)
      INTO targets
      FROM information_schema.tables
     WHERE table_schema = 'public'
       AND table_type = 'BASE TABLE'
       AND lower(table_name) <> ALL (keep_tables);

    IF targets IS NULL THEN
        RAISE NOTICE 'Nothing to clear.';
        RETURN;
    END IF;

    RAISE NOTICE 'Clearing: %', targets;
    EXECUTE 'TRUNCATE TABLE ' || targets || ' RESTART IDENTITY';
END $$;

COMMIT;
