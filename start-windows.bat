@echo off
title MUDICHIDU Launcher
cd /d "%~dp0"

if not exist "backend\.env" (
  copy "backend\.env.example" "backend\.env" >nul
  echo Created backend\.env from .env.example. Add your SARVAM_API_KEY inside backend\.env!
)

echo Starting MUDICHIDU FastAPI Backend on http://127.0.0.1:8000 ...
start "MUDICHIDU Backend" cmd /k "cd /d "%~dp0backend" && .venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"

echo Starting MUDICHIDU Frontend on http://localhost:5173 ...
start "MUDICHIDU Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

timeout /t 3 /nobreak >nul
start http://localhost:5173
