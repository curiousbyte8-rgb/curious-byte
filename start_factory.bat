@echo off
title Curious Byte - Production Desk
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo Creating Python virtual environment...
    python -m venv .venv
    .venv\Scripts\python.exe -m pip install -r requirements.txt
)

echo Starting Curious Byte at http://127.0.0.1:8088 (LAN port 8088) ...
start "" /b cmd /c "timeout /t 3 /nobreak >nul && start http://127.0.0.1:8088"
.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8088
pause
