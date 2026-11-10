@echo off
title MX File Monitor - Remove open at sign-in
powershell -NoProfile -Command "Remove-Item -ErrorAction SilentlyContinue ([Environment]::GetFolderPath('Startup') + '\MX File Monitor.lnk')"
echo The app will no longer start or open by itself when you sign in.
pause
