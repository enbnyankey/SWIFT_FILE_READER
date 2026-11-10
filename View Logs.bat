@echo off
title MX File Monitor - Logs
cd /d "%~dp0"
echo Live log of the server and website. Close this window to stop watching (the app keeps running).
echo Saved log files are in the "logs" folder.
echo.
call pm2 logs mxfm-server mxfm-client --lines 80
