import { useEffect, useState } from "react";
import {
  Activity, AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, Clock3, ExternalLink,
  Flame, ListTodo, Play, PlayCircle, RefreshCw, Sparkles, Target,
} from "lucide-react";
import { getDailyRecommendation, getDashboard, TUTORIAL_VIDEO_URL } from "../api";
import { TaskBreakdownDonut, WeeklyBarChart } from "../components/Charts";
import { Speak } from "../components/Voice";
import { SAMPLE_SCENARIOS } from "./Coach";

export default function Dashboard({ onNavigate, onStartRestart, settings, onTrySample }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [aiRec, setAiRec] = useState(null);
  const [recLoading, setRecLoading] = useState(false);
  const [recError, setRecError] = useState("");

  async function load() {
    setLoading(true);
    try {
      const res = await getDashboard();
      setData(res);
      setError("");
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function fetchRecommendation() {
    setRecLoading(true);
    setRecError("");
    try {
      const rec = await getDailyRecommendation(settings?.preferred_language || "English");
      setAiRec(rec);
    } catch (e) {
      setRecError(e.message);
    }
    setRecLoading(false);
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="panel animate-pulse h-24" />
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card animate-pulse h-28" />
          ))}
        </div>
      </div>
    );
  }

  const s = data?.summary || {};
  const kpis = [
    { label: "Active Goals", value: s.active_goals ?? 0, icon: Target, tone: "!text-orange-700" },
    { label: "Total Tasks", value: s.total_tasks ?? 0, icon: ListTodo, tone: "!text-sky-700 !bg-sky-100" },
    { label: "Completed", value: s.completed_tasks ?? 0, icon: CheckCircle2, tone: "!text-emerald-700 !bg-emerald-100" },
    { label: "Pending", value: s.pending_tasks ?? 0, icon: Clock3, tone: "!text-blue-700 !bg-blue-100" },
    { label: "Overdue", value: s.overdue_tasks ?? 0, icon: AlertTriangle, tone: "!text-rose-700 !bg-rose-100" },
    {
      label: "Consistency",
      value: s.consistency_score === null || s.consistency_score === undefined ? "—" : `${s.consistency_score}%`,
      icon: Flame,
      tone: "!text-amber-700 !bg-amber-100",
    },
  ];

  const nextTask = data?.suggested_next_action;

  return (
    <section className="space-y-6">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> OVERVIEW · {data?.today || new Date().toISOString().slice(0, 10)}
          </p>
          <h1 className="page-title">
            {greeting}, {data?.display_name || settings?.display_name || "Explorer"}.
          </h1>
          <p className="page-subtitle">
            {s.today_completed > 0
              ? `You completed ${s.today_completed} task(s) today. Keep momentum steady with one clear next step.`
              : s.total_tasks > 0
                ? `You have ${s.pending_tasks + (s.in_progress_tasks || 0)} open task(s) across ${s.active_goals} active goal(s).`
                : "Welcome to MUDICHIDU. Start in AI Coach to diagnose a goal or create your first task."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-secondary btn-sm" onClick={load}>
            <RefreshCw size={13} /> Refresh
          </button>
          <button className="btn btn-sm" onClick={() => onNavigate("coach")}>
            <Sparkles size={14} /> Open AI Coach
          </button>
        </div>
      </div>

      {error && <p role="alert" className="error-text">{error}</p>}

      <a
        href={TUTORIAL_VIDEO_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="card !py-3 !px-4 flex flex-wrap items-center justify-between gap-3 hover:border-[var(--btn-dark)] transition-colors group"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="stat-icon !w-9 !h-9 shrink-0">
            <PlayCircle size={18} />
          </span>
          <div className="min-w-0">
            <p className="pixel !text-[var(--orange-strong)]">NEW USER TUTORIAL</p>
            <p className="text-xs sm:text-sm font-bold text-[var(--text)]">
              Watch how MUDICHIDU works — quick step-by-step video guide
            </p>
          </div>
        </div>
        <span className="btn btn-secondary btn-sm shrink-0">
          Watch Demo <ExternalLink size={13} />
        </span>
      </a>

      {s.total_tasks === 0 && onTrySample && (
        <div className="panel !border-orange-300 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="pixel !text-orange-700">TRY MUDICHIDU IN 30 SECONDS</p>
              <h2 className="section-title mt-0.5">Pick a procrastination scenario to test the full Sarvam AI flow</h2>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {SAMPLE_SCENARIOS.map((sc) => (
              <button
                key={sc.label}
                type="button"
                className="text-left rounded-xl nested-box p-3.5 hover:border-[var(--btn-dark)] transition-colors space-y-1"
                onClick={() => onTrySample(sc)}
              >
                <span className="badge badge-orange">{sc.label}</span>
                <p className="text-xs font-bold text-[var(--text)] pt-1">{sc.goal}</p>
                <p className="text-[11px] text-[var(--muted)]">{sc.struggle}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="card card-hover !p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="pixel">{label}</span>
              <span className={`stat-icon !w-8 !h-8 ${tone}`}>
                <Icon size={15} />
              </span>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-[var(--text)]">{value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="section-title">Weekly Productivity</h2>
              <p className="section-desc">Real completed tasks and AI Coach sessions over the past 7 days</p>
            </div>
          </div>
          <WeeklyBarChart data={data?.weekly_productivity || []} />
        </div>

        <div className="card space-y-4">
          <div>
            <h2 className="section-title">Task Completion</h2>
            <p className="section-desc">Current distribution across your workspace</p>
          </div>
          <TaskBreakdownDonut breakdown={data?.task_breakdown || {}} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="panel space-y-4 !border-orange-300">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="pixel !text-orange-700">SUGGESTED NEXT ACTION</p>
              <h2 className="section-title mt-1">
                {nextTask ? nextTask.title : "No open tasks yet"}
              </h2>
            </div>
            {nextTask && (
              <span className={`badge ${nextTask.overdue ? "badge-rose" : "badge-orange"}`}>
                {nextTask.overdue ? "Overdue" : nextTask.priority}
              </span>
            )}
          </div>
          <p className="text-xs leading-5 text-[var(--muted)]">
            {nextTask
              ? nextTask.notes || "Start with a focused 5-minute restart to eliminate friction."
              : "Use AI Coach to turn a goal you've been postponing into a manageable step."}
          </p>
          <div className="flex flex-wrap gap-2">
            {nextTask ? (
              <>
                <button
                  className="btn btn-sm"
                  onClick={() =>
                    onStartRestart({
                      title: nextTask.title,
                      taskId: nextTask.id,
                      whyEasier: "Focus for just 5 minutes to break inertia.",
                    })
                  }
                >
                  <Play size={13} /> Start 5-Min Restart
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => onNavigate("tasks")}>
                  View in My Tasks <ArrowRight size={13} />
                </button>
              </>
            ) : (
              <button className="btn btn-sm" onClick={() => onNavigate("coach")}>
                Diagnose a Goal <ArrowRight size={13} />
              </button>
            )}
          </div>
        </div>

        <div className="panel space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="pixel !text-sky-700">AI DAILY RECOMMENDATION</p>
              <h2 className="section-title mt-1">
                {aiRec ? aiRec.headline : "Get a Sarvam-powered daily focus"}
              </h2>
            </div>
            <button className="btn btn-secondary btn-sm" disabled={recLoading} onClick={fetchRecommendation}>
              <Sparkles size={13} /> {recLoading ? "Thinking..." : aiRec ? "Refresh" : "Generate"}
            </button>
          </div>
          {recError && <p role="alert" className="error-text">{recError}</p>}
          {aiRec ? (
            <div className="space-y-2 text-xs leading-5 text-[var(--text-soft)]">
              <p>{aiRec.recommendation}</p>
              {aiRec.reason && <p className="text-[var(--muted)]">Why: {aiRec.reason}</p>}
              <Speak
                text={`${aiRec.headline}. ${aiRec.recommendation}`}
                language={settings?.preferred_language || "English"}
                speaker={settings?.voice_speaker || "shubh_en_recovery"}
                label="Hear focus (Bulbul)"
              />
            </div>
          ) : (
            <p className="text-xs leading-5 text-[var(--muted)]">
              Click Generate to let Sarvam 105B review your open tasks, active goals, and past blockers to recommend today&apos;s highest-leverage move.
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Upcoming Deadlines</h2>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate("reminders")}>
              All reminders <ArrowRight size={12} />
            </button>
          </div>
          {!data?.upcoming_deadlines?.length ? (
            <p className="text-xs text-[var(--muted)] py-4">No deadlines or reminders scheduled yet.</p>
          ) : (
            <ul className="space-y-2">
              {data.upcoming_deadlines.map((d) => (
                <li
                  key={`${d.kind}-${d.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl nested-box px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text)] truncate">{d.title}</p>
                    <p className="text-[11px] text-[var(--muted)] flex items-center gap-1 mt-0.5">
                      <CalendarClock size={11} /> {new Date(d.due_at).toLocaleString()}
                    </p>
                  </div>
                  <span className={`badge ${d.overdue ? "badge-rose" : "badge-amber"}`}>
                    {d.overdue ? "Overdue" : d.kind}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Recent Activity</h2>
            <button className="btn btn-ghost btn-sm" onClick={() => onNavigate("history")}>
              Blocker history <ArrowRight size={12} />
            </button>
          </div>
          {!data?.recent_activity?.length ? (
            <p className="text-xs text-[var(--muted)] py-4">No recorded activity yet.</p>
          ) : (
            <ul className="space-y-2">
              {data.recent_activity.map((a, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 rounded-xl nested-box px-3.5 py-2.5"
                >
                  <Activity size={14} className="mt-0.5 shrink-0 text-orange-700" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-[var(--text)] truncate">{a.title}</p>
                    <p className="text-[11px] text-[var(--muted)] mt-0.5">{a.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
