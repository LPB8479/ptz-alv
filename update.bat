@echo off
cd /d "%~dp0"

REM Check if any running node.exe process has "server.js" in its command line
set "SERVER_RUNNING="
for /f %%I in ('powershell -NoProfile -Command "if (Get-CimInstance Win32_Process -Filter \"Name = 'node.exe' AND CommandLine LIKE '%%server.js%%'\") { 'YES' }"') do set "SERVER_RUNNING=%%I"

if defined SERVER_RUNNING (
  echo.
  echo WARNING: It looks like "node server.js" is currently running!
  echo Updating while the server is running can cause file-lock errors or leave stale code in memory.
  echo.
  set /p "CONTINUE_CHOICE=Continue updating anyway? (y/N): "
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