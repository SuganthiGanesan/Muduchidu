import { useEffect, useState } from "react";
import { Brain, CheckCircle2, Plus, Sparkles, ThumbsDown, Trash2 } from "lucide-react";
import { addMemoryItem, clearMemoryItems, deleteMemoryItem, getMemory } from "../api";

export default function Memory() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [kind, setKind] = useState("preference");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  async function load() {
    try {
      setData(await getMemory());
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    try {
      await addMemoryItem({ kind, title: title.trim(), content: content.trim() });
      setTitle("");
      setContent("");
      await load();
    } catch (e2) {
      setError(e2.message);
    }
  }

  return (
    <section className="space-y-6">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> INTELLIGENCE · PERSONAL MEMORY
          </p>
          <h1 className="page-title">Personal Memory</h1>
          <p className="page-subtitle">
            MUDICHIDU remembers what worked, what stalled, and your personal preferences so AI Coach adapts future advice automatically.
          </p>
        </div>
        {data?.items?.length > 0 && (
          <button
            className="btn btn-secondary btn-sm"
            onClick={async () => {
              await clearMemoryItems();
              load();
            }}
          >
            <Trash2 size={13} /> Clear saved memory notes
          </button>
        )}
      </div>

      {error && <p role="alert" className="error-text">{error}</p>}

      {data?.memory_insights?.length > 0 && (
        <div className="panel !border-violet-300 bg-violet-50/70 space-y-2">
          <p className="pixel !text-violet-700 flex items-center gap-1.5">
            <Sparkles size={12} /> MEMORY INSIGHTS
          </p>
          <ul className="space-y-1 text-xs text-[var(--text)]">
            {data.memory_insights.map((ins, i) => (
              <li key={i}>• {ins}</li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={handleAdd} className="panel space-y-3">
        <p className="pixel">TEACH MUDICHIDU A PERSONAL STRATEGY OR PREFERENCE</p>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <select aria-label="Memory type" className="field" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="preference">Preference</option>
            <option value="worked">Strategy that worked</option>
            <option value="failed">Approach that failed</option>
            <option value="note">General note</option>
          </select>
          <input
            aria-label="Memory title"
            className="field"
            placeholder="Short title (e.g., Morning deep work)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            aria-label="Memory detail"
            className="field md:col-span-2"
            placeholder="What should MUDICHIDU remember when you submit new goals?"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-sm" disabled={!title.trim() || !content.trim()}>
          <Plus size={14} /> Save to Personal Memory
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-700" />
            <h2 className="section-title">What Worked ({data?.worked_strategies?.length || 0})</h2>
          </div>
          {!data?.worked_strategies?.length ? (
            <p className="text-xs text-[var(--muted)]">Complete a 5-minute restart or add a strategy that worked.</p>
          ) : (
            <ul className="space-y-2.5">
              {data.worked_strategies.map((m) => (
                <li key={m.id} className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-3 flex justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[var(--text)]">{m.title}</p>
                    <p className="text-xs text-[var(--text-soft)] mt-0.5">{m.content}</p>
                  </div>
                  {!m.readonly && (
                    <button
                      className="icon-button !w-7 !h-7 text-[var(--muted)] hover:text-rose-700"
                      onClick={async () => {
                        await deleteMemoryItem(m.id);
                        load();
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card space-y-3">
          <div className="flex items-center gap-2">
            <ThumbsDown size={16} className="text-rose-700" />
            <h2 className="section-title">Approaches That Stalled ({data?.unsuccessful_strategies?.length || 0})</h2>
          </div>
          {!data?.unsuccessful_strategies?.length ? (
            <p className="text-xs text-[var(--muted)]">No unsuccessful recovery approaches logged yet.</p>
          ) : (
            <ul className="space-y-2.5">
              {data.unsuccessful_strategies.map((m) => (
                <li key={m.id} className="rounded-xl border border-rose-300 bg-rose-50/70 p-3 flex justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[var(--text)]">{m.title}</p>
                    <p className="text-xs text-[var(--text-soft)] mt-0.5">{m.content}</p>
                  </div>
                  {!m.readonly && (
                    <button
                      className="icon-button !w-7 !h-7 text-[var(--muted)] hover:text-rose-700"
                      onClick={async () => {
                        await deleteMemoryItem(m.id);
                        load();
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card space-y-3">
          <div className="flex items-center gap-2">
            <Brain size={16} className="text-orange-700" />
            <h2 className="section-title">Preferences &amp; Rules ({data?.preferences?.length || 0})</h2>
          </div>
          {!data?.preferences?.length ? (
            <p className="text-xs text-[var(--muted)]">Save your work style preferences above.</p>
          ) : (
            <ul className="space-y-2">
              {data.preferences.map((m) => (
                <li key={m.id} className="rounded-xl nested-box p-3 flex justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[var(--text)]">{m.title}</p>
                    <p className="text-xs text-[var(--muted)] mt-0.5">{m.content}</p>
                  </div>
                  <button
                    className="icon-button !w-7 !h-7 text-[var(--muted)] hover:text-rose-700"
                    onClick={async () => {
                      await deleteMemoryItem(m.id);
                      load();
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card space-y-3">
          <h2 className="section-title">Completed Milestones &amp; Tasks ({data?.completed_tasks?.length || 0})</h2>
          {!data?.completed_tasks?.length ? (
            <p className="text-xs text-[var(--muted)]">Completed tasks appear here as positive memory anchors.</p>
          ) : (
            <ul className="space-y-2 max-h-60 overflow-y-auto">
              {data.completed_tasks.map((t) => (
                <li key={t.id} className="rounded-lg nested-box px-3 py-2 flex items-center justify-between text-xs">
                  <span className="text-[var(--text)] truncate">{t.title}</span>
                  <span className="badge badge-green">Completed</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
