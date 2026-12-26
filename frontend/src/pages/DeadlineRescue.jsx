import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Flame, Play, Plus, ShieldAlert } from "lucide-react";
import { analyzeRescue, applyRescue, getTasks, LANGUAGES } from "../api";

export default function DeadlineRescue({ settings, onOpenRestartModal }) {
  const [tasks, setTasks] = useState([]);
  const [goalOrTask, setGoalOrTask] = useState("");
  const [deadline, setDeadline] = useState("");
  const [availableHours, setAvailableHours] = useState(2);
  const [remainingWork, setRemainingWork] = useState("");
  const [language, setLanguage] = useState(settings?.preferred_language || "English");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    getTasks()
      .then((rows) => setTasks(rows.filter((t) => t.status !== "Completed")))
      .catch(() => {});
  }, []);

  async function handleAnalyze(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSavedMsg("");
    try {
      const res = await analyzeRescue({
        goal_or_task: goalOrTask,
        deadline,
        remaining_work: remainingWork,
        available_hours: Number(availableHours) || 1,
        language,
      });
      setResult(res);
    } catch (e2) {
      setError(e2.message);
    }
    setBusy(false);
  }

  async function handleSaveSteps() {
    if (!result?.critical_steps?.length) return;
    try {
      const res = await applyRescue({
        goal_or_task: goalOrTask.slice(0, 200),
        deadline: deadline || null,
        steps: result.critical_steps,
      });
      setSavedMsg(`Saved ${res.created_count} urgent task(s) to My Tasks.`);
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section className="space-y-6">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> TOOLS · DEADLINE TRIAGE
          </p>
          <h1 className="page-title">Deadline Rescue Mode</h1>
          <p className="page-subtitle">
            Facing an urgent or overdue deadline? Get an honest feasibility check, cut non-essential work, and lock in your immediate next move.
          </p>
        </div>
      </div>

      <form onSubmit={handleAnalyze} className="panel space-y-4">
        {tasks.length > 0 && (
          <div>
            <label className="field-label" htmlFor="rescue-pick">Prefill from an open task (optional)</label>
            <select
              id="rescue-pick"
              className="field"
              value=""
              onChange={(e) => {
                const found = tasks.find((t) => String(t.id) === e.target.value);
                if (found) {
                  setGoalOrTask(found.title);
                  if (found.due_at || found.remind_at) {
                    setDeadline((found.due_at || found.remind_at).slice(0, 16));
                  }
                  if (found.notes) setRemainingWork(found.notes);
                }
              }}
            >
              <option value="">Choose an urgent or overdue task...</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.overdue ? "[OVERDUE] " : ""}{t.title}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="field-label" htmlFor="rescue-title">Goal or deliverable</label>
            <input
              id="rescue-title"
              className="field"
              placeholder="e.g., Hackathon submission + demo video"
              value={goalOrTask}
              onChange={(e) => setGoalOrTask(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="rescue-deadline">Deadline</label>
            <input
              id="rescue-deadline"
              type="datetime-local"
              className="field"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="field-label" htmlFor="rescue-hrs">Hours left</label>
              <input
                id="rescue-hrs"
                type="number"
                min="0.5"
                max="500"
                step="0.5"
                className="field"
                value={availableHours}
                onChange={(e) => setAvailableHours(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="rescue-lang">Language</label>
              <select id="rescue-lang" className="field" value={language} onChange={(e) => setLanguage(e.target.value)}>
                {LANGUAGES.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="rescue-work">Remaining work</label>
          <textarea
            id="rescue-work"
            className="field min-h-24"
            placeholder="List everything you still need to finish before the deadline..."
            value={remainingWork}
            onChange={(e) => setRemainingWork(e.target.value)}
          />
        </div>

        <button
          type="submit"
          className="btn"
          disabled={busy || goalOrTask.trim().length < 3 || !deadline || remainingWork.trim().length < 3}
        >
          <Flame size={15} /> {busy ? "Triaging deadline..." : "Run Deadline Rescue"}
        </button>
      </form>

      {error && <p role="alert" className="error-text">{error}</p>}

      {result && (
        <div className="space-y-4">
          <div className={`card ${result.feasible ? "!border-emerald-300 bg-emerald-50/60" : "!border-rose-300 bg-rose-50/70"}`}>
            <div className="flex items-center gap-2.5 mb-2">
              {result.feasible ? (
                <CheckCircle2 size={18} className="text-emerald-700" />
              ) : (
                <ShieldAlert size={18} className="text-rose-700" />
              )}
              <span className={`badge ${result.feasible ? "badge-green" : "badge-rose"}`}>
                {result.feasible ? "Achievable with focus" : "Scope cut / renegotiation needed"}
              </span>
            </div>
            <p className="text-sm leading-6 text-[var(--text)]">{result.feasibility_note}</p>
            {result.time_budget_note && (
              <p className="text-xs text-[var(--muted)] mt-2">{result.time_budget_note}</p>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="section-title">Critical Path Steps</h2>
                <button className="btn btn-secondary btn-sm" onClick={handleSaveSteps}>
                  <Plus size={13} /> Save as Urgent Tasks
                </button>
              </div>
              <ol className="space-y-2 text-xs text-[var(--text)] list-decimal list-inside">
                {result.critical_steps.map((s, i) => (
                  <li key={i} className="rounded-lg nested-box px-3 py-2">
                    {s}
                  </li>
                ))}
              </ol>
              {savedMsg && <p role="status" className="text-xs font-medium text-emerald-700">{savedMsg}</p>}
            </div>

            <div className="card space-y-3">
              <h2 className="section-title flex items-center gap-2">
                <AlertTriangle size={15} className="text-amber-700" /> Postpone or Drop for Now
              </h2>
              {!result.postpone_or_drop?.length ? (
                <p className="text-xs text-[var(--muted)]">No items marked for deferral.</p>
              ) : (
                <ul className="space-y-2 text-xs text-[var(--text-soft)]">
                  {result.postpone_or_drop.map((item, i) => (
                    <li key={i} className="rounded-lg border border-amber-300 bg-amber-50/70 px-3 py-2">
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="panel !border-orange-300 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="pixel !text-orange-700">DO THIS IN THE NEXT 10 MINUTES</p>
              <p className="text-sm font-bold text-[var(--text)] mt-1">{result.immediate_action}</p>
            </div>
            {onOpenRestartModal && (
              <button
                className="btn btn-sm"
                onClick={() =>
                  onOpenRestartModal({
                    title: result.immediate_action,
                    whyEasier: "Immediate rescue action to restore momentum.",
                    smallerSteps: result.critical_steps.slice(0, 3),
                  })
                }
              >
                <Play size={13} /> Start 5-Min Timer
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
