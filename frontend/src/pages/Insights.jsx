import { useEffect, useState } from "react";
import { BarChart3, CheckCircle2, Info, RotateCcw, Sparkles, Target } from "lucide-react";
import { getInsights } from "../api";
import { TrendBarChart } from "../components/Charts";

export default function Insights() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getInsights().then(setData).catch((e) => setError(e.message));
  }, []);

  const m = data?.metrics || {};
  const maxBlocker = Math.max(1, ...(data?.common_blockers || []).map((b) => b.count));

  return (
    <section className="space-y-6">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> INTELLIGENCE · ANALYTICS &amp; PATTERNS
          </p>
          <h1 className="page-title">Progress &amp; Insights</h1>
          <p className="page-subtitle">
            Honest productivity metrics, recovery effectiveness, and evidence-backed procrastination pattern detection from your stored history.
          </p>
        </div>
      </div>

      {error && <p role="alert" className="error-text">{error}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          ["Task Completion", `${m.task_completion_rate ?? 0}%`, `${m.completed_tasks ?? 0}/${m.total_tasks ?? 0} tasks`, CheckCircle2],
          ["Goal Completion", `${m.goal_completion_rate ?? 0}%`, `${m.completed_goals ?? 0}/${m.total_goals ?? 0} goals`, Target],
          [
            "Recovery Success",
            m.recovery_success_rate === null || m.recovery_success_rate === undefined ? "—" : `${m.recovery_success_rate}%`,
            `${m.recovery_attempts ?? 0} attempts`,
            RotateCcw,
          ],
          ["AI Coach Analyses", m.total_analyses ?? 0, "Total diagnosed goals", BarChart3],
        ].map(([label, val, sub, Icon]) => (
          <div key={label} className="card !p-4">
            <div className="flex items-center justify-between">
              <span className="pixel">{label}</span>
              <span className="stat-icon !w-8 !h-8">
                <Icon size={15} />
              </span>
            </div>
            <p className="mt-2.5 text-2xl font-extrabold text-[var(--text)]">{val}</p>
            <p className="text-[11px] text-[var(--muted)] mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card space-y-3">
          <h2 className="section-title">14-Day Completion Trend</h2>
          <TrendBarChart data={data?.daily_trend || []} />
        </div>

        <div className="card space-y-3">
          <h2 className="section-title">Common Blockers</h2>
          {!data?.common_blockers?.length ? (
            <p className="text-xs text-[var(--muted)] py-6">No blocker diagnoses recorded yet.</p>
          ) : (
            <div className="space-y-3 pt-1">
              {data.common_blockers.map((b) => (
                <div key={b.blocker} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="capitalize font-semibold text-[var(--text)]">{b.blocker}</span>
                    <span className="text-[var(--muted)]">{b.count} session(s)</span>
                  </div>
                  <div className="h-2 rounded-full bg-amber-950/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-orange-600"
                      style={{ width: `${Math.round((b.count / maxBlocker) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-orange-700" />
          <h2 className="section-title">Procrastination Pattern Detection</h2>
        </div>

        {data?.insufficient_data ? (
          <div className="rounded-xl nested-box p-4 flex items-start gap-3 text-xs text-[var(--text-soft)]">
            <Info size={16} className="text-sky-700 shrink-0 mt-0.5" />
            <p>{data.insufficient_data_note}</p>
          </div>
        ) : !data?.patterns?.length ? (
          <p className="text-xs text-[var(--muted)]">
            No strong procrastination pattern detected across your current records.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.patterns.map((p) => (
              <div key={p.id} className="rounded-xl border border-orange-300 bg-orange-50/70 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--text)]">{p.title}</h3>
                  <span className="badge badge-orange">{p.evidence_count} signals</span>
                </div>
                <p className="text-xs text-[var(--text-soft)]">{p.description}</p>
                {p.evidence_examples?.length > 0 && (
                  <ul className="text-[11px] text-[var(--muted)] space-y-0.5 pt-1 border-t border-[var(--line)]">
                    {p.evidence_examples.map((ex, i) => (
                      <li key={i} className="truncate">• {ex}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card space-y-3">
        <h2 className="section-title">Most Effective Strategies</h2>
        {!data?.effective_strategies?.length ? (
          <p className="text-xs text-[var(--muted)]">
            Complete 5-minute restarts or log successful approaches in Personal Memory to see what works best for you.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.effective_strategies.map((st, idx) => (
              <div key={idx} className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-3.5">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="badge badge-green">{st.source}</span>
                  <span className="text-[11px] text-[var(--muted)] truncate">{st.context}</span>
                </div>
                <p className="text-xs font-semibold text-[var(--text)]">{st.strategy}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
