# Summary of DB additions

New SQL migration files added:

- `add_create_file_references.sql` — creates `TB_FILE_REFERENCES` to store file name + transfer reference linked to `TB_MX_DETAILS`
- `add_create_file_backups.sql` — creates `TB_FILE_BACKUPS` to store backup metadata and links to `TB_MX_DETAILS` and `TB_FILE_TRANSFER_AND_AUDIT_LOGS`

Code changes:

- `src/utilities/insertConversionsAndLogsToDb.js`
  - Added `insertFileReferenceIntoDb` and `insertFileBackupIntoDb` utilities
  - `insertFileTransferAndAuditLogIntoDb` now returns `{ wasSuccessful, fileTransferId, message }` on success

- `src/services/fileTransferAndAudit/automatedFileTransferAndAuditLog.js`
  - Now logs file reference and backup metadata into DB when processing files
  - Inserts file reference after MX details are saved, and inserts backup metadata after audit and MX steps

How to apply migrations:

- Run the SQL files against your Postgres DB. Example with psql:
  psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f database/add_create_file_references.sql
  psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f database/add_create_file_backups.sql

Test script:

- `node scripts/test-db-inserts.js` will run a dry-run if DB env vars are not set; otherwise it will attempt to insert test rows.

Next steps:

- Add unit/integration tests and run migrations in a dev database to validate behavior.
- Optionally, add a migration system (e.g., knex/migrate) if desired.

# Setting up the database on a new machine (one step)

1. Install PostgreSQL and make sure the service is running.
2. In `SERVER\.env` set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` for the new server.
3. Run `npm install` in `SERVER` (once), then double-click **`setup-database.bat`**
   (or run `npm run db:setup`).

It creates `DB_NAME` if it doesn't exist and loads `database/schema/full_schema.sql`
(all 26 tables, sequences, functions, constraints, indexes and triggers). Structure only, no data.
Safe to run again: missing objects are added, existing ones and their data are left alone.

To refresh `full_schema.sql` after changing the live database, double-click **`export-schema.bat`**
(or `npm run db:export-schema`) on a machine whose `.env` points at that database. No pg_dump needed.
