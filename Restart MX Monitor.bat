@echo off
title MX File Monitor - Restart
cd /d "%~dp0"
where pm2 >nul 2>nul || (echo PM2 is not installed yet - run "Start MX Monitor.bat" first. & pause & exit /b 1)
echo Restarting the server and the website...
call pm2 restart mxfm-server mxfm-client --update-env
call pm2 status
echo.
echo Note: after copying NEW website files, use "Start MX Monitor.bat" instead - it rebuilds the website.
pause
