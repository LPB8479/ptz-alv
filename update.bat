@echo off
cd /d "%~dp0"

REM Check if any port 3000 is in use (meaning the server is active)
set "APP_DIR=%~dp0"
set "SERVER_RUNNING="
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$port = 3000;" ^
  "$listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue;" ^
  "if ($listener) { exit 10 } else { exit 0 }"

if errorlevel 10 (
  echo.
  echo WARNING: It looks like "node server.js" is currently running!
  echo Updating while the server is running can cause file-lock errors or leave stale code in memory.
  echo.
  set /p "CONTINUE_CHOICE=Continue updating anyway? (Y/N): "
  if /i not "%CONTINUE_CHOICE%"=="y" if /i not "%CONTINUE_CHOICE%"=="yes" (
    echo.
    echo Update cancelled. Close the server window first, then run update.bat again.
    pause
    exit /b 1
  )
)

echo.
node update.js
if errorlevel 1 (
  echo.
  echo Update finished with errors.
  pause
  exit /b 1
)

echo.
echo Update complete! You can now start or restart the server using your start script.
pause