@echo off
cd /d "%~dp0backend"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install the LTS version from https://nodejs.org and run this file again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing. This needs the internet and happens only once...
  call npm ci --omit=dev
  if errorlevel 1 (
    echo Installation failed. Check the internet connection and run this file again.
    pause
    exit /b 1
  )
)
node server.js
pause
