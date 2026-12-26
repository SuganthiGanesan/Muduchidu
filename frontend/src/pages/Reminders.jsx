import { useEffect, useState } from "react";
import { AlertTriangle, Bell, CalendarClock, CheckCircle2, Info, Plus, Sparkles } from "lucide-react";
import { createTask, getTasks, updateTask } from "../api";

export default function Reminders() {
  const [tasks, setTasks] = useState([]);
  const [error, setError] = useState("");
  const [perm, setPerm] = useState(() =>
    typeof window !== "undefined" && "Notification" in window ? window.Notification.permission : "unsupported",
  );

  // Quick create reminder
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [remindAt, setRemindAt] = useState("");

  async function load() {
    try {
      setTasks(await getTasks());
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function requestNotifications() {
    if (!("Notification" in window)) return;
    const res = await window.Notification.requestPermission();
    setPerm(res);
  }

  async function handleAssignReminder(e) {
    e.preventDefault();
    if (!remindAt) return;
    const iso = new Date(remindAt).toISOString();
    try {
      if (selectedTaskId) {
        await updateTask(Number(selectedTaskId), { remind_at: iso });
      } else if (newTaskTitle.trim()) {
        await createTask({ title: newTaskTitle.trim(), remind_at: iso, priority: "High" });
        setNewTaskTitle("");
      }
      setRemindAt("");
      setSelectedTaskId("");
      await load();
    } catch (e2) {
      setError(e2.message);
    }
  }

  async function snooze(id, minutes) {
    await updateTask(id, { remind_at: new Date(Date.now() + minutes * 60000).toISOString() });
    load();
  }

  function tomorrowMorningIso() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return d.toISOString();
  }

  const withReminders = tasks.filter((t) => t.remind_at && t.status !== "Completed");
  const overdueReminders = withReminders.filter((t) => t.overdue);
  const upcomingReminders = withReminders.filter((t) => !t.overdue);
  const unremindedOpen = tasks.filter((t) => !t.remind_at && t.status !== "Completed");

  return (
    <section className="space-y-6">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> PRODUCTIVITY · SMART NUDGES
          </p>
          <h1 className="page-title">Smart Reminders</h1>
          <p className="page-subtitle">
            Schedule task reminders, snooze with one click, catch overdue items, and apply suggested nudges.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`badge ${perm === "granted" ? "badge-green" : "badge-amber"}`}>
            Browser Notifications: {perm}
          </span>
          {perm !== "granted" && perm !== "unsupported" && (
            <button className="btn btn-secondary btn-sm" onClick={requestNotifications}>
              <Bell size={14} /> Enable notifications
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-sky-300 bg-sky-50/80 px-4 py-3 flex items-start gap-3 text-xs text-[var(--text-soft)]">
        <Info size={16} className="text-sky-700 shrink-0 mt-0.5" />
        <p>
          <strong>Browser notification note:</strong> Browser notifications trigger automatically while MUDICHIDU is open in your browser. When the tab or browser is closed, local web apps cannot deliver background OS alerts — overdue reminders will still be flagged immediately the next time you open MUDICHIDU.
        </p>
      </div>

      <form onSubmit={handleAssignReminder} className="panel space-y-3">
        <p className="pixel">CREATE OR LINK A REMINDER</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="field-label" htmlFor="rem-existing">Existing task (optional)</label>
            <select
              id="rem-existing"
              className="field"
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
            >
              <option value="">Or type a new task on the right...</option>
              {tasks
                .filter((t) => t.status !== "Completed")
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="rem-new">New reminder task</label>
            <input
              id="rem-new"
              className="field"
              disabled={Boolean(selectedTaskId)}
              placeholder="e.g., Follow up on job application"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
            />
          </div>
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="field-label" htmlFor="rem-time">Date &amp; time</label>
              <input
                id="rem-time"
                type="datetime-local"
                className="field"
                value={remindAt}
                onChange={(e) => setRemindAt(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="btn shrink-0"
              disabled={!remindAt || (!selectedTaskId && !newTaskTitle.trim())}
            >
              <Plus size={15} /> Set
            </button>
          </div>
        </div>
      </form>

      {error && <p role="alert" className="error-text">{error}</p>}

      {overdueReminders.length > 0 && (
        <div className="card !border-rose-300 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-rose-700" />
            <h2 className="section-title text-rose-800">Overdue Reminders ({overdueReminders.length})</h2>
          </div>
          <div className="space-y-2.5">
            {overdueReminders.map((t) => (
              <ReminderRow
                key={t.id}
                task={t}
                onSnooze={snooze}
                onTomorrow={async () => {
                  await updateTask(t.id, { remind_at: tomorrowMorningIso() });
                  load();
                }}
                onDone={async () => {
                  await updateTask(t.id, { status: "Completed" });
                  load();
                }}
                onClear={async () => {
                  await updateTask(t.id, { remind_at: null });
                  load();
                }}
              />
            ))}
          </div>
        </div>
      )}

      <div className="card space-y-3">
        <div className="flex items-center gap-2">
          <CalendarClock size={16} className="text-orange-700" />
          <h2 className="section-title">Upcoming Reminders ({upcomingReminders.length})</h2>
        </div>
        {!upcomingReminders.length ? (
          <p className="text-xs text-[var(--muted)] py-3">No upcoming reminders scheduled.</p>
        ) : (
          <div className="space-y-2.5">
            {upcomingReminders.map((t) => (
              <ReminderRow
                key={t.id}
                task={t}
                onSnooze={snooze}
                onTomorrow={async () => {
                  await updateTask(t.id, { remind_at: tomorrowMorningIso() });
                  load();
                }}
                onDone={async () => {
                  await updateTask(t.id, { status: "Completed" });
                  load();
                }}
                onClear={async () => {
                  await updateTask(t.id, { remind_at: null });
                  load();
                }}
              />
            ))}
          </div>
        )}
      </div>

      {unremindedOpen.length > 0 && (
        <div className="card space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-amber-700" />
            <h2 className="section-title">Suggested Reminders Based on Your Open Tasks</h2>
          </div>
          <p className="text-xs text-[var(--muted)]">
            These open tasks have no reminder set yet. Add a quick nudge so they don&apos;t slip.
          </p>
          <div className="space-y-2">
            {unremindedOpen.slice(0, 5).map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl nested-box px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text)] truncate">{t.title}</p>
                  <p className="text-[11px] text-[var(--muted)]">Priority: {t.priority || "Medium"}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={async () => {
                      await updateTask(t.id, { remind_at: new Date(Date.now() + 3600000).toISOString() });
                      load();
                    }}
                  >
                    Remind in 1h
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={async () => {
                      await updateTask(t.id, { remind_at: tomorrowMorningIso() });
                      load();
                    }}
                  >
                    Tomorrow 9 AM
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function ReminderRow({ task, onSnooze, onTomorrow, onDone, onClear }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl nested-box p-3.5">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-xs font-bold text-[var(--text)] truncate">{task.title}</p>
          {task.overdue && <span className="badge badge-rose">Overdue</span>}
        </div>
        <p className="text-[11px] text-[var(--muted)] mt-0.5">
          Scheduled: {new Date(task.remind_at).toLocaleString()}
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button className="btn btn-secondary btn-sm" onClick={() => onSnooze(task.id, 10)}>Snooze 10m</button>
        <button className="btn btn-secondary btn-sm" onClick={() => onSnooze(task.id, 60)}>+1h</button>
        <button className="btn btn-secondary btn-sm" onClick={onTomorrow}>Tomorrow 9 AM</button>
        <button className="btn btn-sm" onClick={onDone}><CheckCircle2 size={12} /> Done</button>
        <button className="btn btn-ghost btn-sm" onClick={onClear}>Clear</button>
      </div>
    </div>
  );
}
