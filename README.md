# MUDICHIDU

**Understand. Remember. Resolve. Execute.**

**To-do apps keep reminding you about the task you are avoiding. MUDICHIDU finds out why you're stuck, remembers what worked for you last time, and gives you one five-minute move to get started.**

![MUDICHIDU Overview Dashboard showing active goals, weekly productivity, task completion breakdown, and next recommended action](docs/dashboard.png)

Built for the **Stop Procrastinating** track of the **Sarvam AI Year-End Hackathon**.

> **1-Click Try-It & Live Pipeline Trace:** Open Dashboard or **AI Coach**, pick any of the 3 built-in sample scenarios (including Tanglish), and open the **Sarvam AI Pipeline Trace** receipt on every diagnosis, draft, and recovery step to see real server-measured latencies (`ms`) across all Sarvam models. Click **Sarvam AI · 11 Active** in the top bar anytime to inspect live product readiness.

**Try it in a minute**

1. Open **AI Coach** and type (or speak with **Saaras**) something you have been putting off — even in Tanglish, like `"Daily 5 AI jobs apply pannanum, but I keep delaying my resume update"`.
2. MUDICHIDU quotes your own words as evidence, names the real blocker with **Sarvam 105B** + **Sarvam Prism**, checks your **Personal Memory**, and asks one unlocking question you can listen to with **Bulbul**.
3. Answer it by typing, dictating a clean voice note (**Sarvam Dictate**), or uploading your resume PDF/image (**Sarvam Document AI**). It prepares your actionable fix, lets you translate it (**Mayura**), dub a voice reply in another language (**Content Studio**), or start a live spoken call with your **Voice Agent**.
4. Save the plan to **My Goals** & **My Tasks**. If you stall later, click **I'm still stuck** for a fresh **Token Factory (`gemma4`)** **Five-Minute Restart**, or run a **Weekly Review** with the **Sarvam Cowork** agent.

Most productivity apps fail for the same reason: they assume you forgot. Usually you didn't forget — the task felt too large, a prerequisite was missing, or you couldn't decide where to start. Adding another reminder doesn't solve friction; diagnosing the friction does.

---

## How it gets you unstuck

**When you're staring at a heavy goal**

- Type or speak your goal in English, Tamil, Tanglish, or 9 other Indian languages, plus what you are struggling with.
- **Sarvam 105B** and **Sarvam Prism** independently classify your blocker and highlight the exact phrase from your own words that caused the stall.
- Review **Goal Understanding**, **Desired Outcome**, **Blocker Diagnosis**, **Why You're Stuck**, and **Recommended Approach** — alongside what MUDICHIDU remembers worked or failed for you before.
- Edit the suggested **Action Plan** inline, then approve and save it straight into **My Goals** (with milestones) and **My Tasks**.

![AI Coach diagnosing a resume procrastination blocker with Sarvam Prism probability, remembered history, and personalized follow-through strategy](docs/coach.png)

**Without typing everything yourself — voice calls, document parsing, and dubbing**

- Upload a PDF, PNG, or JPG resume or document (**Sarvam Document AI**) so your draft reflects your real experience instead of `[placeholders]`.
- Dictate clean, filler-free notes (**Sarvam Dictate**) or record multilingual code-mixed audio (**Saaras**).
- Translate drafts across Indian languages (**Mayura**), dub a short voice/video reply in your own cloned voice (**Sarvam Content Studio**) with inline audio/video playback, or start a live spoken coaching call (**Sarvam Voice Agents**).

![AI Coach action draft with Mayura translation, Five-Minute Restart shortcut, Sarvam Content Studio dubbing, and a live Sarvam Voice Agent call](docs/voice-agent-dubbing.png)

**When you hit a wall halfway through**

- Tap **I'm still stuck** on any task in **My Tasks**.
- Instead of repeating the same generic tip, MUDICHIDU reads your previous recovery attempts and **Personal Memory**, asks what got in the way *this* time, and uses **Token Factory (`gemma4`)** to propose a different angle and one concrete 5-minute micro-step.
- Launch the **Five-Minute Restart** circular countdown timer (`Start`, `Pause`, `Reset`), check off the micro-steps, and record whether the restart worked — feeding real evidence back into your memory.

![Five-Minute Restart modal with live circular countdown timer, micro-steps, and recovery outcome tracking](docs/restart.png)

**When you want clarity across your day**

- **Action Hub** removes decision fatigue by surfacing your single Next Recommended Action, Today's Priority Actions, Overdue items, Recovery Suggestions, and a **Weekly Review** powered by **Sarvam Cowork (Managed Agents)**.
- **My Goals** lets you set target dates, generate AI milestone breakdowns (`Sarvam 105B`), track % progress, and convert milestones directly into tasks.
- **Smart Scheduler** builds conflict-free Daily and Weekly time blocks (`409` overlap protection) and orders open tasks by deadline, urgency, and effort.
- **Smart Reminders** tracks due and overdue nudges with quick snooze presets (`+10m`, `+1h`, `Tomorrow 9 AM`) and intelligent suggestions for unreminded tasks.
- **Deadline Rescue Mode** triages looming deadlines honestly — it never promises impossible timelines, isolates critical-path steps, and tells you what to postpone.
- **Email Assistant** drafts, translates, and saves follow-up emails for tasks you have been putting off. Nothing is ever sent automatically.

![Action Hub showing priority actions, recovery suggestions, recently completed tasks, and the Sarvam Cowork Weekly Review agent](docs/action-hub.png)

**Every week**

- **Personal Memory & Blocker History** store what worked, what stalled, preferences, and searchable/filterable diagnostic timelines across sessions.
- **Progress & Insights** tracks real 14-day completions, goal completion rates, recovery success rates, common blockers, and most effective strategies.
- **Procrastination Pattern Detection** only surfaces behavioural patterns (like postponing high-priority tasks or complexity paralysis) once you have enough stored history to back them up with real evidence.

![Progress & Insights showing 14-day completion trend, common blockers, pattern detection, and most effective strategies](docs/insights.png)

---

## Indian languages

Pick your preferred language in **AI Coach**, **Settings**, **Deadline Rescue**, or **Email Assistant**.

| Capability | Languages |
|---|---|
| Goal analysis, coaching cards, drafts, plans, and UI replies | English, Tamil, Tanglish, Hindi, Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Odia |
| Voice input (`Saaras`), filler-free voice notes (`Dictate`), spoken questions (`Bulbul`), and draft translation (`Mayura`) | All 12 languages above (`Tanglish` maps to `ta-IN` speech/TTS) |
| Voice-cloned audio/video message dubbing (`Content Studio`) | English (`en-IN`), Tamil (`ta-IN`), Hindi (`hi-IN`), Telugu (`te-IN`), Kannada (`kn-IN`), Malayalam (`ml-IN`), Bengali (`bn-IN`), Marathi (`mr-IN`) |

---

## All 11 Sarvam AI products it uses

All Sarvam AI calls run strictly on the FastAPI backend (`backend/.env` keeps `SARVAM_API_KEY` and `SARVAM_AGENT_*` private; zero keys ever reach the browser).

| # | Sarvam Product | Model / API | Where | Why |
|---|---|---|---|---|
| 1 | **Sarvam 105B** | `sarvam-105b` (`/v2/chat/completions`) | `services/sarvam.py`, `routes/goals.py`, `dashboard.py`, `goals_crud.py`, `schedule.py`, `rescue.py`, `email_assistant.py`, `recovery.py` | Analyses goals, diagnoses blockers, drafts resolution plans/emails, breaks goals into milestones, triages deadlines, orders schedules, and recommends daily focus. |
| 2 | **Token Factory** | `gemma4` (`/v2/chat/completions`) | `config.py`, `routes/recovery.py` | Generates non-repetitive 5-minute restart micro-steps and alternative approaches when a user clicks **I'm still stuck** (falls back to `sarvam-105b` if unavailable). |
| 3 | **Sarvam Prism** | `sarvam-prism` (`/v2/systemone`) | `services/prism.py`, `routes/goals.py` | Provides an independent second-opinion blocker classification and probability score shown beside the diagnosis and saved to Blocker History. |
| 4 | **Saaras** | `saaras:v4` (`/speech-to-text`, `codemix`) | `routes/voice.py`, `components/Voice.jsx` | Transcribes browser microphone recordings (16 kHz mono WAV) including code-mixed speech like Tanglish and Hinglish. |
| 5 | **Bulbul** | `bulbul:v3` (`/text-to-speech`) | `routes/voice.py`, `components/Voice.jsx`, `pages/Settings.jsx` | Reads the coach's clarifying question aloud in the user's chosen language with 8 selectable voices (`shubh`, `anushka`, `abhilash`, `manisha`, `vidya`, `arya`, `karun`, `hitesh`). |
| 6 | **Dictate** | `/v2/dictate` | `routes/voice.py`, `components/Resolve.jsx` | Turns spoken resolution notes into clean, filler-free text when answering the coach's unlocking question. |
| 7 | **Mayura / Sarvam Translate** | `mayura:v1` (`/translate`) | `routes/voice.py`, `components/Resolve.jsx`, `pages/EmailAssistant.jsx` | Translates generated action drafts and email drafts across Indian languages in 900-character boundary-safe chunks. |
| 8 | **Document AI** | `/doc-ai/v1/job` | `routes/document.py`, `components/DocumentUpload.jsx`, `components/Resolve.jsx` | Digitises uploaded PDF, PNG, or JPG resumes/documents into Markdown so drafts reflect your real details. |
| 9 | **Content Studio** | `sarvamai` Dubbing API (`/dubbing`) | `routes/dub.py`, `components/DubMessage.jsx`, `components/Resolve.jsx` | Dubs a short audio or video message into another Indian language using voice cloning, polls export status cleanly, and renders an inline player + download link. |
| 10 | **Voice Agents** | `sarvam-conv-ai-sdk` (`/api/coach/config`, `/api/sarvam/*`) | `routes/coach.py`, `components/VoiceCoach.jsx`, `pages/Coach.jsx` | Live spoken coaching calls with real-time transcript streaming while proxying authentication securely through the backend. |
| 11 | **Cowork (Managed Agents)** | `chat.sarvamclaw.sarvam.ai` (`/v2/agents`, `/v1/responses`) | `routes/review.py`, `components/WeeklyReview.jsx`, `pages/ActionHub.jsx` | Autonomous weekly review agent (`mudichidu-weekly-review`) that summarises your tasks, highlights blockers, and suggests three under-10-minute next steps. |

---

## 13-View Platform & API Map

| Section | Views | Key Backend Endpoints |
|---|---|---|
| **Overview** | Dashboard, AI Coach (with Voice Agents, Document AI, Dictate & Dubbing) | `/api/dashboard`, `/api/dashboard/recommendation`, `/api/goals/analyze`, `/api/goals/resolve`, `/api/document/read`, `/api/dub`, `/api/coach/config`, `/api/sarvam/*` |
| **Productivity** | My Goals, My Tasks (with Smart Recovery Loop & 5-Min Restart), Action Hub (with Cowork Weekly Review), Smart Scheduler, Smart Reminders | `/api/goals-manage`, `/api/tasks`, `/api/tasks/{id}/stuck`, `/api/tasks/{id}/recover`, `/api/recovery/attempts`, `/api/review`, `/api/schedule` |
| **Intelligence** | Personal Memory, Blocker History, Progress & Insights | `/api/memory`, `/api/history`, `/api/insights` |
| **Tools** | Email Assistant, Deadline Rescue | `/api/email/draft`, `/api/email/drafts`, `/api/rescue/analyze`, `/api/rescue/apply` |
| **Preferences** | Settings (Language, Bulbul Speaker, Theme, Memory Controls, JSON Export, Reset) | `/api/settings`, `/api/settings/export`, `/api/settings/data` |

---

## Three rules it follows

- **Evidence before advice.** `friction.evidence` is verified on the backend against the exact text you wrote — if the model quotes words you didn't write, they are stripped. Procrastination pattern detection is withheld until you have enough real history (`>= 3` signals and `>= 2` matching events).
- **Honest numbers and realistic deadlines.** Consistency scores, weekly charts, and completion rates are computed strictly from real stored SQLite timestamps — never invented. **Deadline Rescue Mode** is instructed to flag impossible deadlines (`feasible: false`) and recommend scope cuts rather than false promises.
- **You stay in control of every action.** Drafts, action plans, emails, and dubbed voice messages are never sent automatically, and every visitor's data is isolated behind an `X-Visitor-Id` token with sliding-window rate limiting (`45/min` on AI/voice routes, `240/min` on CRUD).

---

## Run it

You need **Python 3.10+**, **Node 20+**, and a Sarvam AI API key from `https://indus.sarvam.ai/key-management`.

### Backend (Windows CMD)

```cmd
cd backend
python -m venv .venv
.venv\Scripts\activate.bat
pip install -r requirements.txt
copy .env.example .env
notepad .env
```

Add `SARVAM_API_KEY` inside `backend\.env`. For **Sarvam Voice Agents**, also set `SARVAM_AGENT_API_KEY` (if separate from `SARVAM_API_KEY`), `SARVAM_AGENT_ORG_ID`, `SARVAM_AGENT_WORKSPACE_ID`, and `SARVAM_AGENT_APP_ID`. (Optional: `SARVAM_COWORK_AGENT_ID` to reuse an existing Cowork agent; otherwise MUDICHIDU creates and caches one automatically on first weekly review.)

Start FastAPI (or simply run `start-windows.bat` at the repo root to launch both backend and frontend together):

```cmd
uvicorn app.main:app --reload
```

### Frontend (second Windows CMD window)

```cmd
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

### Tests & Production Build

```cmd
cd backend
.venv\Scripts\python.exe -m pytest

cd ..\frontend
npm run build
```

To run the live Sarvam integration test in `test_api.py`, set `RUN_LIVE=1` before running `pytest`.

---

## Privacy, limits & external integrations

- **Visitor isolation:** Browser sessions generate a unique `X-Visitor-Id` in `localStorage` so different visitors on the same deployment never see each other's goals, tasks, memory, schedules, or drafts. You can export all your data as JSON or clear history/memory/workspace anytime from **Settings**.
- **Rate limiting & safety:** Sliding-window rate limiting protects AI, voice, document, and dubbing endpoints; uploaded documents and dubbing media are capped at 5 MB.
- **What still needs external provider setup:**
  - **Closed-tab OS notifications:** Browser notifications trigger while MUDICHIDU is open; background alerts when closed require a Web Push VAPID server + Service Worker.
  - **Two-way Google/Outlook Calendar sync:** Smart Scheduler persists blocks locally in SQLite; external calendar sync requires OAuth credentials.
  - **Direct email sending:** Email Assistant creates, translates, and copies drafts locally; automated sending requires SMTP or Gmail/Outlook OAuth.
