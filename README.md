# MUDICHIDU

**Understand. Remember. Resolve. Execute.**

**To-do apps keep reminding you about the task you are avoiding. MUDICHIDU finds out why you're stuck, remembers what worked for you last time, and gives you one five-minute move to get started.**

![MUDICHIDU Overview Dashboard showing active goals, weekly productivity, task completion breakdown, and next recommended action](docs/dashboard.png)

Built for the **Stop Procrastinating** track of the **Sarvam AI Year-End Hackathon**.

**Try it in a minute**

1. Open **AI Coach** and type (or speak) something you have been putting off — even in Tanglish, like `"Daily 5 AI jobs apply pannanum, but I keep delaying my resume update"`.
2. MUDICHIDU quotes your own words as evidence, names the real blocker (complexity, resource, knowledge, execution, or decision), checks your past memory, and asks one targeted question you can hear out loud.
3. Answer it (or upload your resume PDF/image, or dictate a voice note). It writes the actual fix — a plan, checklist, or message — and lets you dub a voice reply in another Indian language.
4. Save it to **My Tasks**, and if you stall again, tap **I'm still stuck** to launch a fresh **Five-Minute Restart**.

Most productivity apps fail for the same reason: they assume you forgot. Usually you didn't forget — the task felt too large, a prerequisite was missing, or you couldn't decide where to start. Adding another reminder doesn't solve friction; diagnosing the friction does.

---

## How it gets you unstuck

**When you're staring at a heavy goal**

- Type or speak your goal in English, Tamil, Tanglish, or 9 other Indian languages, plus what you are struggling with.
- **Sarvam 105B** and **Sarvam Prism** independently classify your blocker and highlight the exact phrase from your own words that caused the stall.
- Review **Goal Understanding**, **Desired Outcome**, **Blocker Diagnosis**, **Why You're Stuck**, and **Recommended Approach** — alongside what MUDICHIDU remembers worked or failed for you before.
- Edit the suggested **Action Plan** inline, then approve and save it straight into **My Goals** (with milestones) and **My Tasks**.

![AI Coach diagnosing a resume procrastination blocker with Sarvam Prism probability, remembered history, and personalized follow-through strategy](docs/coach.png)

**When you hit a wall halfway through**

- Tap **I'm still stuck** on any task in **My Tasks**.
- Instead of repeating the same generic tip, MUDICHIDU reads your previous recovery attempts and **Personal Memory**, asks what got in the way *this* time, and uses **Token Factory (`gemma4`)** to propose a different angle and one concrete 5-minute micro-step.
- Launch the **Five-Minute Restart** circular countdown timer (`Start`, `Pause`, `Reset`), check off the micro-steps, and record whether the restart worked — feeding real evidence back into your memory.

![Five-Minute Restart modal with live circular countdown timer, micro-steps, and recovery outcome tracking](docs/restart.png)

**When you want clarity across your day**

- **Action Hub** removes decision fatigue by surfacing your single Next Recommended Action, Today's Priority Actions, Overdue items, Recovery Suggestions, and a **Weekly Review** powered by **Sarvam Cowork (Managed Agents)**.
- **Talk to your Voice Coach** directly inside **AI Coach** via **Sarvam Voice Agents** for a live spoken coaching conversation.
- **Smart Scheduler** builds conflict-free Daily and Weekly time blocks (`409` overlap protection) and orders open tasks by deadline, urgency, and effort.
- **Smart Reminders** tracks due and overdue nudges with quick snooze presets (`+10m`, `+1h`, `Tomorrow 9 AM`) and intelligent suggestions for unreminded tasks.
- **Deadline Rescue Mode** triages looming deadlines honestly — it never promises impossible timelines, isolates critical-path steps, and tells you what to postpone.
- **Email Assistant** drafts, translates, and saves follow-up emails for tasks you have been putting off. Nothing is ever sent automatically.

**Every week**

- **Progress & Insights** tracks real 14-day completions, goal completion rates, recovery success rates, common blockers, and most effective strategies.
- **Procrastination Pattern Detection** only surfaces behavioural patterns (like complexity paralysis or missing deadlines) once you have enough stored history to back them up with real evidence.

![Progress & Insights showing 14-day completion trend, common blockers, pattern detection, and most effective strategies](docs/insights.png)

**Without typing everything yourself**

- Upload a PDF, PNG, or JPG resume or document in AI Coach so your generated action plan and drafts use your real background instead of placeholders.
- Speak naturally with **Saaras** or clean filler-free **Sarvam Dictate**.
- Dub a short voice or video message (`.wav`, `.mp3`, `.m4a`, `.mp4`) into another Indian language in your own cloned voice via **Sarvam Content Studio**, with inline audio/video playback and download.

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

## Three rules it follows

- **Evidence before advice.** `friction.evidence` is verified on the backend against the exact text you wrote — if the model quotes words you didn't write, they are stripped. Procrastination pattern detection is withheld until you have enough real history (`>= 3` signals and `>= 2` matching events).
- **Honest numbers and realistic deadlines.** Consistency scores, weekly charts, and completion rates are computed strictly from real stored SQLite timestamps — never invented. **Deadline Rescue Mode** is instructed to flag impossible deadlines (`feasible: false`) and recommend scope cuts rather than false promises.
- **You stay in control of every action.** Drafts, action plans, emails, and dubbed voice messages are never sent automatically, and every visitor's data is isolated behind an `X-Visitor-Id` token with rate limiting (`45/min` on AI/voice routes, `240/min` on CRUD).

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

Paste your `SARVAM_API_KEY` inside `backend\.env`, then start FastAPI:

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
