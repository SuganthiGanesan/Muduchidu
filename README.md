# MUDICHIDU (Stage 1)
React + Vite -> (dev proxy) -> FastAPI -> Sarvam-105B (/v2/chat/completions, JSON schema output).

## Prerequisites
Python 3.10+, Node 20+, a Sarvam API key.

## Backend (PowerShell)
    cd backend
    python -m venv .venv
    .venv\Scripts\activate
    pip install -r requirements.txt
    copy .env.example .env      # add SARVAM_API_KEY
    uvicorn app.main:app --reload

## Frontend (second terminal)
    cd frontend
    npm install
    npm run dev                 # http://localhost:5173

## Tests (in backend)
    pytest                      # offline
    $env:RUN_LIVE="1"; pytest   # also calls real Sarvam

## API
- GET /health -> {"status":"ok"}
- POST /api/goals/analyze {"goal": "..."} (3-2000 chars) -> goal_title, goal_description,
  desired_outcome, required_actions, missing_information, clarifying_questions.
  Errors: 422 input, 503 no key, 504 timeout, 502 Sarvam failure.

## Files
- backend/app: config.py (settings), schemas/goal.py (models), services/sarvam.py (API call), routes/goals.py (endpoints), main.py
- frontend/src: App.jsx (screen), api.js (backend call), components/Result.jsx (analysis view)