import { useEffect, useState } from "react";
import {
  AlertTriangle, ArrowRight, CheckCircle2, Clock3, Flame, Play, RotateCcw, Zap,
} from "lucide-react";
import { getTasks, updateTask } from "../api";
import WeeklyReview from "../components/WeeklyReview";

export default function ActionHub({ onNavigate, onOpenRestartModal }) {
  const [tasks, setTasks] = useState([]);
  const [error, setError] = useState("");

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

  const overdue = tasks.filter((t) => t.overdue && t.status !== "Completed");
  const inProgress = tasks.filter((t) => t.status === "In Progress");
  const pending = tasks.filter((t) => t.status === "Pending");
  const completed = tasks.filter((t) => t.status === "Completed");
  const stalled = tasks.filter((t) => t.status !== "Completed" && t.history && t.history !== "[]");

  const prioRank = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
  const openSorted = [...tasks.filter((t) => t.status !== "Completed")].sort(
    (a, b) =>
      (a.overdue === b.overdue ? 0 : a.overdue ? -1 : 1) ||
      (prioRank[a.priority] ?? 2) - (prioRank[b.priority] ?? 2) ||
      a.id - b.id,
  );
  const next = openSorted[0];
  const todaysActions = openSorted.slice(0, 5);

  async function setStatus(id, status) {
    await updateTask(id, { status });
    load();
  }

  return (
    <section className="space-y-6">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> PRODUCTIVITY · EXECUTION COCKPIT
          </p>
          <h1 className="page-title">Action Hub</h1>
          <p className="page-subtitle">
            Cut through decision fatigue. See your next recommended action, overdue items, active work, and instant recovery suggestions.
          </p>
        </div>
        {overdue.length > 0 && (
          <button className="btn btn-sm" onClick={() => onNavigate("rescue")}>
            <Flame size={14} /> Open Deadline Rescue ({overdue.length})
          </button>
        )}
      </div>

      {error && <p role="alert" className="error-text">{error}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          ["Pending", pending.length, Clock3, "!text-blue-700 !bg-blue-100"],
          ["In Progress", inProgress.length, Zap, "!text-orange-700"],
          ["Overdue", overdue.length, AlertTriangle, "!text-rose-700 !bg-rose-100"],
          ["Completed", completed.length, CheckCircle2, "!text-emerald-700 !bg-emerald-100"],
        ].map(([label, val, Icon, tone]) => (
          <div key={label} className="card !p-4">
            <div className="flex items-center justify-between">
              <span className="pixel">{label}</span>
              <span className={`stat-icon !w-8 !h-8 ${tone}`}>
                <Icon size={15} />
              </span>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-[var(--text)]">{val}</p>
          </div>
        ))}
      </div>

      <div className="panel !border-orange-300 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="pixel !text-orange-700">NEXT RECOMMENDED ACTION</p>
          {next && (
            <span className={`badge ${next.overdue ? "badge-rose" : "badge-orange"}`}>
              {next.overdue ? "Overdue" : next.priority}
            </span>
          )}
        </div>
        <h2 className="text-xl font-extrabold text-[var(--text)]">
          {next ? next.title : "You're caught up — no pending actions right now."}
        </h2>
        <p className="text-xs text-[var(--muted)]">
          {next
            ? next.notes || "Focus on just this single action for 5 minutes."
            : "Head to AI Coach to plan your next milestone."}
        </p>
        {next && (
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              className="btn btn-sm"
              onClick={() =>
                onOpenRestartModal({
                  title: next.title,
                  taskId: next.id,
                  whyEasier: "Starting a single 5-minute block removes overwhelm.",
                })
              }
            >
              <Play size={13} /> Start 5-Min Restart
            </button>
            {next.status !== "In Progress" && (
              <button className="btn btn-secondary btn-sm" onClick={() => setStatus(next.id, "In Progress")}>
                Mark In Progress
              </button>
            )}
            <button className="btn btn-secondary btn-sm" onClick={() => setStatus(next.id, "Completed")}>
              <CheckCircle2 size={13} /> Mark Done
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ActionColumn
          title="Today's Priority Actions"
          empty="No open actions."
          items={todaysActions}
          onStatus={setStatus}
          onRestart={onOpenRestartModal}
        />
        <ActionColumn
          title="Overdue Actions"
          empty="Nothing overdue — great job!"
          items={overdue}
          tone="rose"
          onStatus={setStatus}
          onRestart={onOpenRestartModal}
        />
        <ActionColumn
          title="In Progress"
          empty="No tasks currently in progress."
          items={inProgress}
          tone="orange"
          onStatus={setStatus}
          onRestart={onOpenRestartModal}
        />
        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Recovery Suggestions</h2>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate("tasks")}>
              Manage in Tasks <ArrowRight size={12} />
            </button>
          </div>
          {!stalled.length ? (
            <p className="text-xs text-[var(--muted)] py-3">
              No stalled recovery tasks right now. Click &ldquo;I&apos;m still stuck&rdquo; on any task if you hit friction.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {stalled.map((t) => (
                <li
                  key={t.id}
                  className="rounded-xl border border-violet-300 bg-violet-50/70 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text)] truncate">{t.title}</p>
                    <p className="text-[11px] text-[var(--muted)] mt-0.5">Has previous recovery attempts</p>
                  </div>
                  <button
                    className="btn btn-secondary btn-sm shrink-0"
                    onClick={() =>
                      onOpenRestartModal({
                        title: t.title,
                        taskId: t.id,
                        whyEasier: "Resume with a 5-minute sprint.",
                      })
                    }
                  >
                    <RotateCcw size={12} /> Restart
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {completed.length > 0 && (
        <div className="card space-y-3">
          <h2 className="section-title">Recently Completed ({completed.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {completed.slice(0, 6).map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-lg nested-box px-3 py-2 text-xs"
              >
                <span className="text-[var(--muted)] line-through truncate">{t.title}</span>
                <span className="badge badge-green">Done</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <WeeklyReview />
    </section>
  );
}

function ActionColumn({ title, empty, items, onStatus, onRestart, tone = "default" }) {
  return (
    <div className="card space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="section-title">{title}</h2>
        <span className={`badge ${tone === "rose" ? "badge-rose" : tone === "orange" ? "badge-orange" : ""}`}>
          {items.length}
        </span>
      </div>
      {!items.length ? (
        <p className="text-xs text-[var(--muted)] py-3">{empty}</p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((t) => (
            <li
              key={t.id}
              className="rounded-xl nested-box p-3 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[var(--text)] truncate">{t.title}</p>
                <p className="text-[11px] text-[var(--muted)] mt-0.5">
                  {t.priority} · {t.status}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => onRestart({ title: t.title, taskId: t.id, whyEasier: "5-minute sprint." })}
                >
                  <Play size={12} /> 5m
                </button>
                <button className="btn btn-sm" onClick={() => onStatus(t.id, "Completed")}>
                  Done
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
