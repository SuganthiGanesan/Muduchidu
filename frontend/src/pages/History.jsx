import { useEffect, useState } from "react";
import { History as HistoryIcon, Search, Trash2 } from "lucide-react";
import { clearHistoryItems, deleteHistoryItem, getHistory } from "../api";

const BLOCKER_FILTERS = ["All", "knowledge", "resource", "complexity", "execution", "decision", "unclear"];

export default function History() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [blockerFilter, setBlockerFilter] = useState("All");
  const [error, setError] = useState("");

  async function load() {
    try {
      setRows(await getHistory());
      setError("");
    } catch {
      setError("Could not load history. Is the backend running?");
    }
  }

  useEffect(() => {
    load();
  }, []);

  const shown = rows.filter((r) => {
    if (blockerFilter !== "All" && r.blocker !== blockerFilter) return false;
    return `${r.goal} ${r.blocker} ${r.reason}`.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <section className="space-y-6">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> INTELLIGENCE · PERSONAL LEARNING LOOP
          </p>
          <h1 className="page-title">Blocker History</h1>
          <p className="page-subtitle">
            Review past goals, diagnosed blockers, and Sarvam Prism classifications to spot recurring friction.
          </p>
        </div>
        {rows.length > 0 && (
          <button
            className="btn btn-secondary btn-sm"
            onClick={async () => {
              await clearHistoryItems();
              load();
            }}
          >
            <Trash2 size={14} /> Clear history
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {BLOCKER_FILTERS.map((b) => (
            <button
              key={b}
              className={`btn btn-sm capitalize ${blockerFilter === b ? "" : "btn-secondary"}`}
              onClick={() => setBlockerFilter(b)}
            >
              {b}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" size={15} />
          <input
            aria-label="Search history"
            className="field !pl-9 !py-2 text-xs"
            placeholder="Search goals, blockers or reasons..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {error && <p role="alert" className="error-text">{error}</p>}

      {!shown.length && !error ? (
        <div className="empty-state">
          <div className="empty-icon">
            <HistoryIcon size={20} />
          </div>
          <strong className="block mb-1 text-[var(--text)]">No history to show</strong>
          {rows.length ? "Try clearing the filter or search query." : "Your previous goal analyses will appear here."}
        </div>
      ) : (
        <div className="grid gap-3">
          {shown.map((r) => (
            <article key={r.id} className="card space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
                <div className="flex items-center gap-2">
                  <span className="badge badge-orange">{r.blocker}</span>
                  {r.prism_type && (
                    <span className="badge badge-blue">
                      Prism: {r.prism_type} ({Math.round((r.prism_probability || 0) * 100)}%)
                    </span>
                  )}
                  {r.language && <span className="badge">{r.language}</span>}
                </div>
                <time>{(r.created || "").slice(0, 10)}</time>
              </div>
              <h2 className="text-sm font-bold text-[var(--text)]">{r.goal}</h2>
              <p className="text-xs leading-5 text-[var(--muted)]">{r.reason}</p>
              <div className="pt-1">
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={async () => {
                    await deleteHistoryItem(r.id);
                    load();
                  }}
                >
                  <Trash2 size={12} /> Delete entry
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
