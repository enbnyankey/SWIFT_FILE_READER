@echo off
REM Double-click to re-export the database structure (no data) into database\schema\full_schema.sql
REM Run it on a machine whose SERVER\.env points at the database you want to copy.
cd /d "%~dp0"
node scripts\db\export-schema.js %*
echo.
pause
