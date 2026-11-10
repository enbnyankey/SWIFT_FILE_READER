@echo off
setlocal
title MX File Monitor - Start
cd /d "%~dp0"
echo.
echo  ===============================================
echo    MX File Monitor - start in the background
echo  ===============================================
echo.

where node >nul 2>nul || (echo  Node.js is not installed on this PC. Install it from nodejs.org, then run this again. & goto :fail)

where pm2 >nul 2>nul
if errorlevel 1 (
  echo  [1/5] Installing PM2 - one time only...
  call npm install -g pm2
  where pm2 >nul 2>nul || (echo  Could not install PM2. Check the internet/npm connection and try again. & goto :fail)
) else (
  echo  [1/5] PM2 is installed.
)

REM Make sure nothing else (e.g. "npm run dev" in VS Code) is already using the ports,
REM otherwise two copies would process the same files.
call pm2 delete mxfm-server >nul 2>nul
call pm2 delete mxfm-client >nul 2>nul
set BUSY=
for /f "tokens=2" %%a in ('netstat -ano ^| findstr /r /c:":5050 .*LISTENING" /c:":6402 .*LISTENING"') do set BUSY=%%a
if defined BUSY (
  echo.
  echo  Port 5050 or 6402 is already in use - the app is probably still running from VS Code.
  echo  Stop it there first: click in each npm terminal and press Ctrl+C, or close VS Code.
  echo  Then run this file again.
  goto :fail
)

echo  [2/5] Checking packages...
if not exist "SERVER\node_modules" (pushd SERVER & call npm install & popd)
if not exist "CLIENT\node_modules" (pushd CLIENT & call npm install & popd)

echo  [3/5] Building the website (takes a minute)...
set MXFM_CLIENT_MODE=start
pushd CLIENT
call npm run build
if errorlevel 1 (
  set MXFM_CLIENT_MODE=dev
  echo.
  echo  The build reported a problem - starting the website in development mode instead.
  echo  It works the same, just a little slower. Send the error above to your developer.
)
popd

echo  [4/5] Starting the server and the website...
if not exist logs mkdir logs
call pm2 start ecosystem.config.cjs --update-env
if errorlevel 1 goto :fail
call pm2 save >nul

echo  [5/5] Done.
echo.
call pm2 status
echo.
echo  The app now runs in the background. You can close this window and VS Code.
echo  Website: http://localhost:6402  (opening the login page...)
echo  To start it automatically when you sign in, run "Open at Sign-in.bat" once.
timeout /t 4 >nul
REM Open the login page (signs out any old session, so you always start at sign-in)
explorer "http://localhost:6402/login?signout=1"
echo.
pause
exit /b 0

:fail
echo.
pause
exit /b 1
