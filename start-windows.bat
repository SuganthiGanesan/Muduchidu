@echo off
cd /d "%~dp0"
start "Backend" cmd /k "cd backend && .venv\Scripts\activate.bat && python -m uvicorn app.main:app --reload"
start "Frontend" cmd /k "cd frontend && npm run dev"
