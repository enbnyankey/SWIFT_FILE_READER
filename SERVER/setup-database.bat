@echo off
REM Double-click to create the MX File Monitor database on this machine.
REM Uses DB_HOST / DB_USER / DB_PASSWORD / DB_NAME from SERVER\.env
cd /d "%~dp0"
node scripts\db\setup-database.js %*
echo.
pause
