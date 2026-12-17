@echo off
cd /d "%~dp0"

REM Check if any running node.exe process has "server.js" in its command line
set "APP_DIR=%~dp0"
set "SERVER_RUNNING="
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$dir = [Regex]::Escape($env:APP_DIR.TrimEnd('\'));" ^
  "$procs = Get-CimInstance Win32_Process -Filter \"Name = 'node.exe'\";" ^
  "$hit = $procs | Where-Object { $_.CommandLine -and ($_.CommandLine -match 'server\.js') -and ($_.CommandLine -match $dir) };" ^
  "if ($hit) { exit 10 } else { exit 0 }"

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