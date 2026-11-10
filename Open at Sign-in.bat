@echo off
title MX File Monitor - Open at sign-in
cd /d "%~dp0"
where pm2 >nul 2>nul || (echo PM2 is not installed yet - run "Start MX Monitor.bat" first, then this file. & pause & exit /b 1)
REM Remember what is running now, so sign-in brings back exactly this
call pm2 save >nul
REM Put a shortcut in your Startup folder (runs minimised each time you sign in)
powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Startup') + '\MX File Monitor.lnk'); $s.TargetPath='%~dp0scripts\on-signin.cmd'; $s.WorkingDirectory='%~dp0'; $s.WindowStyle=7; $s.Description='Starts MX File Monitor and opens the login page'; $s.Save()"
if errorlevel 1 (echo Could not create the shortcut. & pause & exit /b 1)
REM The older sign-in task would do the same job twice - remove it if it exists
schtasks /Delete /TN "MX File Monitor" /F >nul 2>nul
echo.
echo Done. Each time you sign in to Windows, MX File Monitor starts (if needed)
echo and the login page opens in your browser.
echo The shortcut is in your Startup folder: press Win+R, type shell:startup, Enter.
echo To undo: double-click "Remove Open at Sign-in.bat".
pause
