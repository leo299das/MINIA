@echo off
cd /d "%~dp0"
echo Starting MINIA Launcher Mobile (Phone Preview & Network Host)...
start "" http://localhost:5174
npm run dev -- --host
