@echo off
setlocal
title MX File Monitor - Reset
cd /d "%~dp0"
echo.
echo  ===============================================
echo    MX File Monitor - reset the application
echo  ===============================================
echo   Clears all file records, logs, references, backups and notifications.
echo   KEEPS: folder paths, users, printers and schedules.
echo   A safety copy of the deleted rows goes to SERVER\backups.
echo.

set PM2=0
where pm2 >nul 2>nul && set PM2=1
if "%PM2%"=="1" (
  echo  Pausing the server so nothing is written during the reset...
  call pm2 stop mxfm-server >nul 2>nul
)

pushd SERVER
node scripts\db\clear-data.js --quiet
set RESULT=%ERRORLEVEL%
popd

if "%PM2%"=="1" (
  echo.
  echo  Starting the server and website again...
  call pm2 restart mxfm-server mxfm-client --update-env >nul 2>nul
  call pm2 status
) else (
  echo.
  echo  If the app is running from VS Code, restart it there so it starts fresh.
)

echo.
if not "%RESULT%"=="0" echo  The reset did NOT complete - see the message above. Nothing was deleted.
pause
exit /b %RESULT%
