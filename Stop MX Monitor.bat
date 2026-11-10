@echo off
title MX File Monitor - Stop
cd /d "%~dp0"
where pm2 >nul 2>nul || (echo PM2 is not installed - nothing to stop. & pause & exit /b 0)
echo Stopping the server and the website...
call pm2 stop mxfm-server mxfm-client
call pm2 save >nul
echo Stopped. Run "Start MX Monitor.bat" to start again.
pause
