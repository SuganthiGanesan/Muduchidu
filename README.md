# MUDICHIDU

**Understand. Remember. Resolve. Execute.**

A multilingual AI follow-through agent built for the **Stop Procrastinating** track of the Sarvam AI Year-End Hackathon.

MUDICHIDU is not another chatbot or to-do list. It understands what you want to accomplish, diagnoses why you are stuck, recalls past blockers and what worked previously, breaks heavy goals into manageable actions, runs a **Smart Recovery Loop** with a **Five-Minute Restart** timer when you stall, and adapts from your real history without fabricating metrics.

---

## Architecture

```
+-------------------------------------------------------------------+
|                   React 19 + Vite + Tailwind UI                   |
|  13-View Collapsible Shell (Warm Ivory #f8f0e0 & Bold #171310)    |
|  Overview:     Dashboard | AI Coach                               |
|  Productivity: My Goals | My Tasks | Action Hub | Scheduler |     |
|                Smart Reminders                                    |
|  Intelligence: Personal Memory | Blocker History | Insights       |
|  Tools:        Email Assistant | Deadline Rescue                  |
|  Preferences:  Settings                                           |
+---------------------------------+---------------------------------+
                                  |  HTTP + JSON + X-Visitor-Id
                                  v
+-------------------------------------------------------------------+
|                     FastAPI Backend (app/main.py)                 |
|  Security: Per-Visitor Isolation (X-Visitor-Id) + Rate Limiting   |
|  Routes: goals, voice, tasks, recovery, history, dashboard,       |
|          goals_crud, memory, insights, schedule, rescue,          |
|          email_assistant, settings                                |
+----------------+----------------------------------+---------------+
                 |                                  |
                 v                                  v
+--------------------------------+   +------------------------------+
|  SQLite Persistence (mudichidu)|   |     Sarvam AI Services       |
|  tasks, goals, milestones,     |   | - sarvam-105b (/v2/chat/     |
|  sessions, recovery_attempts,  |   |   completions)               |
|  memory_items, schedule_blocks,|   | - sarvam-prism (/v2/         |
|  email_drafts, user_settings   |   |   systemone)                 |
|  (Non-destructive migrations)  |   | - saaras:v4 (/speech-to-text)|
+--------------------------------+   | - bulbul:v3 (/text-to-speech)|
                                     | - mayura:v1 (/translate)     |
                                     | - gemma4 (Token Factory)     |
                                     +------------------------------+
```

---

## Sarvam AI Products Used

All Sarvam AI calls run strictly on the backend (`backend/.env` holds `SARVAM_API_KEY`; no keys are exposed in frontend code):

| Sarvam Product | Model / Endpoint | Where Used in MUDICHIDU | Exact Purpose |
|---|---|---|---|
| **Sarvam 105B** | `sarvam-105b` (`https://api.sarvam.ai/v2/chat/completions`) | `app/services/sarvam.py` -> `goals.py`, `dashboard.py`, `goals_crud.py`, `schedule.py`, `rescue.py`, `email_assistant.py`, `recovery.py` | Core reasoning engine: goal analysis & blocker diagnosis (`analyze`), actionable fix drafting (`resolve`), goal milestone breakdown (`plan_goal`), realistic deadline triage (`rescue_deadline`), editable email drafting (`draft_email`), daily focus recommendation (`daily_recommendation`), smart schedule ordering (`recommend_schedule`), recovery check-in question (`stuck`), and fallback for 5-minute recovery planning. |
| **Sarvam Prism (Decisions API)** | `sarvam-prism` (`https://api.sarvam.ai/v2/systemone`) | `app/services/prism.py` -> `routes/goals.py` | Independent second-opinion blocker classification (`knowledge`, `resource`, `complexity`, `execution`, `decision`, `unclear`) with confidence probability displayed on AI Coach results and stored in Blocker History. Gracefully skipped if unavailable so primary analysis continues uninterrupted. |
| **Saaras** | `saaras:v4` (`https://api.sarvam.ai/speech-to-text`, `mode: "codemix"`) | `app/routes/voice.py` -> `components/Voice.jsx` | Browser microphone audio converted to 16 kHz mono WAV and transcribed for code-mixed multilingual voice input across AI Coach, Answer Resolution, and Recovery check-ins. |
| **Bulbul** | `bulbul:v3` (`https://api.sarvam.ai/text-to-speech`) | `app/routes/voice.py` -> `components/Voice.jsx`, `pages/Settings.jsx` | Reads clarifying coaching questions aloud in the user's selected Indian language with selectable speakers (`shubh`, `anushka`, `abhilash`, `manisha`, `vidya`, `arya`, `karun`, `hitesh`). |
| **Mayura** | `mayura:v1` (`https://api.sarvam.ai/translate`, `source_language_code: "auto"`) | `app/routes/voice.py` -> `components/Resolve.jsx`, `pages/EmailAssistant.jsx` | Chunked translation (900-char boundary-aware chunks) for translating generated action drafts and email drafts across supported Indian languages. |
| **Token Factory (Gemma 4)** | `gemma4` (`https://api.sarvam.ai/v2/chat/completions`) | `app/config.py` -> `app/routes/recovery.py` | Primary model for generating non-repetitive **5-Minute Restart** micro-steps and alternative approaches when a user clicks **"I'm still stuck"** (with automatic fallback to `sarvam-105b`). |

**Supported Languages (12):** English, Tamil, Tanglish, Hindi, Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Odia.

---

## Features Created

### 1. Overview
- **Overview Dashboard**: Live KPI cards (Active Goals, Total Tasks, Completed, Pending, Overdue, Consistency Score derived strictly from real completion & recovery history), 7-day Weekly Productivity bar chart, Task Completion donut chart, Suggested Next Action, Upcoming Deadlines, Recent Activity feed, and on-demand Sarvam AI Daily Recommendation.
- **AI Coach**: Accepts goal/task + optional struggle description + Saaras voice input + preferred language. Displays 7 interactive cards: **Goal Understanding**, **Desired Outcome**, **Blocker Diagnosis** (with exact user quote evidence & Sarvam Prism probability badge), **Why You're Stuck** (with Bulbul "Hear question" audio), **Recommended Approach** (plus remembered past sessions & strategies), **Editable Action Plan** (add/edit/remove steps and approve/save directly to My Goals & My Tasks), and **Your Next Step** / **Action Draft Resolution** (with Mayura translation, copy & approve, or launch 5-Min Restart).

### 2. Productivity
- **My Goals**: Create goals with target dates, priorities, and categories; generate AI milestone plans with Sarvam 105B; check off milestones with automatic progress tracking; convert any milestone directly into a task.
- **My Tasks**: Create, inline-edit, prioritize (`Low`, `Medium`, `High`, `Urgent`), set deadlines/reminders, filter (`All`, `Pending`, `In Progress`, `Completed`, `Overdue`, `Stuck`), search, and trigger **Smart Recovery** or **5-Min Restart** per task.
- **Smart Recovery Loop ("I'm still stuck")**: Asks a targeted diagnostic question based on task context and past attempts, compares the new blocker against previous blockers and Personal Memory, generates a genuinely different approach + smaller steps + 5-minute micro-action (`gemma4` with `sarvam-105b` fallback), and logs recovery attempts & outcomes (`completed` / `stuck_again`).
- **Five-Minute Restart Modal**: Circular SVG `05:00` countdown timer with Start, Pause, Reset, micro-step checklist, recovery history, completion logging (writes winning strategies to Personal Memory), and "Still stuck — try different angle" loop.
- **Action Hub**: Execution cockpit surfacing the Next Recommended Action, Today's Priority Actions, Overdue Actions (with Deadline Rescue link), In-Progress tasks, Recovery Suggestions for stalled work, and Recently Completed items.
- **Smart Scheduler**: Daily and Weekly time-blocked views persisted in SQLite, backend & UI overlap conflict prevention (`409 Conflict`), deadline visibility, and AI/heuristic task ordering with 1-click Auto-slot.
- **Smart Reminders**: Create/link reminders to tasks, quick snooze presets (`+10m`, `+1h`, `Tomorrow 9 AM`), overdue detection, browser notifications while open (with an explicit notice on closed-tab browser limitations), and suggested reminders for unreminded open tasks.

### 3. Intelligence
- **Personal Memory**: Remembers past goals, blockers, completed tasks, recovery outcomes (`worked` vs. `stalled`), and user-saved preferences/rules. Uses stemmed token + character trigram similarity (`recall()` in `routes/history.py`) to personalize new AI Coach analyses and recovery loops.
- **Blocker History**: Searchable, filterable timeline of diagnosed goals, blocker categories, Sarvam Prism confidence tags, and languages, with per-entry deletion and clear history.
- **Progress & Insights**: Real analytics for Task Completion Rate, Goal Completion Rate, Recovery Success Rate, 14-day completion trend chart, Common Blockers breakdown, Most Effective Strategies, and **evidence-gated Procrastination Pattern Detection** (withholds patterns and reports insufficient data until enough history exists).

### 4. Tools
- **Deadline Rescue Mode**: Evaluates urgent or overdue deliverables against remaining work and available hours using Sarvam 105B. Gives an honest feasibility assessment (never promises impossible deadlines), isolates critical-path steps, lists items to postpone/drop, provides an immediate 10-minute action, and saves critical steps as Urgent tasks.
- **Email Assistant**: Generates editable email drafts with tone & recipient context via Sarvam 105B, supports Mayura translation, clipboard copy, approval status tracking, and saved draft history. Never sends emails automatically.

### 5. Preferences, UI & Security
- **Warm Ivory & Bold Dark UI**: `#f8f0e0` warm cream canvas, deep `#171310` collapsible sidebar & primary buttons, bold dark typography, topbar live date & overdue notification popover, and responsive mobile drawer (`Warm Ivory`, `Soft Sand`, and `Linen Cream` variants).
- **Settings & Visitor Isolation**: Per-visitor isolation via `X-Visitor-Id` across all SQLite tables, in-memory sliding-window API rate limiting, non-destructive SQLite schema migrations, full JSON data export, memory toggle, and scoped data clearing (`history`, `memory`, or `all`).

---

## Key API Endpoints

| Method & Path | Purpose |
|---|---|
| `GET /health` | Backend health check |
| `GET /api/dashboard`, `POST /api/dashboard/recommendation` | Overview metrics, charts, deadlines, and AI daily focus |
| `POST /api/goals/analyze`, `POST /api/goals/resolve` | AI Coach diagnosis (105B + Prism + Memory) & fix draft |
| `GET/POST/PATCH/DELETE /api/goals-manage...` | Goals, milestones, AI milestone planning, milestone-to-task |
| `GET/POST/PATCH/DELETE /api/tasks...` | Tasks, priorities, deadlines, reminders, overdue status |
| `POST /api/tasks/{id}/stuck`, `POST /api/tasks/{id}/recover`, `GET/POST /api/recovery/attempts...` | Smart Recovery Loop & 5-min restart outcome tracking |
| `POST /api/voice/transcribe`, `/speak`, `/translate` | Saaras STT, Bulbul TTS, Mayura translation |
| `GET/POST/PATCH/DELETE /api/schedule`, `POST /api/schedule/recommend` | Conflict-checked time blocks & AI ordering |
| `GET/POST/DELETE /api/memory`, `GET/DELETE /api/history` | Personal Memory & Blocker History |
| `GET /api/insights` | Completion trends, recovery stats, procrastination patterns |
| `POST /api/rescue/analyze`, `POST /api/rescue/apply` | Deadline Rescue triage & urgent task creation |
| `GET/POST/PATCH/DELETE /api/email/drafts...` | Email Assistant draft creation & approval |
| `GET/PATCH /api/settings`, `GET /api/settings/export`, `DELETE /api/settings/data` | Preferences, JSON export, and scoped data clearing |

---

## Features Requiring External Integrations

- **Background OS Push Notifications When Closed**: Browser notifications trigger while MUDICHIDU is open; closed-tab background delivery requires a Web Push VAPID server + Service Worker subscription.
- **External Calendar Two-Way Sync**: Smart Scheduler persists time blocks locally in SQLite; syncing with Google Calendar or Outlook requires OAuth credentials and provider API setup.
- **Direct Email Sending**: Email Assistant generates, edits, translates, and copies drafts safely; automatic sending requires SMTP/Gmail/Outlook OAuth integration.

---

## Setup & Execution (Windows CMD)

Prerequisites: Python 3.10+, Node 20+, and a Sarvam AI API key.

### 1. Backend

```cmd
cd backend
python -m venv .venv
.venv\Scripts\activate.bat
pip install -r requirements.txt
copy .env.example .env
notepad .env
```

Set `SARVAM_API_KEY=your_key_here` in `backend\.env`, then start the API server:

```cmd
uvicorn app.main:app --reload
```

### 2. Frontend (second Command Prompt window)

```cmd
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 3. Production Build & Tests

```cmd
cd backend
.venv\Scripts\python.exe -m pytest

cd ..\frontend
npm run build
```
