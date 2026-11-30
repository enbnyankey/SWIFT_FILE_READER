-- Adds the read-only VIEWER role to tb_users (alongside ADMIN and REGULAR).
-- Safe to run more than once; no rows are changed. setup-database.bat applies the same change.
--   psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f database/add_viewer_role.sql
BEGIN;
ALTER TABLE public.tb_users DROP CONSTRAINT IF EXISTS tb_users_role_check;
ALTER TABLE public.tb_users ADD CONSTRAINT tb_users_role_check
  CHECK (role IN ('ADMIN', 'REGULAR', 'VIEWER'));
COMMIT;
