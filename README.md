# MUDICHIDU

**To-do apps remind you. MUDICHIDU asks why you're stuck.**

A multilingual AI follow-through agent for the **Stop Procrastinating** track of the Sarvam AI Year-End Hackathon.

## How it works
1. Type or speak the task you have been putting off.
2. It names the blocker and quotes your own words as evidence.
3. It asks one question (you can listen to it).
4. You answer, and it drafts the fix: an email, message, checklist or plan.
5. You edit, approve and copy it. Nothing is sent automatically.

**Example:** `daily 5 jobs apply pannanum but not finding suitable jobs`

## Sarvam AI products
| Product | Model | Used for |
|---|---|---|
| Sarvam 105B | `sarvam-105b` | Goal analysis, blocker diagnosis, drafting |
| Saaras | `saaras:v4` | Voice input, code-mixed speech |
| Bulbul | `bulbul:v3` | Reading the question aloud |

## Reply languages
English, Tamil, Tanglish, Hindi, Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Odia

## Tech stack
React, Vite, Tailwind CSS, FastAPI, Pydantic, httpx

    Browser -> FastAPI -> Sarvam APIs

The API key stays on the backend.

## Run locally (Windows Command Prompt)
You need Python 3.10+, Node 20+ and a Sarvam API key.

Backend:

    cd backend
    python -m venv .venv
    .venv\Scripts\activate.bat
    pip install -r requirements.txt
    copy .env.example .env
    notepad .env
    uvicorn app.main:app --reload

Add `SARVAM_API_KEY` in `.env`. Then, in a second window:

    cd frontend
    npm install
    npm run dev

Open http://localhost:5173

## API
| Endpoint | Purpose |
|---|---|
| `GET /health` | Health check |
| `POST /api/goals/analyze` | Analyze a task and diagnose the blocker |
| `POST /api/goals/resolve` | Draft the fix from your answer |
| `POST /api/voice/transcribe` | Speech to text |
| `POST /api/voice/speak` | Text to speech |

## Tests

    cd backend
    pytest

## Current limits
Tasks are not saved between sessions, and voice recordings are limited to under 30 seconds.

## Next
Recovery loop for tasks that are still stuck, saved history and a live deployment.