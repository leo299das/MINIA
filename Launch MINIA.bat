@echo off
cd /d "%~dp0"
if not exist "dist\index.html" (
  echo Building MINIA Launcher UI...
  call npm run build
)
echo Starting MINIA Launcher...
set ELECTRON_RUN_AS_NODE=
start "" cmd /c "node scripts\run-electron.js"
