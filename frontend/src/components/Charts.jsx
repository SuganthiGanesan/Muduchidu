export function WeeklyBarChart({ data = [] }) {
  const max = Math.max(1, ...data.map((d) => (d.completed || 0) + (d.sessions || 0)));
  if (!data.length) return <p className="text-xs text-[var(--muted)]">No weekly data yet.</p>;

  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between gap-2 h-40 pt-4">
        {data.map((d) => {
          const total = (d.completed || 0) + (d.sessions || 0);
          const compH = Math.round(((d.completed || 0) / max) * 112);
          const sessH = Math.round(((d.sessions || 0) / max) * 112);
          return (
            <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5 group">
              <div className="text-[10px] text-[var(--muted)] opacity-0 group-hover:opacity-100 transition-opacity">
                {total}
              </div>
              <div className="w-full max-w-[30px] h-28 flex flex-col justify-end gap-0.5 rounded-md nested-box p-1">
                {sessH > 0 && (
                  <div
                    title={`${d.sessions} AI analyses`}
                    style={{ height: `${Math.max(4, sessH)}px` }}
                    className="w-full rounded-sm bg-sky-600/80 transition-all"
                  />
                )}
                {compH > 0 && (
                  <div
                    title={`${d.completed} completed tasks`}
                    style={{ height: `${Math.max(4, compH)}px` }}
                    className="w-full rounded-sm bg-orange-600 transition-all"
                  />
                )}
              </div>
              <span className="text-[10px] font-medium text-[var(--muted)]">{d.label}</span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--muted)] pt-1 border-t border-[var(--line)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-orange-600" /> Tasks completed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-sky-600/80" /> Coach analyses
        </span>
      </div>
    </div>
  );
}

export function TaskBreakdownDonut({ breakdown = {} }) {
  const pending = breakdown.pending || 0;
  const inProgress = breakdown.in_progress || 0;
  const completed = breakdown.completed || 0;
  const total = pending + inProgress + completed;

  const segments = [
    { label: "Completed", value: completed, color: "#0f8a5f" },
    { label: "In Progress", value: inProgress, color: "#e25f1c" },
    { label: "Pending", value: pending, color: "#2563eb" },
  ];

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative w-28 h-28 flex items-center justify-center shrink-0">
        <svg viewBox="0 0 110 110" className="w-28 h-28 -rotate-90">
          <circle cx="55" cy="55" r={radius} fill="none" stroke="rgba(102,82,54,0.14)" strokeWidth="12" />
          {total > 0 &&
            segments.map((seg) => {
              if (!seg.value) return null;
              const len = (seg.value / total) * circumference;
              const el = (
                <circle
                  key={seg.label}
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="12"
                  strokeDasharray={`${len} ${circumference - len}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                />
              );
              offset += len;
              return el;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-lg font-extrabold text-[var(--text)]">{total}</span>
          <span className="text-[10px] text-[var(--muted)]">Tasks</span>
        </div>
      </div>

      <div className="flex-1 min-w-[150px] space-y-2">
        {segments.map((seg) => {
          const pct = total ? Math.round((seg.value / total) * 100) : 0;
          return (
            <div key={seg.label} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-[var(--text-soft)]">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: seg.color }} />
                {seg.label}
              </span>
              <span className="font-semibold text-[var(--text)]">
                {seg.value} <span className="text-[var(--muted)]">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TrendBarChart({ data = [] }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.completed || 0, d.analyses || 0)));
  if (!data.length) return <p className="text-xs text-[var(--muted)]">No trend data yet.</p>;

  return (
    <div className="space-y-2">
      <div className="flex items-end gap-1.5 h-36 pt-3">
        {data.map((d) => {
          const h = Math.round(((d.completed || 0) / max) * 100);
          return (
            <div key={d.date} className="flex-1 flex flex-col items-center gap-1 group">
              <div className="w-full h-24 flex items-end justify-center rounded nested-box p-0.5">
                <div
                  title={`${d.label}: ${d.completed} completed, ${d.analyses} analyses`}
                  style={{ height: `${d.completed ? Math.max(8, h) : 0}%` }}
                  className="w-full max-w-[16px] rounded-sm bg-emerald-600/85 transition-all"
                />
              </div>
              <span className="text-[9px] text-[var(--muted)] truncate w-full text-center">
                {d.label.split(" ")[1]}
              </span>
            </div>
          );
        })}
      </div>
      <p className="text-[11px] text-[var(--muted)]">Daily completed tasks over the last 14 days</p>
    </div>
  );
}
