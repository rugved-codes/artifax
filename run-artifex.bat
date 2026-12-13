@echo off
setlocal

set "FRONTEND=%~dp0Frontend"

if exist "%FRONTEND%\node_modules\.bin\vite.cmd" if exist "%FRONTEND%\node_modules\hls.js\package.json" goto run

echo Installing frontend dependencies...
pushd "%FRONTEND%"
call npm ci --legacy-peer-deps
if errorlevel 1 (
  echo.
  echo Dependency installation failed. Check that Node.js and npm are installed.
  pause
  exit /b 1
)
popd

:run
start "Artifex dev server" cmd /k "cd /d ""%FRONTEND%"" && npm run dev -- --host 127.0.0.1 --port 5174 --strictPort"
timeout /t 3 /nobreak >nul
start "" "http://127.0.0.1:5174/#square"
