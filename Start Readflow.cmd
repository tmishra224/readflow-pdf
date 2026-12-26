@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if not exist "node_modules\.bin\vite.cmd" (
  call npm.cmd install
  if errorlevel 1 goto failed
)
call npm.cmd run dev -- --open --port 4178
if errorlevel 1 goto failed
exit /b 0

:failed
echo Readflow could not start. Check the message above.
pause
exit /b 1
