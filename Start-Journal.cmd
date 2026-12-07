@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 LTS from https://nodejs.org/en/download and try again.
  pause
  exit /b 1
)
echo SJ Journal: http://127.0.0.1:8765
node --use-env-proxy scripts/preview.mjs
if errorlevel 1 pause
