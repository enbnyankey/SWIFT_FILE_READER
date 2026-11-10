@echo off
REM Started by Windows at boot - task "MX File Monitor (boot)". Made by "Start at Boot.bat".
set "PATH=C:\Program Files\nodejs\;C:\Users\USG\AppData\Roaming\npm\;%PATH%"
set "PM2_HOME=C:\Users\USG\.pm2"
cd /d "C:\Users\USG\Desktop\SWIFTMXMT\"
if not exist logs mkdir logs
echo %DATE% %TIME% boot start >> logs\boot.log
call "C:\Users\USG\AppData\Roaming\npm\pm2.cmd" resurrect >> logs\boot.log 2>&1
