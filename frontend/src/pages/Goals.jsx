import { useEffect, useState } from "react";
import {
  Calendar, CheckCircle2, Circle, ListPlus, Plus, Sparkles, Target, Trash2,
} from "lucide-react";
import {
  addMilestone, createGoal, deleteGoal, deleteMilestone,
  generateGoalPlan, getGoals, milestoneToTask, updateGoal, updateMilestone,
} from "../api";

export default function Goals({ settings, onNavigate }) {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [category, setCategory] = useState("General");

  const [milestoneInputs, setMilestoneInputs] = useState({});
  const [busyGoalId, setBusyGoalId] = useState(null);

  async function load() {
    setLoading(true);
    try {
      setGoals(await getGoals());
      setError("");
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await createGoal({
        title: title.trim(),
        description: description.trim(),
        target_date: targetDate || null,
        priority,
        category: category.trim() || "General",
      });
      setTitle("");
      setDescription("");
      setTargetDate("");
      setPriority("Medium");
      await load();
    } catch (e2) {
      setError(e2.message);
    }
  }

  async function handleAiPlan(goalId) {
    setBusyGoalId(goalId);
    setNote("");
    try {
      const plan = await generateGoalPlan(goalId, settings?.preferred_language || "English", true);
      setNote(plan.strategy_note || "AI milestones generated and saved.");
      await load();
    } catch (e) {
      setError(e.message);
    }
    setBusyGoalId(null);
  }

  async function handleAddMilestone(goalId) {
    const val = (milestoneInputs[goalId] || "").trim();
    if (!val) return;
    try {
      await addMilestone(goalId, val);
      setMilestoneInputs((prev) => ({ ...prev, [goalId]: "" }));
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function handleToTask(goalId, mid) {
    try {
      await milestoneToTask(goalId, mid);
      setNote("Milestone added to My Tasks.");
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section className="space-y-6">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> PRODUCTIVITY · GOALS &amp; MILESTONES
          </p>
          <h1 className="page-title">My Goals</h1>
          <p className="page-subtitle">
            Set target dates, break big goals into milestones with Sarvam AI, and convert milestones into actionable tasks.
          </p>
        </div>
        {onNavigate && (
          <button className="btn btn-secondary btn-sm" onClick={() => onNavigate("coach")}>
            <Sparkles size={14} /> Diagnose Goal in Coach
          </button>
        )}
      </div>

      <form onSubmit={handleCreate} className="panel space-y-4">
        <p className="pixel">CREATE NEW GOAL</p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="lg:col-span-2">
            <label className="field-label" htmlFor="goal-title">Goal title</label>
            <input
              id="goal-title"
              className="field"
              maxLength={200}
              placeholder="e.g., Land a Python backend developer role"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="goal-date">Target date</label>
            <input
              id="goal-date"
              type="date"
              className="field"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="goal-prio">Priority</label>
            <select id="goal-prio" className="field" value={priority} onChange={(e) => setPriority(e.target.value)}>
              {["Low", "Medium", "High", "Urgent"].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div className="md:col-span-2">
            <label className="field-label" htmlFor="goal-desc">Description / desired outcome (optional)</label>
            <input
              id="goal-desc"
              className="field"
              maxLength={4000}
              placeholder="What does achieving this look like?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <input
              aria-label="Category"
              className="field"
              maxLength={60}
              placeholder="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
            <button type="submit" className="btn shrink-0" disabled={!title.trim()}>
              <Plus size={15} /> Create Goal
            </button>
          </div>
        </div>
      </form>

      {error && <p role="alert" className="error-text">{error}</p>}
      {note && <p role="status" className="text-xs font-medium text-emerald-700">{note}</p>}

      {!loading && !goals.length ? (
        <div className="empty-state">
          <div className="empty-icon">
            <Target size={20} />
          </div>
          <strong className="block mb-1 text-[var(--text)]">No goals yet</strong>
          Create your first goal above or approve a plan from AI Coach.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {goals.map((g) => {
            const doneMs = (g.milestones || []).filter((m) => m.completed).length;
            const totalMs = (g.milestones || []).length;
            return (
              <article key={g.id} className="card space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="badge badge-orange">{g.priority}</span>
                        <span className="badge">{g.category}</span>
                        {g.target_date && (
                          <span className="text-[11px] text-[var(--muted)] inline-flex items-center gap-1">
                            <Calendar size={11} /> {g.target_date}
                          </span>
                        )}
                      </div>
                      <h2 className="text-base font-bold text-[var(--text)]">{g.title}</h2>
                      {g.description && <p className="text-xs text-[var(--muted)] mt-1">{g.description}</p>}
                    </div>

                    <select
                      aria-label="Goal status"
                      className="field !w-auto !py-1.5 text-xs"
                      value={g.status}
                      onChange={async (e) => {
                        await updateGoal(g.id, { status: e.target.value });
                        load();
                      }}
                    >
                      {["Active", "Completed", "Paused", "At Risk"].map((st) => (
                        <option key={st}>{st}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-[var(--muted)]">
                        Progress ({doneMs}/{totalMs} milestones)
                      </span>
                      <span className="font-bold text-orange-700">{g.progress}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-amber-950/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-orange-500 to-emerald-600 transition-all"
                        style={{ width: `${g.progress}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    {(g.milestones || []).map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-2 rounded-lg nested-box px-3 py-2"
                      >
                        <button
                          type="button"
                          className="flex items-center gap-2 text-left text-xs text-[var(--text)] flex-1 min-w-0"
                          onClick={async () => {
                            await updateMilestone(g.id, m.id, { completed: !m.completed });
                            load();
                          }}
                        >
                          {m.completed ? (
                            <CheckCircle2 size={15} className="text-emerald-700 shrink-0" />
                          ) : (
                            <Circle size={15} className="text-[var(--muted)] shrink-0" />
                          )}
                          <span className={m.completed ? "line-through text-[var(--muted)] truncate" : "truncate"}>
                            {m.title}
                          </span>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            title="Create Task from Milestone"
                            className="icon-button !w-7 !h-7 text-sky-700"
                            onClick={() => handleToTask(g.id, m.id)}
                          >
                            <ListPlus size={13} />
                          </button>
                          <button
                            type="button"
                            title="Delete Milestone"
                            className="icon-button !w-7 !h-7 text-[var(--muted)] hover:text-rose-700"
                            onClick={async () => {
                              await deleteMilestone(g.id, m.id);
                              load();
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <input
                      aria-label="Add milestone"
                      className="field !py-1.5 text-xs flex-1"
                      placeholder="Add a milestone..."
                      value={milestoneInputs[g.id] || ""}
                      onChange={(e) => setMilestoneInputs((prev) => ({ ...prev, [g.id]: e.target.value }))}
                      onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddMilestone(g.id))}
                    />
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleAddMilestone(g.id)}>
                      <Plus size={13} /> Add
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--line)]">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busyGoalId === g.id}
                    onClick={() => handleAiPlan(g.id)}
                  >
                    <Sparkles size={13} /> {busyGoalId === g.id ? "Generating..." : "AI Action Plan"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={async () => {
                      await deleteGoal(g.id);
                      load();
                    }}
                  >
                    <Trash2 size={13} /> Delete Goal
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
