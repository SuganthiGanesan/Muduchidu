import { useEffect, useState } from "react";
import { ArrowUpRight, BrainCircuit, Sparkles, WandSparkles } from "lucide-react";
import { analyzeGoal, BULBUL_SPEAKERS, LANGUAGES, normalizeSpeaker, updateSettings } from "../api";
import { Mic } from "../components/Voice";
import Result from "../components/Result";
import VoiceCoach from "../components/VoiceCoach";

export const SAMPLE_SCENARIOS = [
  {
    label: "Tanglish: Job Applications",
    goal: "Daily 5 AI jobs apply pannanum, but I keep delaying my resume update",
    struggle: "Opening the full resume feels overwhelming so I end up switching tabs",
    language: "English",
  },
  {
    label: "Overdue Email Paralysis",
    goal: "I need to email my project mentor about missing Friday's deadline",
    struggle: "I feel awkward explaining the delay and don't know how to word it",
    language: "English",
  },
  {
    label: "Learn Python Consistency",
    goal: "Learn Python for backend development, keep quitting after day 2",
    struggle: "Tutorials are 8 hours long and I get lost setting up my environment",
    language: "English",
  },
];

export default function Coach({ settings, onSettingsUpdated, onStartRestart, onNavigate, sampleGoal, onClearSample }) {
  const [goal, setGoal] = useState("");
  const [struggle, setStruggle] = useState("");
  const [language, setLanguage] = useState(settings?.preferred_language || "English");
  const [voiceSpeaker, setVoiceSpeaker] = useState(normalizeSpeaker(settings?.voice_speaker));
  const [voiceSaving, setVoiceSaving] = useState(false);
  const [state, setState] = useState({ status: "idle" });
  const loading = state.status === "loading";

  useEffect(() => {
    if (settings?.preferred_language && !sampleGoal) {
      setLanguage(settings.preferred_language);
    }
  }, [settings?.preferred_language, sampleGoal]);

  useEffect(() => {
    if (settings?.voice_speaker) {
      setVoiceSpeaker(normalizeSpeaker(settings.voice_speaker));
    }
  }, [settings?.voice_speaker]);

  async function handleVoiceChange(nextSpeaker) {
    const normalized = normalizeSpeaker(nextSpeaker);
    setVoiceSpeaker(normalized);
    if (onSettingsUpdated) {
      onSettingsUpdated((prev) => ({ ...(prev || {}), voice_speaker: normalized }));
    }
    setVoiceSaving(true);
    try {
      const updated = await updateSettings({ voice_speaker: normalized });
      if (onSettingsUpdated) onSettingsUpdated(updated);
    } catch {
      // Keep local selection active for immediate playback even if backend save is transiently unavailable.
    } finally {
      setVoiceSaving(false);
    }
  }

  useEffect(() => {
    if (!sampleGoal) return;
    setGoal(sampleGoal.goal || "");
    setStruggle(sampleGoal.struggle || "");
    if (sampleGoal.language) setLanguage(sampleGoal.language);
    if (onClearSample) onClearSample();
  }, [sampleGoal, onClearSample]);

  async function submit(goalText = goal, struggleText = struggle, lang = language) {
    setState({ status: "loading" });
    try {
      const data = await analyzeGoal(goalText, lang, struggleText);
      setState({ status: "success", data, goal: goalText, language: lang });
    } catch (e) {
      setState({ status: "error", error: e.message });
    }
  }

  function applySample(sample) {
    setGoal(sample.goal);
    setStruggle(sample.struggle);
    setLanguage(sample.language);
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> SARVAM-POWERED FOLLOW-THROUGH AGENT
          </p>
          <h1 className="page-title">
            Let&apos;s get you <span style={{ color: "var(--orange)" }}>unstuck.</span>
          </h1>
          <p className="page-subtitle">
            Share a goal or task you&apos;ve been avoiding. MUDICHIDU checks your past blocker history, diagnoses why you&apos;re stuck, and crafts an editable action plan.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="lg:col-span-2 panel space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="pixel">START WITH WHAT&apos;S STUCK</p>
              <p className="text-xs text-[var(--muted)] mt-0.5">
                Type, speak, or pick a 1-click sample scenario below.
              </p>
            </div>
            <div className="stat-icon">
              <BrainCircuit size={17} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-[var(--muted)]">Try a sample:</span>
            {SAMPLE_SCENARIOS.map((s) => (
              <button
                key={s.label}
                type="button"
                className="btn btn-secondary btn-sm !min-h-7 !text-[11px]"
                onClick={() => applySample(s)}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div>
            <label htmlFor="goal" className="field-label">
              GOAL OR TASK YOU&apos;VE BEEN PUTTING OFF
            </label>
            <textarea
              id="goal"
              aria-label="Your goal or unfinished task"
              className="field min-h-28"
              maxLength={2000}
              placeholder="Example: Daily 5 jobs apply pannanum, or Finish my portfolio case study..."
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="struggle" className="field-label">
              WHAT ARE YOU STRUGGLING WITH? (OPTIONAL)
            </label>
            <textarea
              id="struggle"
              aria-label="What are you struggling with"
              className="field min-h-20"
              maxLength={2000}
              placeholder="Example: I don't know which companies match my skills, or the task feels overwhelming..."
              value={struggle}
              onChange={(e) => setStruggle(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <Mic onText={(t) => setGoal((old) => `${old} ${t}`.trim())} label="Voice input (Saaras)" />
              <label className="w-40">
                <span className="field-label">REPLY LANGUAGE</span>
                <select className="field !py-2 text-xs" value={language} onChange={(e) => setLanguage(e.target.value)}>
                  {LANGUAGES.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </label>
              <label className="w-48">
                <span className="field-label">
                  COACH VOICE {voiceSaving ? "(SAVING...)" : ""}
                </span>
                <select
                  aria-label="Coach voice"
                  className="field !py-2 text-xs"
                  value={voiceSpeaker}
                  onChange={(e) => handleVoiceChange(e.target.value)}
                >
                  {BULBUL_SPEAKERS.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </label>
            </div>

            <button className="btn" disabled={loading || goal.trim().length < 3} onClick={() => submit()}>
              {loading ? (
                "Diagnosing blocker..."
              ) : (
                <>
                  <Sparkles size={15} /> Understand my blocker <ArrowUpRight size={15} />
                </>
              )}
            </button>
          </div>

          {state.status === "error" && (
            <p role="alert" className="error-text">
              {state.error}
            </p>
          )}
        </section>

        <aside className="panel flex flex-col justify-between space-y-5">
          <div>
            <div className="w-12 h-12 rounded-2xl bg-orange-500/10 border border-orange-400/30 text-orange-700 grid place-items-center mb-4">
              <WandSparkles size={22} />
            </div>
            <p className="pixel !text-orange-700">UNDERSTAND · REMEMBER · RESOLVE</p>
            <h2 className="mt-2 text-lg font-extrabold text-[var(--text)] leading-snug">
              Clarity first. Momentum next.
            </h2>
            <p className="mt-2 text-xs leading-6 text-[var(--muted)]">
              Powered by Sarvam 105B, Sarvam Prism second-opinion blocker classification, Saaras speech-to-text, Bulbul voice output, Mayura translation, Document AI, Content Studio, and Voice Agents.
            </p>
          </div>

          <div className="space-y-2.5 border-t border-[var(--line)] pt-4 text-xs text-[var(--text-soft)]">
            <div className="flex items-center gap-2.5">
              <span className="badge badge-orange">01</span> Diagnose the real blocker &amp; evidence
            </div>
            <div className="flex items-center gap-2.5">
              <span className="badge badge-orange">02</span> Recall what worked or stalled before
            </div>
            <div className="flex items-center gap-2.5">
              <span className="badge badge-orange">03</span> Edit plan, save tasks, or 5-min restart
            </div>
          </div>
        </aside>
      </div>

      {state.status === "success" && (
        <Result
          key={state.data.goal_title + state.goal}
          data={state.data}
          goal={state.goal}
          language={state.language}
          speaker={voiceSpeaker}
          onStartRestart={onStartRestart}
          onNavigate={onNavigate}
        />
      )}

      <VoiceCoach
        settings={settings}
        voiceSpeaker={voiceSpeaker}
        onVoiceChange={handleVoiceChange}
        voiceSaving={voiceSaving}
      />
    </div>
  );
}
