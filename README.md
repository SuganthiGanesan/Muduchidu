<p align="center">
  <img src="docs/logo.svg" width="96" alt="MUDICHIDU mark: an espresso square with an ivory capsule and terracotta forward arrow" />
</p>

<h1 align="center">MUDICHIDU</h1>

<p align="center"><b>Understand. Remember. Resolve. Execute.</b></p>

<p align="center">
  To-do apps remind you about what you're avoiding. MUDICHIDU diagnoses why you're stuck, remembers what worked last time, and gives you a five-minute restart to actually finish.<br/>
  An AI follow-through agent in 12 languages, built end to end on Sarvam.
</p>

<p align="center">
  <a href="https://muduchidu.vercel.app/"><b>Open the live app →</b></a> ·
  <a href="https://youtu.be/DmGuODepBPg"><b>Watch the demo</b></a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#how-sarvam-is-used">How Sarvam is used</a>
</p>

<p align="center">
  <img alt="Sarvam 105B" src="https://img.shields.io/badge/Sarvam_105B-coach_and_drafts-171310" />
  <img alt="Token Factory" src="https://img.shields.io/badge/Token_Factory-gemma4_restarts-171310" />
  <img alt="Sarvam Prism" src="https://img.shields.io/badge/Sarvam_Prism-blocker_classifier-C94B10" />
  <img alt="Saaras and Bulbul" src="https://img.shields.io/badge/Saaras_%2B_Bulbul_%2B_Dictate-voice_I%2FO-C94B10" />
  <img alt="Document AI and Dubbing" src="https://img.shields.io/badge/Document_AI_%2B_Content_Studio-PDF_%26_dubbing-0F8A5F" />
  <img alt="Voice Agents and Cowork" src="https://img.shields.io/badge/Voice_Agents_%2B_Cowork-calls_%26_weekly_review-0F8A5F" />
</p>
<p align="center">
  <img alt="React 19 + Vite" src="https://img.shields.io/badge/React_19-Vite_6-171310?logo=react&logoColor=61DAFB" />
  <img alt="FastAPI + SQLite" src="https://img.shields.io/badge/FastAPI-SQLite-009688?logo=fastapi&logoColor=white" />
  <img alt="24 tests passing" src="https://img.shields.io/badge/pytest-24_passing-0F8A5F" />
  <img alt="12 Indian languages" src="https://img.shields.io/badge/languages-12_supported-C94B10" />
  <img alt="Live on Vercel" src="https://img.shields.io/badge/Vercel-live-000000?logo=vercel&logoColor=white" />
</p>

<p align="center">
  <a href="https://muduchidu.vercel.app/"><img src="docs/dashboard.png" alt="MUDICHIDU Overview Dashboard showing active goals, weekly productivity chart, task breakdown donut, and next recommended action" /></a>
</p>

<p align="center">
  <a href="https://youtu.be/DmGuODepBPg"><img src="docs/coach.png" alt="Watch the MUDICHIDU demo: AI Coach diagnosing a Tanglish procrastination blocker with Sarvam Prism and personal memory" /></a><br/>
  <sub><b>Watch the demo</b> — full walkthrough from Tanglish diagnosis to Five-Minute Restart</sub>
</p>

> MUDICHIDU helps you break through procrastination and execute your own work. It prepares editable plans, messages, and drafts only for your review, never sends emails or actions automatically, and never fabricates progress.

## The problem

Most productivity apps assume you forgot. So they send another reminder, turn the overdue badge red, and watch the same task slip to next week.

In reality, people rarely avoid tasks because they forgot — they stall because the goal feels too big, a prerequisite is missing, they cannot choose between options, or they don't know where to start. Explaining a complex blocker in English when you think in Tamil or Tanglish adds even more friction.

## What MUDICHIDU does

| | |
| --- | --- |
| 💬 **Chat Assistant (One box for everything)** | Ask questions about your workspace or say *"Add a task..."*, *"Create a goal..."*, *"Remind me..."*, or *"Schedule 10–11am"* — and it executes real actions with conflict checks. |
| 🧠 **Blocker diagnosis** | Type or speak what you're putting off (including Tanglish). MUDICHIDU quotes your own words as evidence and names the blocker with **Sarvam 105B** + **Sarvam Prism**. |
| 🔁 **Smart recovery loop** | Stuck again? Tap **I'm still stuck**. Instead of repeating old tips, **Token Factory (`gemma4`)** checks past attempts and switches to a genuinely different angle. |
| ⏱️ **Five-minute restart** | Launches a circular 5:00 countdown timer with micro-steps you can hear read aloud by **Bulbul**, then logs whether the restart worked. |
| 📞 **Live voice coach** | Talk through resistance out loud on a live spoken call with a **Sarvam Voice Agent**, proxied safely through the backend. |
| 🎙️ **Speak, dictate & dub** | Record code-mixed voice with **Saaras**, dictate clean notes with **Dictate**, translate drafts with **Mayura**, or dub a voice/video message in your own voice with **Content Studio**. |
| 📄 **Resume & doc context** | Upload a PDF, PNG, or JPG resume via **Document AI** so action plans and drafts reflect your real background instead of `[placeholders]`. |
| 🗂️ **My Goals & milestones** | Set target dates, generate AI milestone breakdowns, track % progress, and convert any milestone straight into a task. |
| ⚡ **Action Hub & Cowork** | Surfaces your single Next Recommended Action, overdue work, and a **Weekly Review** run by a **Sarvam Cowork** Managed Agent. |
| 📅 **Smart Scheduler** | Conflict-free Daily and Weekly time blocks (`409` overlap protection) plus AI-prioritized task ordering. |
| 🔔 **Smart Reminders** | Quick snooze presets (`+10m`, `+1h`, `Tomorrow 9 AM`), overdue alerts, and suggested nudges for unreminded tasks. |
| 🔥 **Deadline Rescue** | Honest triage for urgent deadlines — flags impossible timelines instead of making false promises, isolates critical steps, and suggests what to defer. |
| ✉️ **Email Assistant** | Generates, translates, and saves follow-up email drafts for tasks you keep delaying. Nothing is ever sent without you copying and sending it. |

## Screens

<table>
  <tr>
    <td align="center"><img src="docs/dashboard.png" width="270" alt="MUDICHIDU Overview Dashboard" /><br/><sub><b>Dashboard:</b> real KPIs, charts &amp; next action</sub></td>
    <td align="center"><img src="docs/coach.png" width="270" alt="AI Coach blocker diagnosis with Sarvam Prism and memory recall" /><br/><sub><b>AI Coach:</b> quoted evidence &amp; Prism score</sub></td>
    <td align="center"><img src="docs/voice-agent-dubbing.png" width="270" alt="Action draft, Mayura translate, Content Studio dubbing, and live Sarvam Voice Agent" /><br/><sub><b>Voice &amp; Dubbing:</b> Mayura, Dubbing &amp; Voice Agent</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/goals.png" width="270" alt="My Goals with milestone progress tracking" /><br/><sub><b>My Goals:</b> milestones &amp; AI breakdowns</sub></td>
    <td align="center"><img src="docs/restart.png" width="270" alt="Five-Minute Restart countdown modal" /><br/><sub><b>5-Min Restart:</b> timer, micro-steps &amp; Bulbul</sub></td>
    <td align="center"><img src="docs/cowork-review.png" width="270" alt="Action Hub and Sarvam Cowork Weekly Review agent" /><br/><sub><b>Action Hub:</b> priorities &amp; Cowork review</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/reminders.png" width="270" alt="Smart Reminders with snooze presets" /><br/><sub><b>Smart Reminders:</b> snooze &amp; overdue alerts</sub></td>
    <td align="center"><img src="docs/insights.png" width="270" alt="Progress & Insights with 14-day trend and pattern detection" /><br/><sub><b>Progress &amp; Insights:</b> evidence-gated patterns</sub></td>
    <td align="center"><img src="docs/email.png" width="270" alt="Email Assistant draft generator" /><br/><sub><b>Email Assistant:</b> edit, translate &amp; copy</sub></td>
  </tr>
</table>

## Try it in 60 seconds (for judges)

1. Open **[muduchidu.vercel.app](https://muduchidu.vercel.app/)** and click any of the **Try MUDICHIDU in 30 Seconds** scenarios (or go to **AI Coach** and pick **Tanglish: Job Applications**).
2. Click **Understand my blocker**. Review the quoted evidence, **Sarvam Prism** classification badge, **Personal Memory** recall, and open **Sarvam AI Pipeline Trace** to see exact server-side timings (`ms`) for each Sarvam call.
3. Edit any step in **Action Plan** and click **Approve & Save Plan**, or answer the clarifying question and click **Prepare my fix** (optionally attaching a PDF/image via **Document AI** or translating via **Mayura**).
4. Click **Open My Tasks & Recovery Loop**, then click **I'm still stuck** on any task to trigger **Token Factory (`gemma4`)** and launch the **Five-Minute Restart** timer (click **Hear step (Bulbul)** to listen aloud).
5. Open **Action Hub** and click **Review my week** to run the **Sarvam Cowork** Managed Agent over your current tasks.
6. Click **Sarvam AI · 11 Active** in the top bar anytime to inspect live readiness across all 11 Sarvam integrations.

## How Sarvam is used

Every AI capability in MUDICHIDU is powered by Sarvam AI, and every request logs a live server-side trace (`SarvamTrace`).

| Product | What it does in MUDICHIDU | Code |
| --- | --- | --- |
| **Sarvam 105B** | Diagnoses blockers, powers the action-executing **Chat Assistant**, writes plans/drafts/emails, breaks goals into milestones, triages deadlines, orders schedules, recommends daily focus | [`sarvam.py`](backend/app/services/sarvam.py) [`chat.py`](backend/app/routes/chat.py) [`goals.py`](backend/app/routes/goals.py) [`dashboard.py`](backend/app/routes/dashboard.py) [`goals_crud.py`](backend/app/routes/goals_crud.py) [`rescue.py`](backend/app/routes/rescue.py) [`email_assistant.py`](backend/app/routes/email_assistant.py) |
| **Token Factory (`gemma4`)** | Generates non-repetitive 5-minute restart micro-steps and alternative approaches when stuck (falls back to `sarvam-105b`) | [`config.py`](backend/app/config.py) [`recovery.py`](backend/app/routes/recovery.py) |
| **Sarvam Prism** | Independent second-opinion blocker classifier with confidence probability stored in Blocker History | [`prism.py`](backend/app/services/prism.py) [`goals.py`](backend/app/routes/goals.py) |
| **Saaras (`v4`)** | Transcribes browser microphone audio (16 kHz mono WAV) including Tanglish & code-mixed speech | [`voice.py`](backend/app/routes/voice.py) [`Voice.jsx`](frontend/src/components/Voice.jsx) |
| **Bulbul (`v3`)** | Speaks clarifying questions and 5-minute restart steps aloud across 8 selectable Indian voices | [`voice.py`](backend/app/routes/voice.py) [`FiveMinuteRestartModal.jsx`](frontend/src/components/FiveMinuteRestartModal.jsx) |
| **Dictate** | Converts spoken notes into clean, filler-free text for answering unlocking questions | [`voice.py`](backend/app/routes/voice.py) [`Resolve.jsx`](frontend/src/components/Resolve.jsx) |
| **Mayura (`v1`)** | Translates full coach analyses, action drafts, and emails in 900-char boundary-safe chunks | [`voice.py`](backend/app/routes/voice.py) [`Result.jsx`](frontend/src/components/Result.jsx) [`EmailAssistant.jsx`](frontend/src/pages/EmailAssistant.jsx) |
| **Document AI** | Digitises uploaded PDF, PNG, or JPG resumes/documents into Markdown for personalized drafts | [`document.py`](backend/app/routes/document.py) [`DocumentUpload.jsx`](frontend/src/components/DocumentUpload.jsx) |
| **Content Studio** | Voice-cloned dubbing of short `.wav`/`.mp3`/`.m4a`/`.mp4` messages with inline audio/video playback | [`dub.py`](backend/app/routes/dub.py) [`DubMessage.jsx`](frontend/src/components/DubMessage.jsx) |
| **Voice Agents** | Live spoken coaching call via `sarvam-conv-ai-sdk` with key-safe backend proxy | [`coach.py`](backend/app/routes/coach.py) [`VoiceCoach.jsx`](frontend/src/components/VoiceCoach.jsx) |
| **Cowork (Managed Agents)** | Autonomous weekly review agent (`mudichidu-weekly-review`) that summarises tasks & blockers | [`review.py`](backend/app/routes/review.py) [`WeeklyReview.jsx`](frontend/src/components/WeeklyReview.jsx) |

**Checked live and in tests:** `pytest` runs **24 automated unit/integration tests** (covering API validation, Chat Assistant actions & conflicts, Document AI zip parsing, Dubbing export polling, Cowork streaming, visitor isolation, SQLite migration safety, schedule conflicts, and recovery outcomes), plus a live Sarvam endpoint test gated by `RUN_LIVE=1`.

**Supported languages (12):** English, Tamil, Tanglish, Hindi, Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, and Odia (`Content Studio` dubbing supports 8 `*-IN` language codes: `en-IN`, `ta-IN`, `hi-IN`, `te-IN`, `kn-IN`, `ml-IN`, `bn-IN`, `mr-IN`).

## What blockers it catches

| Blocker | Why people stall | How MUDICHIDU responds |
| --- | --- | --- |
| 🧩 **Complexity** | *"Full resume update feels huge"* | Splits into milestones & a single 5-minute micro-step (`gemma4`) |
| 🧰 **Resource** | *"Don't have the company list or links"* | Flags missing prerequisites & drafts a checklist to gather them |
| 📚 **Knowledge** | *"Never built a FastAPI backend before"* | Diagnoses the skill gap & creates an ordered first-hour study step |
| ⏳ **Execution** | *"Know how, just keep switching tabs"* | Launches the 5:00 circular restart timer & logs recovery outcomes |
| ⚖️ **Decision** | *"Can't pick which project to polish"* | Asks one clarifying question to lock a single choice |
| 🔥 **Deadline Crisis** | *"Only 2 hours left before submission"* | **Deadline Rescue** evaluates real feasibility & trims non-essential scope |

## Architecture

```mermaid
flowchart LR
  U([You]) --> W[React 19 + Vite UI<br/>13 views + X-Visitor-Id]
  W --> A[FastAPI Backend<br/>CORS + Rate Limiter + SQLite]
  A --> M[Personal Memory<br/>stemmed + trigram recall]
  A --> D[Sarvam 105B &amp; Prism<br/>diagnosis, plans, drafts &amp; rescue]
  A --> V[Saaras, Dictate, Bulbul &amp; Mayura<br/>multilingual voice &amp; translation]
  A --> F[Document AI &amp; Content Studio<br/>PDF parsing &amp; voice-cloned dubbing]
  A --> R[Token Factory Gemma 4<br/>non-repetitive 5-min restarts]
  W <-->|key-safe proxy| G[Voice Agents<br/>live spoken coach]
  A --> K[Cowork Managed Agent<br/>weekly task review]
```

- 🧾 **Evidence before advice.** `friction.evidence` is verified server-side against the exact text you typed — hallucinated quotes are stripped. Procrastination patterns stay hidden until real history reaches the evidence threshold (`>= 3` signals).
- 📊 **Honest numbers and deadlines.** Consistency scores, weekly bars, and 14-day trends come strictly from stored SQLite timestamps. **Deadline Rescue** flags impossible timelines (`feasible: false`) rather than making false promises.
- 🔒 **Isolated and user-controlled.** Every browser gets an isolated `X-Visitor-Id` across all SQLite tables with sliding-window rate limiting (`45/min` on AI/voice routes, `240/min` on CRUD). API keys stay strictly in `backend/.env`.

### Privacy and limits

| | |
| --- | --- |
| **Isolated per visitor** | Goals, milestones, tasks, schedules, memory, recovery attempts, email drafts, and settings are partitioned by `X-Visitor-Id` and can be exported (JSON) or deleted anytime in **Settings**. |
| **Sent to Sarvam** | Your submitted goal text, uploaded resume/media (up to 5 MB), and microphone audio pass through the FastAPI backend using server-side keys. |
| **Never automated** | Email drafts, action drafts, and dubbed voice messages require manual review; nothing is emailed or posted automatically. |
| **External integrations** | Closed-tab OS notifications require a Web Push VAPID server; two-way Google/Outlook calendar sync and direct SMTP email sending require external provider OAuth/credentials. |

## Run it locally

You need **Python 3.10+**, **Node 20+**, and a Sarvam AI API key from [indus.sarvam.ai/key-management](https://indus.sarvam.ai/key-management).

```cmd
git clone https://github.com/SuganthiGanesan/Muduchidu.git
cd Muduchidu
```

**Windows quick start:** Double-click `start-windows.bat` (after adding `SARVAM_API_KEY` inside `backend\.env`), or run manually in two Command Prompt windows:

```cmd
:: Terminal 1 — Backend
cd backend
python -m venv .venv
.venv\Scripts\activate.bat
pip install -r requirements.txt
copy .env.example .env
notepad .env
uvicorn app.main:app --reload
```

```cmd
:: Terminal 2 — Frontend
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

### Environment variables (`backend/.env`)

| Variable | Needed | Turns on |
| --- | --- | --- |
| `SARVAM_API_KEY` | Yes | Goal diagnosis, Prism, Saaras, Bulbul, Dictate, Mayura, Document AI, Dubbing, Gemma 4 restarts & Cowork |
| `SARVAM_AGENT_API_KEY`, `SARVAM_AGENT_ORG_ID`, `SARVAM_AGENT_WORKSPACE_ID`, `SARVAM_AGENT_APP_ID` | Optional | Live spoken **Sarvam Voice Agent** call in AI Coach |
| `SARVAM_COWORK_AGENT_ID` | Optional | Reuses an existing Cowork agent ID (auto-created on first review if omitted) |
| `ALLOWED_ORIGINS` | Optional | Comma-separated CORS origins for split frontend/backend hosting (defaults to `*`, e.g. `https://muduchidu.vercel.app`) |
| `MUDICHIDU_DB_PATH` | Optional | Custom SQLite path (e.g. `/var/data/mudichidu.db` on a Render persistent disk) |

## Deploy on Render (Backend) + Vercel (Frontend)

1. **Backend on Render** (using [`render.yaml`](render.yaml)):
   - Root Directory: `backend`
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Health Check Path: `/api/health`
   - Environment Variables: `SARVAM_API_KEY`, `ALLOWED_ORIGINS=https://muduchidu.vercel.app` (plus optional `SARVAM_AGENT_*` and `MUDICHIDU_DB_PATH=/var/data/mudichidu.db` if using a Render disk).
2. **Frontend on Vercel** (using [`frontend/vercel.json`](frontend/vercel.json)):
   - Root Directory: `frontend`
   - Framework Preset: `Vite` (`npm run build` → `dist`)
   - Environment Variable: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com` (no trailing slash) — then click **Redeploy** so Vite bakes it into the build.

## Quality

```cmd
cd backend && .venv\Scripts\python.exe -m pytest    # 24 passed, 1 live test skipped unless RUN_LIVE=1
cd frontend && npm run build                        # Production Vite bundle check
```

<sub>Built with React 19, Vite 6, Tailwind CSS 4, Lucide icons, FastAPI, Pydantic, httpx, SQLite, and Sarvam AI (`sarvamai` &amp; `sarvam-conv-ai-sdk`).</sub>

<p align="center">Built by <a href="https://github.com/SuganthiGanesan">Suganthi Ganesan</a> for the Sarvam AI Year-End Hackathon</p>
