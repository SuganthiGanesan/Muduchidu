<p align="center">
  <img src="docs/logo.svg" width="92" alt="MUDICHIDU mark: an espresso square with an ivory capsule and terracotta forward arrow" />
</p>

<h1 align="center">MUDICHIDU · முடிச்சிடு</h1>

<p align="center"><b>Understand. Remember. Resolve. Execute.</b><br/>
An AI follow-through agent for procrastinators, built end to end on <a href="https://www.sarvam.ai/">Sarvam AI</a>.</p>

<p align="center">
  <a href="https://muduchidu.vercel.app/"><b>Open Live App →</b></a> ·
  <a href="https://youtu.be/DmGuODepBPg"><b>Watch Demo Video (with AI Voiceover)</b></a> ·
  <a href="#all-screens-explained"><b>All 15 Screens</b></a> ·
  <a href="#how-mudichidu-is-different-from-existing-tools"><b>Why It's Different</b></a> ·
  <a href="#how-mudichidu-uses-all-11-sarvam-ai-products"><b>11 Sarvam Products</b></a>
</p>

<p align="center">
  <img alt="Sarvam AI 11/11 Products" src="https://img.shields.io/badge/Sarvam_AI-11_of_11_products-C94B10" />
  <img alt="React 19 + Vite" src="https://img.shields.io/badge/React_19-Vite_6-171310?logo=react&logoColor=61DAFB" />
  <img alt="FastAPI + SQLite" src="https://img.shields.io/badge/FastAPI-SQLite-009688?logo=fastapi&logoColor=white" />
  <img alt="26 tests passing" src="https://img.shields.io/badge/pytest-26_passing-0F8A5F" />
  <img alt="12 languages" src="https://img.shields.io/badge/Languages-12_supported-C94B10" />
  <img alt="Live on Vercel" src="https://img.shields.io/badge/Vercel-live-000000?logo=vercel&logoColor=white" />
</p>

## What is MUDICHIDU?

*Mudichidu* (முடிச்சிடு) means **"finish it"**. MUDICHIDU is not another passive to-do list or generic chatbot. It is an AI follow-through workspace built for the **Stop Procrastinating** track: it listens to what you are putting off in English, Tamil, or Tanglish, identifies *why* you stalled, recalls strategies that worked for you in the past, cuts overwhelming goals into a single 5-minute restart step, and stays with you until the task actually moves forward.

### Everything MUDICHIDU does

| | Capability | What it means for the user |
| --- | --- | --- |
| 🔐 | **Account Sign-In + 1-Click Guest Mode** | Save your name, preferred language, goals, tasks, memory, and blocker history across sessions/devices, or try immediately as a guest and claim guest work on signup |
| 📊 | **Overview Dashboard** | Real-time completion KPIs, SQLite-derived consistency score, 7-day productivity chart, task donut, upcoming deadlines, and an AI daily recommendation |
| 🧠 | **AI Coach & Blocker Diagnosis** | Quotes your exact words as evidence (`Sarvam 105B`), adds a calibrated probability score (`Sarvam Prism`), recalls past sessions, and builds an editable action plan |
| 💬 | **Action-Executing Chat Assistant** | Ask about your workload or say *"Add task..."*, *"Complete..."*, *"Schedule 10:00–11:00"*, or *"Save memory"* — executes real database actions with overlap checks |
| 🔁 | **Smart Recovery Loop** | Stuck on a task? Tap **I'm still stuck**. `Token Factory (gemma4)` compares earlier failed blockers and pivots to a genuinely different angle |
| ⏱️ | **Five-Minute Restart Modal** | Launches a 5:00 circular countdown timer with smaller starter steps, **Bulbul v3** spoken audio guidance, and completion/stuck-again outcome tracking |
| 🎯 | **My Goals & Milestones** | Set target dates and priorities, generate 4–6 sequential AI milestones (`Sarvam 105B`), track progress percentage, and turn any milestone into a task |
| ⚡ | **Action Hub & Cowork Review** | Surfaces a single **Next Recommended Action** to eliminate decision paralysis, plus an autonomous **Weekly Review** by a **Sarvam Cowork** Managed Agent |
| 📅 | **Smart Scheduler** | Daily & Weekly time-blocked planner with automatic `409` time-conflict prevention, next-free-slot helper, and AI priority ordering |
| 🔔 | **Smart Reminders** | Due/overdue badges, 1-click snooze presets (`+10m`, `+1h`, `Tomorrow 9 AM`), browser notifications when open, and suggested nudges for unreminded tasks |
| 🧬 | **Personal Memory & Blocker History** | Remembers worked/failed strategies using stemmed + trigram similarity recall (`history.recall`) alongside a filterable archive of every diagnosed blocker |
| 📈 | **Progress & Insights** | 14-day completion trend, recovery success rate, and evidence-gated procrastination pattern detection (never invents patterns from insufficient data) |
| 🔥 | **Deadline Rescue Mode** | Honest triage for urgent deadlines — explicitly flags impossible timelines (`feasible: false`), isolates critical steps, and tells you what to postpone |
| ✉️ | **Email Assistant** | Generates editable follow-up email drafts for delayed tasks, translates with **Mayura**, and copies to clipboard — never sends emails automatically |
| 🎙️ | **Voice, Docs, Dubbing & Live Call** | Voice input (**Saaras v4**), clean notes (**Dictate**), spoken guidance (**Bulbul v3**), resume/PDF parsing (**Document AI**), voice-cloned **Content Studio** dubbing, and live **Voice Agent** calls |

`11 of 11 Sarvam products integrated` · `15 interactive screens & modals` · `12 languages (English + 11 Indian languages)` · `Voice in, voice out`

<p align="center">
  <a href="https://muduchidu.vercel.app/"><img src="docs/dashboard.png" alt="MUDICHIDU Overview Dashboard in Warm Ivory & Bold Espresso" /></a>
</p>

## Powered by Sarvam AI (11 of 11 Products)

MUDICHIDU integrates the entire Sarvam AI suite through [backend/app/services/sarvam.py](backend/app/services/sarvam.py) and dedicated route modules — all under one `SARVAM_API_KEY` (plus optional `SARVAM_AGENT_*` IDs for live Voice Agent calls).

| Sarvam Product | Model / Endpoint | What it powers in MUDICHIDU | Code |
| --- | --- | --- | --- |
| **Sarvam 105B** | `sarvam-105b` on `/v2/chat/completions` | Blocker diagnosis, clarifying unlock drafts, Chat Assistant action execution, goal milestones, schedule ordering, email drafts, deadline rescue, daily recommendation | [`sarvam.py`](backend/app/services/sarvam.py), [`goals.py`](backend/app/routes/goals.py), [`chat.py`](backend/app/routes/chat.py) |
| **Token Factory** | `gemma4` (with `sarvam-105b` fallback) | Non-repetitive 5-minute restart micro-steps and alternative approaches when the user taps **I'm still stuck** | [`config.py`](backend/app/config.py), [`recovery.py`](backend/app/routes/recovery.py) |
| **Sarvam Prism** | Decisions API (`sarvam-prism` on `/v2/systemone`) | Second-opinion blocker classifier returning calibrated category probabilities alongside `105B` | [`prism.py`](backend/app/services/prism.py) |
| **Saaras v4** | `saaras:v4` (`mode="codemix"`) on `/speech-to-text` | Browser microphone transcription supporting code-mixed English, Tamil, Tanglish, and Indian languages | [`voice.py`](backend/app/routes/voice.py), [`Voice.jsx`](frontend/src/components/Voice.jsx) |
| **Bulbul v3** | `bulbul:v3` on `/text-to-speech` | Reads clarifying questions and 5-minute restart micro-steps aloud across 8 selectable Indian voices (`shubh`, `ritu`, `priya`, `neha`, `rahul`, `pooja`, `simran`, `kavya`) | [`voice.py`](backend/app/routes/voice.py), [`FiveMinuteRestartModal.jsx`](frontend/src/components/FiveMinuteRestartModal.jsx) |
| **Sarvam Dictate** | `/v2/dictate` (`language_code="auto"`) | Converts spoken clarifying answers into clean, filler-free text | [`voice.py`](backend/app/routes/voice.py), [`Resolve.jsx`](frontend/src/components/Resolve.jsx) |
| **Mayura** | `mayura:v1` on `/translate` | Translates AI Coach reports, action drafts, and Email Assistant drafts across 12 languages in 900-char boundary-safe chunks | [`voice.py`](backend/app/routes/voice.py), [`Result.jsx`](frontend/src/components/Result.jsx), [`EmailAssistant.jsx`](frontend/src/pages/EmailAssistant.jsx) |
| **Document AI** | `/doc-ai/v1/job/digitise` (`output_format="md"`) | Digitises uploaded `.pdf`, `.png`, `.jpg` resumes or project docs into Markdown so drafts use real context instead of placeholders | [`document.py`](backend/app/routes/document.py), [`DocumentUpload.jsx`](frontend/src/components/DocumentUpload.jsx) |
| **Content Studio** | `sarvamai` Dubbing API (`voice_cloning=True`) | Dubs `.wav`, `.mp3`, `.m4a`, `.mp4` messages across 8 Indian languages in the user's cloned voice with progress polling and playable preview | [`dub.py`](backend/app/routes/dub.py), [`DubMessage.jsx`](frontend/src/components/DubMessage.jsx) |
| **Voice Agents** | `sarvam-conv-ai-sdk` + backend proxy `/api/sarvam/*` | Live spoken coaching conversation inside AI Coach with workspace-scoped proxy keeping `SARVAM_AGENT_API_KEY` off the client | [`coach.py`](backend/app/routes/coach.py), [`VoiceCoach.jsx`](frontend/src/components/VoiceCoach.jsx) |
| **Cowork Agents** | Managed Agents (`mudichidu-weekly-review` on `sarvamclaw.sarvam.ai`) | Streams an autonomous weekly task review summarizing completions, recurring blockers, and three `<10 min` next-week actions | [`review.py`](backend/app/routes/review.py), [`WeeklyReview.jsx`](frontend/src/components/WeeklyReview.jsx) |

## Where to look

| Question | Short answer | See it |
| --- | --- | --- |
| **Does it work end to end?** | Pick a goal (or sign in / enter as Guest) -> Diagnose blocker -> Edit plan -> Save tasks -> Tap *I'm still stuck* -> Run 5:00 restart -> Log outcome | [Live app](https://muduchidu.vercel.app/) · [60-second tour](#60-second-tour) · [recovery test](backend/tests/test_recovery.py) |
| **How deep is Sarvam?** | Every single one of Sarvam's 11 products executes a distinct role, with live millisecond timing badges (`Sarvam AI Pipeline Trace`) | [All 11 services](#how-mudichidu-uses-all-11-sarvam-ai-products) · [`sarvam.py`](backend/app/services/sarvam.py) |
| **How is it different from existing apps?** | Instead of nagging with red overdue badges, it diagnoses emotional/practical friction, switches failed strategies, and cuts starting friction to 5 minutes | [Comparison matrix](#how-mudichidu-is-different-from-existing-tools) · [`recovery.py`](backend/app/routes/recovery.py) |
| **Are analytics & claims honest?** | Zero fake numbers: patterns require `>= 3` real signals, evidence quotes must exist in user input, and Deadline Rescue reports `feasible: false` when impossible | [`insights.py`](backend/app/routes/insights.py) · [`rescue.py`](backend/app/routes/rescue.py) |
| **Is user data remembered & isolated?** | `scrypt`-hashed account login (`Bearer` token) + isolated `X-Visitor-Id` workspace across all SQLite tables | [`auth.py`](backend/app/routes/auth.py) · [`test_auth.py`](backend/tests/test_auth.py) |

## Contents

[The problem](#the-problem) · [How MUDICHIDU is different](#how-mudichidu-is-different-from-existing-tools) ·
[60-second tour](#60-second-tour) · **[All screens explained](#all-screens-explained)** ·
**[How Sarvam is used (11/11)](#how-mudichidu-uses-all-11-sarvam-ai-products)** ·
[Trust, safety & reliability](#trust-safety-and-reliability) · [System architecture](#system-architecture) ·
[API reference](#api-reference) · [Run locally](#run-locally) · [Data & limits](#data-and-limits)

## The problem

Most productivity apps treat procrastination like a **memory problem**: *"You forgot to update your resume, so here is a push notification and a red overdue badge."*

In practice, people rarely avoid important tasks because they forgot them. They stall because of **friction**:
1. The goal feels **too complex** (*"Update portfolio and apply to 10 companies"*).
2. A **resource or prerequisite** is missing (*"Need my latest internship metrics first"*).
3. They lack a specific **skill or starting knowledge** (*"Never deployed FastAPI before"*).
4. They face **decision paralysis** (*"Should I polish project A or B?"*).
5. They are forced to articulate complex struggles in formal English instead of how they actually think (Tamil, Tanglish, Hindi, or spoken voice).

MUDICHIDU solves **starting and following through**, not just listing:
- **Diagnose before reminding.** Quote the user's own words and classify the blocker first.
- **Remember what fails.** Stop repeating generic tips that already failed on earlier attempts.
- **Shrink the start line.** Turn stalled work into one concrete 5-minute restart step with spoken encouragement.
- **Keep humans in command.** Never fabricate progress, never promise impossible deadlines, and never send emails automatically.

## How MUDICHIDU is different from existing tools

| Dimension | Traditional To-Do Apps *(Todoist, TickTick, Notion)* | Generic AI Chatbots *(ChatGPT, Gemini)* | Habit Trackers & Calendar Apps | **MUDICHIDU** |
| --- | --- | --- | --- | --- |
| **When you delay a task** | Shows a red overdue counter and pushes another notification | Gives a generic 10-step checklist every time you ask | Marks the streak broken (`0`) | Diagnoses **why** you stalled (`complexity`, `resource`, `knowledge`, `execution`, `decision`) with **Sarvam 105B** + calibrated **Sarvam Prism** probability |
| **When you get stuck *again*** | Sits unchanged on your list for weeks | Often repeats the exact same encouragement | Offers no task-level recovery | **Smart Recovery Loop** (`I'm still stuck`): inspects `earlier attempts` + `Personal Memory`, detects `same_blocker`, and uses **Token Factory (`gemma4`)** to switch angles + launch a **5:00 Restart Timer** |
| **Memory of your work style** | Stores only checkboxes; forgets *why* you stalled | Ephemeral chat thread unless re-prompted | Tracks binary daily checkmarks | **Personal Memory** (`history.recall`) matches stemmed + trigram similarity against past sessions, effective strategies, and failed approaches |
| **Action & chat execution** | Separate forms for tasks vs calendar vs notes | Text-only answers; cannot inspect or edit your real DB/schedule | Calendar only; no AI coaching | **Chat Assistant** answers from live SQLite records and executes real actions (`create_task`, `complete_task`, `create_goal`, `schedule_block`, `set_reminder`, `save_memory`) with `409` conflict checks |
| **Indian & code-mixed voice UX** | English-first text forms | No unified Indian voice dubbing/dictation/document pipeline | None | **12 languages**, code-mixed voice input (**Saaras v4**), clean note **Dictate**, spoken steps (**Bulbul v3**), **Mayura** translation, **Document AI** PDF grounding, **Content Studio** voice cloning, and **Voice Agents** |
| **Urgent deadline honesty** | Lets you pile 20 tasks into today | Often cheerfully says *"You can do it!"* | Shows busy blocks only | **Deadline Rescue** evaluates real `available_hours` vs work and explicitly sets `feasible: false` when impossible, telling you what to drop or cut |
| **Accountability & proof** | Self-reported checkmarks | No pattern detection across stored history | Streak count without blocker context | **Progress & Insights** gates procrastination patterns until `>= 3` real signals exist and grounds every insight with exact task/session examples |

## 60-second tour

| Step | What to do in the app | Sarvam & engineering under the hood |
| --- | --- | --- |
| **1** | On **Sign In / Create Account**, register your name + preferred language (or click **Continue as Guest**) | `scrypt` password hashing + SHA-256 30-day session token (`auth.py`) |
| **2** | Open **Dashboard**, inspect real KPIs & charts, or click a **Try MUDICHIDU in 30 Seconds** card (e.g., *Tanglish: Job Applications*) | SQLite real-timestamp metrics + `Sarvam 105B` daily recommendation |
| **3** | In **AI Coach**, click **Understand my blocker** (or record voice via **Saaras v4**) | `Personal Memory` recall + `Sarvam 105B` evidence check + `Sarvam Prism` calibration |
| **4** | Answer the clarifying question (optionally dictate via **Dictate** or attach a PDF via **Document AI**), click **Prepare my fix**, then translate with **Mayura** or dub with **Content Studio** | `105B` + `Document AI` Markdown extraction + `Mayura` 900-char chunks + `Content Studio` voice cloning |
| **5** | Click **Approve & Save Plan**, open **My Tasks**, and click **I'm still stuck** on any task | **Token Factory (`gemma4`)** non-repetitive restart generation |
| **6** | Inside the **Five-Minute Restart Modal**, click **Hear step (Bulbul)**, start the 5:00 timer, and log whether you completed it or stalled again | `Bulbul v3` TTS + `recovery_attempts` outcome logging |
| **7** | Open **Action Hub** -> click **Review my week**; open **Chat Assistant** -> ask *"Schedule Focus block tomorrow 10:00 to 11:00"* | **Sarvam Cowork** Managed Agent + `Chat Assistant` conflict-checked SQLite execution |

## All screens explained

Every navigation item in MUDICHIDU maps to a live backend-backed view. Below is a detailed guide to all **15 screens and modals**.

---

### 0. Sign In / Create Account ([`Auth.jsx`](frontend/src/pages/Auth.jsx))

<p align="center">
  <img src="docs/auth.png" width="760" alt="MUDICHIDU Sign In and Create Account page with 1-click Guest Mode and scrypt security" />
</p>

- **Purpose**: Remembers your personal details (display name, email, preferred language, Bulbul voice speaker, theme shade) and keeps all your goals, tasks, schedules, memory notes, and blocker history intact across browsers and devices.
- **How it works**:
  - **Create Account**: Validates email format, hashes passwords server-side with `hashlib.scrypt` + per-user random salt, provisions an isolated `u_<hex>` workspace, initializes `user_settings`, and optionally migrates existing Guest tasks/goals/memory into your new account (`claim_guest`).
  - **Sign In**: Verifies credentials (`hmac.compare_digest`), restores your stored profile and workspace, and issues a 30-day SHA-256-hashed session token stored cleanly via Bearer auth.
  - **1-Click Continue as Guest**: Evaluators can enter immediately without registration and create/manage a locally isolated guest session (`X-Visitor-Id`), then sign up later without losing their work.

---

### 1. Overview Dashboard ([`Dashboard.jsx`](frontend/src/pages/Dashboard.jsx))

<p align="center">
  <img src="docs/dashboard.png" width="760" alt="MUDICHIDU Dashboard with KPIs, weekly chart, task donut, and AI recommendation" />
</p>

- **Purpose**: Gives you an instant, honest snapshot of your real execution state the moment you open MUDICHIDU.
- **What is on this screen**:
  - **Live KPI Cards**: *Active Goals*, *Completed Tasks*, *Pending Tasks*, *Overdue Tasks*, and *Consistency Score* (calculated dynamically from real completion ratios, recovery completions, and overdue penalties — never hardcoded).
  - **AI Daily Recommendation**: Uses `Sarvam 105B` over your current tasks, goals, and blockers to suggest one single high-impact focus for today without inventing statistics.
  - **Weekly Productivity Chart & Task Breakdown Donut**: Stacked 7-day bars (tasks completed, coaching analyses, 5-minute restarts) rendered strictly from SQLite timestamps alongside status breakdown bars.
  - **Suggested Next Action & Upcoming Deadlines**: Highlights the single highest-priority next task with 1-click **Quick Start Recovery** or navigation to **Deadline Rescue**.
  - **30-Second Interactive Samples**: Preloaded English, Tamil, and Tanglish scenarios so first-time users can test blocker diagnosis in one click.

---

### 2. AI Coach ([`Coach.jsx`](frontend/src/pages/Coach.jsx))

<p align="center">
  <img src="docs/coach.png" width="49%" alt="AI Coach blocker diagnosis showing quoted evidence, Prism probability, and editable action plan" />
  <img src="docs/voice-agent-dubbing.png" width="49%" alt="Action draft with Document AI, Mayura translation, Content Studio dubbing, and Voice Agent" />
</p>

- **Purpose**: The core follow-through engine that turns vague overwhelm into diagnosed understanding, an editable plan, and concrete unlocking work.
- **What is on this screen**:
  - **Multilingual Text & Voice Input**: Type in any of 12 supported languages (including Tamil & Tanglish) or click the **Saaras v4** microphone button to record speech directly from your browser (`Voice.jsx`).
  - **7 Structured Analysis Cards**:
    1. *Goal Understanding* & *Desired Outcome*
    2. *Blocker Diagnosis* (names `complexity`, `resource`, `knowledge`, `execution`, `decision`, or `unclear` and **quotes your exact words** as evidence — fabricated quotes are stripped server-side)
    3. *Why You're Stuck* & *Sarvam Prism Second Opinion* (displays independent classifier choice + percentage probability)
    4. *Personal Memory Recall* (surfaces past similar sessions and effective strategies before generating new steps)
    5. *Recommended Approach* tailored to your blocker type
    6. *Editable Action Plan* (add, edit, reorder, or remove steps before clicking **Approve & Save Plan** into My Tasks)
    7. *Your Next Step* & inline *Clarifying Question*
  - **Unlocking Draft Studio (`Resolve.jsx`)**: Answer the clarifying question (typing or via **Sarvam Dictate** for filler-free dictation), optionally attach a `.pdf`/`.png`/`.jpg` resume or document parsed by **Document AI**, and click **Prepare my fix** to generate a ready-to-use draft.
  - **Translate, Dub & Live Call**: Translate the entire report/draft into 11 Indian languages with **Mayura (`v1`)**, dub a voice/video message in your own voice with **Content Studio**, or talk live with the **Sarvam Voice Agent** (`VoiceCoach.jsx`), plus inspect **Sarvam AI Pipeline Trace** (`ms` per call).

---

### 3. Chat Assistant ([`ChatAssistant.jsx`](frontend/src/pages/ChatAssistant.jsx) & Quick Drawer)

<p align="center">
  <img src="docs/chat.png" width="760" alt="Chat Assistant executing task creation and tomorrow scheduling with Sarvam AI Pipeline Trace" />
</p>

- **Purpose**: One conversational command bar that both answers questions grounded in your real records and performs workspace actions on your behalf.
- **What is on this screen**:
  - **Full-Page View & Floating Drawer**: Available as a dedicated screen under Overview and via the persistent **Ask Assistant** button on every other screen.
  - **Real Workspace Action Execution**: Powered by `Sarvam 105B`, the assistant parses natural-language commands (with local timezone awareness for *"today"* / *"tomorrow"*) into verified backend mutations:
    - `create_task` (with priority, deadline, reminder)
    - `complete_task` (matches task by ID or title)
    - `create_goal` (with target date and milestones)
    - `schedule_block` (enforces `409` time-overlap checks and safely reports conflicts instead of double-booking)
    - `set_reminder` & `save_memory` (`worked`, `failed`, `preference`, `note`)
  - **Action Receipts & Quick Navigation**: Shows green/amber badges for every executed action with deep-link buttons to jump straight to the created task, goal, or schedule block, plus clickable suggested follow-ups and **Sarvam AI Pipeline Trace**.

---

### 4. My Goals ([`Goals.jsx`](frontend/src/pages/Goals.jsx))

<p align="center">
  <img src="docs/goals.png" width="760" alt="My Goals screen showing target dates, priority badges, progress bars, and AI milestone checklists" />
</p>

- **Purpose**: Connects long-term ambitions to trackable milestones and concrete daily tasks.
- **What is on this screen**:
  - **Create & Track Goals**: Set title, description, category, target date, priority (`Low`, `Medium`, `High`, `Urgent`), and status (`Active`, `At Risk`, `Completed`).
  - **AI Milestone Generator**: Click to ask `Sarvam 105B` (`plan_goal`) to decompose any goal into 4–6 sequential milestones plus an immediate first task.
  - **Interactive Progress Calculation**: Check off milestones manually or add custom milestones; completion percentage recalculates automatically.
  - **Milestone-to-Task Conversion**: One click converts any milestone directly into a tracked item in **My Tasks**.

---

### 5. My Tasks & Smart Recovery Loop ([`Tasks.jsx`](frontend/src/pages/Tasks.jsx) & [`FiveMinuteRestartModal.jsx`](frontend/src/components/FiveMinuteRestartModal.jsx))

<p align="center">
  <img src="docs/restart.png" width="520" alt="Five-Minute Restart Modal with 5:00 circular countdown, Bulbul TTS audio, and recovery outcome tracking" />
</p>

- **Purpose**: Manages day-to-day execution and houses MUDICHIDU's signature **"I'm still stuck"** Smart Recovery Loop.
- **What is on these screens**:
  - **Task Lifecycle & Metadata**: Create, filter, edit, or delete tasks; switch statuses (`Pending`, `In Progress`, `Completed`); assign priorities and due deadlines.
  - **"I'm Still Stuck" Smart Recovery Loop**:
    1. Click **I'm still stuck** on any task.
    2. `Sarvam 105B` reads your task context, prior attempts (`task.history`), and Personal Memory to ask **one specific, non-judgmental question** about what blocked you this time.
    3. Submit your answer (or speak it). **Token Factory (`gemma4`)** compares your new blocker against earlier blockers (`same_blocker`), switches to a **different approach**, breaks the task into 2–4 smaller steps, and creates one concrete **5-minute restart micro-action**.
  - **Five-Minute Restart Modal (`FiveMinuteRestartModal.jsx`)**: Launches immediately with an animated **5:00 circular countdown** (Start / Pause / Reset), a **Hear step (Bulbul)** button to listen to encouragement/instructions aloud, and explicit completion tracking (**I finished this 5-min step!** vs **Still stuck — try another angle**).

---

### 6. Action Hub ([`ActionHub.jsx`](frontend/src/pages/ActionHub.jsx) & [`WeeklyReview.jsx`](frontend/src/components/WeeklyReview.jsx))

<p align="center">
  <img src="docs/action-hub.png" width="49%" alt="Action Hub showing Next Recommended Action, status cards, and Today's queue" />
  <img src="docs/cowork-review.png" width="49%" alt="Sarvam Cowork Managed Agent running autonomous weekly review inside Action Hub" />
</p>

- **Purpose**: An execution cockpit designed to eliminate choice overload when staring at a long task list.
- **What is on this screen**:
  - **Next Recommended Action**: Automatically ranks your open tasks by `(overdue -> Urgent/High priority -> age)` and elevates ONE top action with immediate **Start**, **Complete**, or **I'm still stuck** controls.
  - **Bucket Overview & Today's Queue**: Live counters for *Pending*, *In Progress*, *Overdue*, and *Completed*, alongside Today's top 5 actions and stalled tasks that already triggered recovery attempts.
  - **Sarvam Cowork Weekly Review**: Triggers the `mudichidu-weekly-review` Managed Agent (`review.py`) to inspect up to 30 of your real stored tasks and stream a grounded summary of completions, recurring blockers, and three under-10-minute actions for next week.

---

### 7. Smart Scheduler ([`Scheduler.jsx`](frontend/src/pages/Scheduler.jsx))

- **Purpose**: Turns unscheduled intentions into realistic, conflict-free time blocks across your day and week.
- **What is on this screen**:
  - **Daily & Weekly Views**: Toggle between focused single-day timelines and a Monday–Sunday 7-day grid.
  - **Server-Enforced Conflict Detection**: Attempting to schedule overlapping hours returns `HTTP 409` with the exact conflicting block title and time range (`_check_conflict` in `schedule.py`) — prevents accidental double-booking. Includes a smart next-free-slot helper on the frontend.
  - **AI Task Ordering (`recommendSchedule`)**: Uses `Sarvam 105B` to rank open tasks by urgency, deadlines, and effort with a clear rationale, letting you place recommended tasks into free slots.

---

### 8. Smart Reminders ([`Reminders.jsx`](frontend/src/pages/Reminders.jsx))

<p align="center">
  <img src="docs/reminders.png" width="760" alt="Smart Reminders showing overdue items, quick snooze presets, and unreminded suggestions" />
</p>

- **Purpose**: Keeps time-sensitive commitments visible without nagging you blindly.
- **What is on this screen**:
  - **Overdue & Upcoming Groups**: Separates overdue reminders from scheduled upcoming reminders with real timestamps.
  - **One-Click Snooze Presets**: Reschedule any reminder with `+10m`, `+1h`, or `Tomorrow 9 AM`, or pick a custom date/time.
  - **Browser Notification Controls & Honest Disclosure**: Enables in-tab Web Notifications API alerts (`window.Notification`) when granted, while clearly informing users that closed-tab background alerts require a VAPID Web Push setup.
  - **Suggested Unreminded Tasks**: Flags pending tasks (especially High/Urgent ones) that do not yet have a reminder attached.

---

### 9. Personal Memory ([`Memory.jsx`](frontend/src/pages/Memory.jsx))

- **Purpose**: Turns past struggles and wins into active intelligence rather than letting lessons evaporate.
- **What is on this screen**:
  - **Categorized Memory Store**: View, add, or delete structured entries tagged as **What Worked (`worked`)**, **What Failed (`failed`)**, **Preferences (`preference`)**, or **Coaching Notes (`note`)**.
  - **Smart Recall Engine (`history.recall`)**: Combines word stemming (`-ing`, `-ed`, `-es`, `-s`, `-ly`) and character trigrams with similarity thresholds so AI Coach and Smart Recovery automatically retrieve relevant past goals, completed steps, and failed approaches whenever you submit a new goal (can be toggled on/off in Settings).

---

### 10. Blocker History ([`History.jsx`](frontend/src/pages/History.jsx))

- **Purpose**: Gives you a transparent audit trail of every session where MUDICHIDU analyzed why you felt stuck.
- **What is on this screen**:
  - **Filter by Blocker Type**: Filter history across `complexity`, `resource`, `knowledge`, `execution`, `decision`, or `unclear`.
  - **Dual-Model Evidence**: Displays the goal you entered, desired outcome, `Sarvam 105B` diagnosis reason, and **Sarvam Prism** independent probability badge (`e.g. Prism: complexity 84%`), plus per-item or full-history deletion.

---

### 11. Progress & Insights ([`Insights.jsx`](frontend/src/pages/Insights.jsx))

<p align="center">
  <img src="docs/insights.png" width="760" alt="Progress & Insights showing 14-day trend chart, blocker distribution, effective strategies, and evidence-gated patterns" />
</p>

- **Purpose**: Reveals long-term execution trends and procrastination habits using verified data rather than guesswork.
- **What is on this screen**:
  - **14-Day Activity & Completion Trend**: Compares tasks created, tasks completed, and coaching analyses per day over the last two weeks.
  - **Recovery & Goal Rates**: Tracks *Task Completion Rate*, *Goal Completion Rate*, and *5-Minute Restart Success Rate* (computed strictly from decided recovery attempts).
  - **Common Blockers & Effective Strategies**: Ranks your most frequent blocker types and lists strategies validated by completed 5-minute restarts or Personal Memory entries.
  - **Evidence-Gated Pattern Detection**: Checks 7 concrete behavioural patterns (`postponing_difficult`, `stuck_on_complex`, `decision_paralysis`, `resource_blockers`, `missing_deadlines`, `stalled_after_attempts`, `simplified_progress`) — **withholds pattern cards entirely until at least 3 real data signals exist**, and cites exact task/session titles as proof.

---

### 12. Email Assistant ([`EmailAssistant.jsx`](frontend/src/pages/EmailAssistant.jsx))

<p align="center">
  <img src="docs/email.png" width="760" alt="Email Assistant generating editable follow-up drafts with Mayura translation and status tracking" />
</p>

- **Purpose**: Unblocks tasks stalled on awkward outreach (emailing a mentor, recruiter, teammate, or client) without taking control away from you.
- **What is on this screen**:
  - **Context-Aware Draft Composer**: Enter recipient/context, tone (`Professional`, `Warm`, `Concise`, `Follow-up`), and goal/request; `Sarvam 105B` writes an editable Subject + Body + Follow-up tip using `[brackets]` for missing specifics.
  - **Mayura Translation & Safe Actions**: Translate drafts into any of the 12 languages, edit text freely, save to history, mark as `Approved`, and copy to your clipboard. **Strictly never sends emails automatically.**

---

### 13. Deadline Rescue Mode ([`DeadlineRescue.jsx`](frontend/src/pages/DeadlineRescue.jsx))

- **Purpose**: Emergency scope triage when an important deadline is hours away and panic sets in.
- **What is on this screen**:
  - **Reality-Checked Feasibility**: Enter your deadline, remaining work, and realistic `available_hours`. `Sarvam 105B` (`RESCUE_SYS`) refuses to give false optimism — if time is genuinely insufficient, it sets `feasible: false` and explains what must be cut or renegotiated.
  - **Triage Output**: Lists up to 5 **Critical Steps**, explicit items to **Postpone or Drop**, a **Time Budget Note**, and one 10–15 minute **Immediate Action** you can import straight into **My Tasks** or launch in the 5-minute restart timer.

---

### 14. Settings ([`Settings.jsx`](frontend/src/pages/Settings.jsx))

- **Purpose**: Full user control over account identity, language, voice preferences, theme, memory recall, and data portability.
- **What is on this screen**:
  - **Account & Profile Card**: Shows signed-in name, email, remembered language, isolated `u_*` workspace ID, and **Sign Out** (or **Sign In / Create Account** buttons when in Guest Mode). Saving display name or preferred language syncs both `user_settings` and your `users` profile (`PATCH /api/auth/profile`).
  - **Language, Voice & Theme Controls**: Choose default coaching language (12 options), preferred **Bulbul v3** speaker (8 voices), and background shade (`Warm Ivory #F8F0E0`, `Soft Sand #F2E7D3`, `Linen Cream #FCF7EC`).
  - **Privacy & Workspace Portability**: Toggle Personal Memory recall, export your entire workspace cleanly as JSON (`GET /api/settings/export`), or selectively clear Blocker History, Memory notes, or reset the workspace.

## How MUDICHIDU uses all 11 Sarvam AI products

MUDICHIDU's orchestrator routes each task to the Sarvam service best suited for it, recording server-side timing (`SarvamTrace`) on AI Coach and Chat Assistant responses.

```mermaid
flowchart TB
    U([User]) -->|Email login or 1-click Guest| AUTH[Scrypt Auth + Isolated Workspace]
    U -->|English / Tamil / Tanglish text| LLM[Sarvam 105B]
    U -->|Voice question| SA[Saaras v4<br/>Code-Mix STT] --> LLM
    U -->|Spoken note| DIC[Sarvam Dictate<br/>Clean Text] --> LLM
    U -->|Resume PDF / image| DOC[Document AI<br/>Markdown Extract] --> LLM
    LLM --> PR[Sarvam Prism<br/>Blocker Probability]
    MEM[(Personal Memory<br/>Stemmed + Trigram Recall)] --> LLM
    LLM -->|Verified quotes + plan| RES[UI Cards & SQLite]
    U -->|Tap 'I am still stuck'| GEM[Token Factory<br/>Gemma 4]
    GEM -->|5-min step| BUL[Bulbul v3<br/>Spoken Guidance]
    RES -->|Translate report/email| MAY[Mayura v1<br/>12 Languages]
    RES -->|Voice-clone dub| DUB[Content Studio<br/>Audio/Video Dub]
    U -->|Live spoken session| VA[Voice Agents<br/>Key-Safe Proxy]
    U -->|Weekly task audit| CW[Cowork Agent<br/>Streaming Review]
```

### Feature-by-service matrix (11 / 11 active in app)

| Screen / Flow | 105B | Gemma 4 | Prism | Saaras | Bulbul | Dictate | Mayura | Doc AI | Dubbing | Voice Agent | Cowork |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| AI Coach Diagnosis & Plan | ✓ | | ✓ | ✓ | | | ✓ | | | | |
| Clarifying Unlock Studio | ✓ | | | | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | |
| Chat Assistant (Action Runner) | ✓ | | | | | | | | | | |
| Smart Recovery & 5-Min Restart | ✓ *(fallback)* | ✓ | | | ✓ | | | | | | |
| Dashboard Daily Recommendation | ✓ | | | | | | | | | | |
| My Goals Milestone Planner | ✓ | | | | | | | | | | |
| Action Hub Weekly Review | | | | | | | | | | | ✓ |
| Smart Scheduler Ordering | ✓ | | | | | | | | | | |
| Email Assistant | ✓ | | | | | | ✓ | | | | |
| Deadline Rescue | ✓ | | | | | | | | | | |

### What makes Sarvam distinctive for procrastination

- **Tanglish & code-mix native fluency (`saaras:v4`, `sarvam-105b`, `mayura:v1`)**: Procrastinators rarely write emotional blockers in textbook English. Accepting *"naalaikku pannalam nu daily postpone panren"* in voice or text captures the real friction instead of forcing translation first.
- **Calibrated classification (`sarvam-prism`)**: Instead of relying solely on free-form LLM labels, Decisions API returns exact per-blocker probabilities (`complexity`, `resource`, `knowledge`, `execution`, `decision`, `unclear`), stored alongside sessions in Blocker History.
- **Multi-model specialization (`Token Factory gemma4`)**: Pairing `sarvam-105b` (deep diagnosis & structured planning) with `gemma4` (fresh, non-repetitive 5-minute restarts) prevents the recovery loop from sounding like broken-record advice.
- **True multimodal voice + docs (`Dictate`, `Bulbul v3`, `Document AI`, `Content Studio`, `Voice Agents`, `Cowork`)**: One unified Sarvam key powers spoken calls, filler-free dictation, PDF resume grounding, voice-cloned dubbing, and weekly agent reviews.

### Engineering lessons learned building on Sarvam

| Challenge encountered | How MUDICHIDU solves it in code |
| --- | --- |
| AI can hallucinate quotes when attributing user friction | Server checks `result.friction.evidence.lower() in combined.lower()` and strips any unquoted string ([`sarvam.py`](backend/app/services/sarvam.py)) |
| LLMs can stall or return malformed JSON on complex prompts | `ask()` automatically retries once on HTTP `502` / parse failure and strips surrounding code fences around `{...}` |
| Recovery loops risk breaking if Token Factory `gemma4` is unavailable | `recover()` transparently falls back to `sarvam-105b` and records which model ran in `trace` ([`recovery.py`](backend/app/routes/recovery.py)) |
| `mayura:v1` enforces character limits on long action plans/emails | `chunks()` splits on newline/word boundaries `<= 900` chars before stitching the translated output ([`voice.py`](backend/app/routes/voice.py)) |
| `sarvamai` dubbing `.start()` can reply with `{'task_submitted': True}` without `job_id` | Explicitly catches SDK `ValidationError` for that pattern and polls `get_live_status` + `get_export_status` until a playable media URL exists ([`dub.py`](backend/app/routes/dub.py)) |
| Browser Voice Agent SDK must never hold raw Sarvam API keys | `/api/sarvam/{path:path}` validates `org_id` & `workspace_id` in the path (blocking `..` traversal) and injects `X-API-Key` server-side ([`coach.py`](backend/app/routes/coach.py)) |

## Trust, safety and reliability

- **Evidence before insights**: Procrastination patterns in `insights.py` remain locked until `total_signals >= 3` (`insufficient_data: true`), and every pattern cites exact task or session titles.
- **Honest deadline rescue**: `DeadlineRescue` evaluates real available hours and never promises an unrealistic timeline (`feasible: false`).
- **Human-in-the-loop outreach**: Neither Chat Assistant, Resolve Drafts, nor Email Assistant ever auto-sends emails or external messages.
- **Password & session security**: Passwords hashed via `hashlib.scrypt` with per-user 16-byte random salt (`secrets.token_hex(16)`), verified with `hmac.compare_digest`, with SHA-256 hashed 30-day session tokens in `auth_sessions`.
- **Workspace isolation & rate limiting**: All 10 user-scoped tables partition by `visitor_id` (`u_<hex>` for signed-in users, validated `X-Visitor-Id` / cookie for guests). Sliding-window rate limiting caps AI/voice routes at `45/min` and general CRUD at `240/min` per caller ([`security.py`](backend/app/security.py)).
- **Non-destructive migrations**: Legacy `mudichidu.db` rows are preserved automatically across startup via `ensure_schema(con)` (`test_legacy_db_migration_preserves_data`).

## System architecture

```mermaid
flowchart LR
  subgraph Client["React 19 + Vite Frontend"]
    UI["15 Views + Auth + Ask Assistant Drawer<br/>Bearer Token + X-Visitor-Id"]
  end
  subgraph Server["FastAPI Backend (backend/app/)"]
    SEC["security.py<br/>Bearer Auth + Visitor Isolation + Rate Limiter"]
    RT["18 Route Modules<br/>auth, goals, chat, tasks, recovery, schedule, rescue, insights..."]
    DB[("SQLite (db.py)<br/>users, auth_sessions, goals, milestones, tasks,<br/>sessions, recovery_attempts, memory_items,<br/>schedule_blocks, email_drafts, chat_messages, user_settings")]
    SV["Sarvam Layer<br/>sarvam.py · prism.py · dub.py · document.py · coach.py · review.py"]
  end
  UI <-->|HTTPS JSON / Audio| SEC --> RT
  RT <--> DB
  RT <--> SV <--> SARVAM[[Sarvam AI Platform]]
```

```text
mudichidu-app/
├── backend/
│   ├── app/
│   │   ├── main.py                # FastAPI app, CORS, rate limiter, 18 mounted routers
│   │   ├── config.py              # Reads backend/.env (SARVAM_API_KEY, models)
│   │   ├── db.py                  # Centralized SQLite helper & non-destructive migrations
│   │   ├── security.py            # Bearer session auth, visitor isolation, rate limiting
│   │   ├── schemas/goal.py        # Strict Pydantic request/response schemas
│   │   ├── services/
│   │   │   ├── sarvam.py          # Sarvam 105B client, evidence verification, chat/rescue/plan prompts
│   │   │   └── prism.py           # Sarvam Prism classifier (/v2/systemone)
│   │   └── routes/                # auth, chat, coach, dashboard, document, dub, email_assistant,
│   │                              # goals, goals_crud, history, insights, memory, recovery,
│   │                              # rescue, review, schedule, settings, tasks, voice
│   └── tests/                     # 26 automated tests + 1 gated live test
├── frontend/
│   └── src/
│       ├── api.js                 # Auth storage, Bearer/Visitor headers, typed API calls
│       ├── App.jsx                # Auth gate, collapsible sidebar, topbar stack status, quick chat
│       ├── index.css              # Warm Ivory (#f8f0e0) & Bold Espresso (#171310) design system
│       ├── components/            # ChatPanel, FiveMinuteRestartModal, DubMessage, VoiceCoach, DocumentUpload, ...
│       └── pages/                 # Auth, Dashboard, Coach, ChatAssistant, Goals, Tasks, ActionHub,
│                                  # Scheduler, Reminders, Memory, History, Insights, EmailAssistant, DeadlineRescue, Settings
└── docs/                          # Logo + 12 verified app screenshots
```

## API reference

| Area | Endpoints |
| --- | --- |
| **Auth & Profile** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `PATCH /api/auth/profile` |
| **System** | `GET /health`, `GET /api/system/capabilities` |
| **Dashboard & Insights** | `GET /api/dashboard`, `POST /api/dashboard/recommendation`, `GET /api/insights` |
| **AI Coach & Unlock** | `POST /api/goals/analyze`, `POST /api/goals/resolve`, `POST /api/review` *(Cowork)* |
| **Chat Assistant** | `GET /api/chat`, `POST /api/chat`, `DELETE /api/chat` |
| **Voice, Translate, Docs, Dub & Live Call** | `POST /api/voice/transcribe`, `/dictate`, `/speak`, `/translate`, `POST /api/document/read`, `POST /api/dub`, `GET /api/dub/{job_id}`, `GET /api/coach/config`, `GET/POST /api/sarvam/{path}` |
| **Goals & Milestones** | `GET/POST /api/goals-manage`, `PATCH/DELETE /api/goals-manage/{id}`, `POST /api/goals-manage/{id}/generate-plan`, milestones CRUD + `to-task` |
| **Tasks & Recovery Loop** | `GET/POST /api/tasks`, `PATCH/DELETE /api/tasks/{id}`, `POST /api/tasks/{id}/stuck`, `POST /api/tasks/{id}/recover`, `GET /api/recovery/attempts`, `POST /api/recovery/attempts/{id}/outcome` |
| **Scheduler & Rescue** | `GET/POST /api/schedule`, `PATCH/DELETE /api/schedule/{id}`, `POST /api/schedule/recommend`, `POST /api/rescue/analyze`, `POST /api/rescue/apply` |
| **Memory, History, Email & Settings** | `/api/memory` (`GET/POST/DELETE`), `/api/history` (`GET/DELETE`), `/api/email/draft`, `/api/email/drafts`, `GET/PATCH /api/settings`, `GET /api/settings/export`, `DELETE /api/settings/data` |

## Run locally

You need **Python 3.10+**, **Node 20+**, and a Sarvam AI API key from [indus.sarvam.ai/key-management](https://indus.sarvam.ai/key-management).

### Windows (CMD)

```cmd
git clone https://github.com/SuganthiGanesan/Muduchidu.git
cd Muduchidu
```

Double-click `start-windows.bat` after adding `SARVAM_API_KEY` inside `backend\.env`, or run two Command Prompt windows:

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

| Variable | Required | Enables |
| --- | --- | --- |
| `SARVAM_API_KEY` | Yes | `Sarvam 105B`, `Gemma 4`, `Prism`, `Saaras`, `Bulbul`, `Dictate`, `Mayura`, `Document AI`, `Content Studio`, `Cowork` |
| `SARVAM_AGENT_API_KEY`, `SARVAM_AGENT_ORG_ID`, `SARVAM_AGENT_WORKSPACE_ID`, `SARVAM_AGENT_APP_ID` | Optional | Live **Sarvam Voice Agent** coaching call inside AI Coach |
| `SARVAM_COWORK_AGENT_ID` | Optional | Reuses an existing Cowork agent ID (auto-created and saved to `.cowork_agent` on first review if omitted) |
| `ALLOWED_ORIGINS` | Optional | Comma-separated CORS origins for split frontend/backend deployments (defaults to `*`) |

## Verification & tests

```cmd
cd backend && .venv\Scripts\python.exe -m pytest -v
:: 26 passed, 1 skipped (test_api.py::test_live_endpoint skipped unless RUN_LIVE=1)

cd frontend && npm run build
:: Production Vite bundle check (2,305 modules)
```

## Data and limits

- **Local persistence**: Workspace data is stored in local SQLite (`backend/mudichidu.db`) scoped per authenticated user (`u_*`) or browser guest ID (`X-Visitor-Id`).
- **Notifications**: Browser notifications trigger while the app tab is open; background OS notifications when the browser is closed require an external Web Push VAPID server.
- **Calendar & Email**: Smart Scheduler manages internal time blocks with server-side conflict detection; Email Assistant drafts, translates, and saves copyable text — external two-way Google/Outlook calendar sync and automatic SMTP sending are intentionally omitted without provider OAuth credentials.
- **Human-made sample starters**: The 30-second starter scenarios are illustrative prompts; real scores and insights come solely from tasks, sessions, and recovery attempts you create.

<p align="center">
  Built with React 19, Vite 6, Tailwind CSS 4, Lucide Icons, FastAPI, Pydantic, httpx, SQLite, and <a href="https://www.sarvam.ai/">Sarvam AI</a><br/>
  Built by <a href="https://github.com/SuganthiGanesan">Suganthi Ganesan</a> for the Sarvam AI Year-End Hackathon
</p>
