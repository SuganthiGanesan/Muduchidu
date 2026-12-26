import { useEffect, useState } from "react";
import {
  CalendarClock, CheckCircle2, Circle, Edit3, ListTodo, Plus, Save, Search, Trash2, X,
} from "lucide-react";
import { createTask, deleteTask, getGoals, getTasks, updateTask } from "../api";
import Recovery from "../components/Recovery";

const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
const STATUSES = ["Pending", "In Progress", "Completed"];

export default function Tasks({ onOpenRestartModal }) {
  const [tasks, setTasks] = useState([]);
  const [goals, setGoals] = useState([]);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");

  // Create form
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("Medium");
  const [dueAt, setDueAt] = useState("");
  const [goalId, setGoalId] = useState("");
  const [notes, setNotes] = useState("");

  // Inline edit state
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({});

  async function load() {
    try {
      const [tData, gData] = await Promise.all([getTasks(), getGoals().catch(() => [])]);
      setTasks(tData);
      setGoals(gData);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 25000);
    return () => clearInterval(timer);
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await createTask({
        title: title.trim(),
        priority,
        due_at: dueAt ? new Date(dueAt).toISOString() : null,
        goal_id: goalId ? Number(goalId) : null,
        notes: notes.trim(),
      });
      setTitle("");
      setNotes("");
      setDueAt("");
      await load();
    } catch (e2) {
      setError(e2.message);
    }
  }

  async function saveEdit(id) {
    try {
      await updateTask(id, {
        title: editDraft.title,
        notes: editDraft.notes,
        priority: editDraft.priority,
        due_at: editDraft.due_at ? new Date(editDraft.due_at).toISOString() : null,
        goal_id: editDraft.goal_id ? Number(editDraft.goal_id) : null,
      });
      setEditingId(null);
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  const goalName = (id) => goals.find((g) => g.id === id)?.title;

  const filtered = tasks.filter((t) => {
    if (filter === "Pending" && t.status !== "Pending") return false;
    if (filter === "In Progress" && t.status !== "In Progress") return false;
    if (filter === "Completed" && t.status !== "Completed") return false;
    if (filter === "Overdue" && !t.overdue) return false;
    if (filter === "Stuck" && (!t.history || t.history === "[]")) return false;
    if (search.trim()) {
      const hay = `${t.title} ${t.notes}`.toLowerCase();
      if (!hay.includes(search.toLowerCase())) return false;
    }
    return true;
  });

  return (
    <section className="space-y-6">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> PRODUCTIVITY · EXECUTION SPACE
          </p>
          <h1 className="page-title">My Tasks</h1>
          <p className="page-subtitle">
            Manage priorities, deadlines, and progress. Whenever you get stuck, trigger the Smart Recovery Loop or a 5-Minute Restart.
          </p>
        </div>
      </div>

      <form onSubmit={handleAdd} className="panel space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className="field-label" htmlFor="new-task-title">New task</label>
            <input
              id="new-task-title"
              aria-label="New task"
              className="field"
              maxLength={200}
              placeholder="What is one concrete step you want to move forward?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="new-task-prio">Priority</label>
            <select id="new-task-prio" className="field" value={priority} onChange={(e) => setPriority(e.target.value)}>
              {PRIORITIES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="new-task-due">Deadline (optional)</label>
            <input
              id="new-task-due"
              type="datetime-local"
              className="field"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
            />
          </div>
          <button className="btn w-full" type="submit" disabled={!title.trim()}>
            <Plus size={16} /> Add task
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2">
            <input
              aria-label="Task notes"
              className="field !py-2 text-xs"
              placeholder="Optional notes or context..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <select aria-label="Link to goal" className="field !py-2 text-xs" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
            <option value="">Link to goal (optional)</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {["All", "Pending", "In Progress", "Completed", "Overdue", "Stuck"].map((f) => (
            <button
              key={f}
              type="button"
              className={`btn btn-sm ${filter === f ? "" : "btn-secondary"}`}
              onClick={() => setFilter(f)}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
          <input
            aria-label="Search tasks"
            className="field !pl-9 !py-2 text-xs"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {error && <p role="alert" className="error-text">{error}</p>}

      {!filtered.length ? (
        <div className="empty-state">
          <div className="empty-icon">
            <ListTodo size={20} />
          </div>
          <strong className="block mb-1 text-[var(--text)]">No tasks match this view</strong>
          Add a task above, adjust filters, or save a plan from AI Coach.
        </div>
      ) : (
        <div className="grid gap-4">
          {filtered.map((t) => {
            const isEditing = editingId === t.id;
            const linkedGoal = goalName(t.goal_id);
            return (
              <article key={t.id} className="card space-y-4">
                {isEditing ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <input
                        aria-label="Edit task title"
                        className="field md:col-span-2"
                        value={editDraft.title}
                        onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                      />
                      <select
                        aria-label="Edit task priority"
                        className="field"
                        value={editDraft.priority}
                        onChange={(e) => setEditDraft({ ...editDraft, priority: e.target.value })}
                      >
                        {PRIORITIES.map((p) => (
                          <option key={p}>{p}</option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      aria-label="Edit task notes"
                      className="field min-h-20 text-xs"
                      value={editDraft.notes}
                      onChange={(e) => setEditDraft({ ...editDraft, notes: e.target.value })}
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        aria-label="Edit deadline"
                        type="datetime-local"
                        className="field !w-auto text-xs"
                        value={editDraft.due_at}
                        onChange={(e) => setEditDraft({ ...editDraft, due_at: e.target.value })}
                      />
                      <button className="btn btn-sm" onClick={() => saveEdit(t.id)}>
                        <Save size={13} /> Save changes
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={() => setEditingId(null)}>
                        <X size={13} /> Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        aria-label="Toggle completed"
                        className="mt-0.5 shrink-0"
                        style={{ color: t.status === "Completed" ? "var(--green)" : "var(--orange)" }}
                        onClick={async () => {
                          await updateTask(t.id, {
                            status: t.status === "Completed" ? "Pending" : "Completed",
                          });
                          load();
                        }}
                      >
                        {t.status === "Completed" ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className={`text-sm font-bold ${t.status === "Completed" ? "line-through text-[var(--muted)]" : "text-[var(--text)]"}`}>
                            {t.title}
                          </h2>
                          {t.overdue && <span className="badge badge-rose">Overdue</span>}
                          <span className={`badge ${t.priority === "Urgent" ? "badge-rose" : t.priority === "High" ? "badge-orange" : "badge-blue"}`}>
                            {t.priority || "Medium"}
                          </span>
                          {linkedGoal && <span className="badge badge-amber">Goal: {linkedGoal}</span>}
                        </div>
                        {t.notes && (
                          <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-[var(--text-soft)]">
                            {t.notes}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-4 mt-2 text-[11px] text-[var(--muted)]">
                          {t.due_at && (
                            <span className="inline-flex items-center gap-1">
                              <CalendarClock size={12} /> Due: {new Date(t.due_at).toLocaleString()}
                            </span>
                          )}
                          {t.remind_at && (
                            <span className="inline-flex items-center gap-1 text-orange-700 font-medium">
                              <CalendarClock size={12} /> Reminder: {new Date(t.remind_at).toLocaleString()}
                            </span>
                          )}
                        </div>
                      </div>

                      <span className={`badge ${t.status === "Completed" ? "badge-green" : t.status === "In Progress" ? "badge-orange" : ""}`}>
                        {t.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Status"
                        className="field !w-auto !py-1.5 text-xs"
                        value={t.status}
                        onChange={async (e) => {
                          await updateTask(t.id, { status: e.target.value });
                          load();
                        }}
                      >
                        {STATUSES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>

                      <input
                        aria-label="Set reminder time"
                        type="datetime-local"
                        className="field !w-auto !py-1.5 text-xs"
                        onChange={async (e) => {
                          if (!e.target.value) return;
                          await updateTask(t.id, { remind_at: new Date(e.target.value).toISOString() });
                          load();
                        }}
                      />

                      {t.remind_at && (
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={async () => {
                            await updateTask(t.id, { remind_at: new Date(Date.now() + 600000).toISOString() });
                            load();
                          }}
                        >
                          Snooze 10m
                        </button>
                      )}

                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setEditingId(t.id);
                          setEditDraft({
                            title: t.title,
                            notes: t.notes || "",
                            priority: t.priority || "Medium",
                            due_at: t.due_at ? t.due_at.slice(0, 16) : "",
                            goal_id: t.goal_id || "",
                          });
                        }}
                      >
                        <Edit3 size={13} /> Edit
                      </button>

                      <button
                        className="btn btn-danger btn-sm"
                        onClick={async () => {
                          await deleteTask(t.id);
                          load();
                        }}
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  </>
                )}

                <div className="border-t border-[var(--line)] pt-3">
                  <Recovery
                    task={t}
                    onChange={load}
                    onStart={async () => {
                      if (t.status !== "In Progress") {
                        await updateTask(t.id, { status: "In Progress" });
                        load();
                      }
                    }}
                    onOpenRestartModal={onOpenRestartModal}
                  />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
