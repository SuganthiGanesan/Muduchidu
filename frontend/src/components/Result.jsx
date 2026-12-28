import { useEffect, useState } from "react";
import {
  Brain, CheckCircle2, CircleHelp, ClipboardList, Compass,
  Lightbulb, Play, Plus, Save, Sparkles, Target, Trash2,
} from "lucide-react";
import { createGoal, createTask, LANGUAGES, translateText } from "../api";
import SarvamTrace from "./SarvamTrace";
import { Speak } from "./Voice";
import Resolve from "./Resolve";

export default function Result({ data, goal, language, speaker, onStartRestart, onNavigate }) {
  const [viewData, setViewData] = useState(data);
  const [speechLanguage, setSpeechLanguage] = useState(language);
  const [steps, setSteps] = useState(() => data.required_actions || []);
  const [newStep, setNewStep] = useState("");
  const [saveMsg, setSaveMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    setSpeechLanguage(language);
  }, [language]);

  async function translateAnalysis(targetLang) {
    setTranslating(true);
    setSaveMsg("");
    try {
      const payload = [
        viewData.goal_title,
        viewData.goal_description,
        viewData.desired_outcome,
        viewData.friction.reason,
        viewData.friction.question,
        viewData.recommended_approach || "",
        ...steps,
      ].join("\n|||\n");
      const res = await translateText(payload, targetLang);
      const parts = res.text.split("|||").map((p) => p.trim());
      if (parts.length >= 6) {
        setViewData({
          ...viewData,
          goal_title: parts[0] || viewData.goal_title,
          goal_description: parts[1] || viewData.goal_description,
          desired_outcome: parts[2] || viewData.desired_outcome,
          friction: {
            ...viewData.friction,
            reason: parts[3] || viewData.friction.reason,
            question: parts[4] || viewData.friction.question,
          },
          recommended_approach: parts[5] || viewData.recommended_approach,
        });
        if (parts.length > 6) setSteps(parts.slice(6).filter(Boolean));
      }
      setSpeechLanguage(targetLang);
      setSaveMsg(`Translated analysis into ${targetLang} via Mayura.`);
    } catch (e) {
      setSaveMsg(e.message);
    }
    setTranslating(false);
  }

  function updateStep(index, value) {
    setSteps((prev) => prev.map((s, i) => (i === index ? value : s)));
  }

  function removeStep(index) {
    setSteps((prev) => prev.filter((_, i) => i !== index));
  }

  function addStep() {
    if (!newStep.trim()) return;
    setSteps((prev) => [...prev, newStep.trim()]);
    setNewStep("");
  }

  async function savePlanToGoalsAndTasks() {
    setSaving(true);
    setSaveMsg("");
    try {
      const cleanSteps = steps.map((s) => s.trim()).filter(Boolean);
      const goalRes = await createGoal({
        title: viewData.goal_title,
        description: viewData.goal_description,
        desired_outcome: viewData.desired_outcome,
        priority: "High",
        milestones: cleanSteps,
      });
      if (cleanSteps[0]) {
        await createTask({
          title: cleanSteps[0].slice(0, 200),
          notes: `Goal: ${viewData.goal_title}\nBlocker: ${viewData.friction.type} — ${viewData.friction.reason}`,
          context: goal,
          goal_id: goalRes.id,
          priority: "High",
        });
      }
      setSaveMsg("Approved & saved to My Goals (with milestones) and My Tasks.");
    } catch (e) {
      setSaveMsg(e.message);
    }
    setSaving(false);
  }

  return (
    <section className="mt-7 space-y-4" aria-live="polite">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <span className="eyebrow !mb-0">
          <span className="eyebrow-dot" /> AI FOLLOW-THROUGH ANALYSIS
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Translate full analysis"
            className="field !w-auto !py-1.5 text-xs"
            value=""
            disabled={translating}
            onChange={(e) => translateAnalysis(e.target.value)}
          >
            <option value="" disabled>
              {translating ? "Translating..." : "Translate analysis (Mayura)..."}
            </option>
            {LANGUAGES.filter((l) => l !== "Tanglish").map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          {onNavigate && (
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate("goals")}>
              View My Goals
            </button>
          )}
        </div>
      </div>

      <SarvamTrace trace={viewData.trace} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 1. Goal Understanding */}
        <div className="card space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="stat-icon">
              <Sparkles size={16} />
            </div>
            <div>
              <p className="pixel">GOAL UNDERSTANDING</p>
              <h2 className="section-title">{viewData.goal_title}</h2>
            </div>
          </div>
          <p className="text-sm leading-6 text-[var(--text-soft)] pt-1">{viewData.goal_description}</p>
        </div>

        {/* 2. Desired Outcome */}
        <div className="card space-y-2 !border-emerald-300 bg-emerald-50/50">
          <div className="flex items-center gap-2.5">
            <div className="stat-icon !text-emerald-700 !bg-emerald-100">
              <Target size={16} />
            </div>
            <div>
              <p className="pixel !text-emerald-700">DESIRED OUTCOME</p>
              <h3 className="section-title">What done looks like</h3>
            </div>
          </div>
          <p className="text-sm leading-6 text-[var(--text)] pt-1">{viewData.desired_outcome}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 3. Blocker Diagnosis & 4. Why You're Stuck */}
        <div className="card !border-orange-300 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="stat-icon">
                <Brain size={16} />
              </div>
              <div>
                <p className="pixel !text-orange-700">BLOCKER DIAGNOSIS</p>
                <h3 className="text-base font-bold text-[var(--text)] capitalize">{viewData.friction.type}</h3>
              </div>
            </div>
            {viewData.prism_type && (
              <span className="badge badge-orange">
                Prism: {viewData.prism_type} ({Math.round(viewData.prism_probability * 100)}%)
              </span>
            )}
          </div>

          {viewData.friction.evidence && (
            <blockquote className="border-l-2 border-orange-500 pl-3 text-xs italic text-orange-900">
              “{viewData.friction.evidence}”
            </blockquote>
          )}

          <div className="rounded-xl nested-box p-3.5">
            <p className="pixel mb-1">WHY YOU&apos;RE STUCK</p>
            <p className="text-sm leading-6 text-[var(--text)]">{viewData.friction.reason}</p>
          </div>

          <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3.5">
            <p className="pixel !text-orange-800">CLARIFYING QUESTION</p>
            <p className="mt-1.5 text-sm font-semibold text-[var(--text)]">{viewData.friction.question}</p>
            <Speak text={viewData.friction.question} language={speechLanguage} speaker={speaker} />
          </div>
        </div>

        {/* 5. Recommended Approach & Memory */}
        <div className="card space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="stat-icon !text-sky-700 !bg-sky-100">
              <Compass size={16} />
            </div>
            <div>
              <p className="pixel !text-sky-700">RECOMMENDED APPROACH</p>
              <h3 className="section-title">Personalized follow-through strategy</h3>
            </div>
          </div>
          <p className="text-sm leading-6 text-[var(--text-soft)]">
            {viewData.recommended_approach ||
              "Start with the smallest concrete action from your plan below, or use the 5-minute restart to overcome initial friction."}
          </p>

          {viewData.remembered && (
            <div className="rounded-xl border border-violet-300 bg-violet-50/70 p-3.5">
              <p className="pixel !text-violet-700 mb-1">REMEMBERED FROM YOUR HISTORY</p>
              <p className="whitespace-pre-wrap text-xs leading-5 text-[var(--text-soft)]">{viewData.remembered}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {viewData.missing_information?.length > 0 && (
              <div className="rounded-xl nested-box p-3">
                <p className="pixel mb-2 flex items-center gap-1.5">
                  <Lightbulb size={12} className="text-amber-700" /> Missing Info
                </p>
                <ul className="space-y-1 text-xs text-[var(--muted)]">
                  {viewData.missing_information.map((m, i) => (
                    <li key={i}>• {m}</li>
                  ))}
                </ul>
              </div>
            )}
            {viewData.clarifying_questions?.length > 0 && (
              <div className="rounded-xl nested-box p-3">
                <p className="pixel mb-2 flex items-center gap-1.5">
                  <CircleHelp size={12} className="text-sky-700" /> Helpful Questions
                </p>
                <ul className="space-y-1 text-xs text-[var(--muted)]">
                  {viewData.clarifying_questions.map((q, i) => (
                    <li key={i}>• {q}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 6. Editable Action Plan + 7. Your Next Step */}
      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="stat-icon">
              <ClipboardList size={16} />
            </div>
            <div>
              <p className="pixel">ACTION PLAN (EDITABLE)</p>
              <h3 className="section-title">Edit, approve, and save steps to Goals &amp; Tasks</h3>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {steps[0] && onStartRestart && (
              <button
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  onStartRestart({
                    title: steps[0],
                    whyEasier: "Step 1 of your approved action plan.",
                    smallerSteps: steps.slice(0, 3),
                  })
                }
              >
                <Play size={13} /> 5-Min Restart on Step 1
              </button>
            )}
            <button className="btn btn-sm" disabled={saving || !steps.length} onClick={savePlanToGoalsAndTasks}>
              <Save size={13} /> {saving ? "Saving..." : "Approve & Save Plan"}
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {steps.map((step, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="text-xs font-bold text-orange-700 w-6 text-center">{i + 1}</span>
              <input
                aria-label={`Action step ${i + 1}`}
                className="field !py-2 text-xs flex-1"
                value={step}
                onChange={(e) => updateStep(i, e.target.value)}
              />
              <button
                type="button"
                className="icon-button text-[var(--muted)] hover:text-rose-700"
                aria-label={`Remove step ${i + 1}`}
                onClick={() => removeStep(i)}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            aria-label="Add custom step"
            className="field !py-2 text-xs flex-1"
            placeholder="Add another step to your plan..."
            value={newStep}
            onChange={(e) => setNewStep(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addStep())}
          />
          <button type="button" className="btn btn-secondary btn-sm" onClick={addStep}>
            <Plus size={13} /> Add step
          </button>
        </div>

        {steps[0] && (
          <div className="rounded-xl border border-orange-300 bg-orange-50/80 p-3.5 flex items-center gap-3">
            <CheckCircle2 size={18} className="text-orange-700 shrink-0" />
            <div>
              <p className="pixel !text-orange-700">YOUR NEXT STEP</p>
              <p className="text-sm font-medium text-[var(--text)] mt-0.5">{steps[0]}</p>
            </div>
          </div>
        )}

        {saveMsg && (
          <p role="status" className="text-xs font-medium text-emerald-700">
            {saveMsg}
          </p>
        )}
      </div>

      {/* Interactive resolution draft */}
      <Resolve
        goal={goal}
        language={language}
        question={viewData.friction.question}
        onStartRestart={onStartRestart}
        onNavigate={onNavigate}
      />
    </section>
  );
}
