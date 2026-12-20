@echo off
cd /d "%~dp0website"
echo Serving MINIA Launcher Website at http://localhost:8080
start "" http://localhost:8080
python -m http.server 8080
