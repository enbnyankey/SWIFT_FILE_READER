@echo off
REM Runs from the Windows Startup folder each time you sign in (added by "Open at Sign-in.bat").
REM 1) start the app in the background if it is not running  2) wait for the website  3) open the login page
cd /d "%~dp0.."
if not exist logs mkdir logs
echo %DATE% %TIME% sign-in start >> logs\signin.log
where pm2 >nul 2>nul && call pm2 resurrect >> logs\signin.log 2>&1
powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 90;$i++){try{Invoke-WebRequest http://localhost:6402/login -UseBasicParsing -TimeoutSec 3 | Out-Null; exit 0}catch{Start-Sleep -Seconds 2}}; exit 1"
if errorlevel 1 (
  echo %DATE% %TIME% website did not answer within 3 minutes >> logs\signin.log
  exit /b 1
)
start "" "http://localhost:6402/login?signout=1"
