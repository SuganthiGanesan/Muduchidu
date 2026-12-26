import { useEffect, useState } from "react";
import { Calendar, CheckCircle2, Clock, Plus, Sparkles, Trash2 } from "lucide-react";
import {
  createScheduleBlock, deleteScheduleBlock, getSchedule,
  recommendSchedule, updateScheduleBlock,
} from "../api";

function getWeekDates(baseDateStr) {
  const base = new Date(`${baseDateStr}T00:00:00`);
  const day = base.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const start = new Date(base);
  start.setDate(base.getDate() + mondayOffset);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

export default function Scheduler({ settings }) {
  const today = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(today);
  const [viewMode, setViewMode] = useState("daily");
  const [blocks, setBlocks] = useState([]);
  const [openTasks, setOpenTasks] = useState([]);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  // Form
  const [taskId, setTaskId] = useState("");
  const [title, setTitle] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("09:30");

  // AI recommendation
  const [aiOrder, setAiOrder] = useState(null);
  const [recBusy, setRecBusy] = useState(false);

  async function load() {
    try {
      const data = await getSchedule();
      setBlocks(data.blocks || []);
      setOpenTasks(data.open_tasks || []);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAddBlock(e) {
    e.preventDefault();
    setError("");
    setNote("");
    const chosenTask = openTasks.find((t) => String(t.id) === String(taskId));
    const finalTitle = title.trim() || chosenTask?.title;
    if (!finalTitle) return;
    try {
      await createScheduleBlock({
        task_id: chosenTask ? chosenTask.id : null,
        title: finalTitle,
        block_date: selectedDate,
        start_time: startTime,
        end_time: endTime,
      });
      setTitle("");
      setTaskId("");
      await load();
    } catch (e2) {
      setError(e2.message);
    }
  }

  async function handleRecommend() {
    setRecBusy(true);
    setError("");
    try {
      setAiOrder(await recommendSchedule(settings?.preferred_language || "English"));
    } catch (e) {
      setError(e.message);
    }
    setRecBusy(false);
  }

  function findNextFreeSlot(dateStr, minutes = 30) {
    const dayBlocks = blocks
      .filter((b) => b.block_date === dateStr)
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
    let cur = 9 * 60;
    const endOfDay = 21 * 60;
    for (const b of dayBlocks) {
      const [sh, sm] = b.start_time.split(":").map(Number);
      const [eh, em] = b.end_time.split(":").map(Number);
      const bs = sh * 60 + sm;
      const be = eh * 60 + em;
      if (cur + minutes <= bs) break;
      if (cur < be) cur = be;
    }
    if (cur + minutes > endOfDay) return null;
    const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    return { start: fmt(cur), end: fmt(cur + minutes) };
  }

  async function autoScheduleTask(t) {
    const slot = findNextFreeSlot(selectedDate, Math.min(60, Math.max(15, t.estimated_minutes || 30)));
    if (!slot) {
      setError(`No free time slot left on ${selectedDate} between 09:00 and 21:00.`);
      return;
    }
    try {
      await createScheduleBlock({
        task_id: t.id,
        title: t.title,
        block_date: selectedDate,
        start_time: slot.start,
        end_time: slot.end,
      });
      setNote(`Scheduled '${t.title}' at ${slot.start}–${slot.end} on ${selectedDate}.`);
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  const dailyBlocks = blocks.filter((b) => b.block_date === selectedDate);
  const weekDates = getWeekDates(selectedDate);

  return (
    <section className="space-y-6">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> PRODUCTIVITY · TIME BLOCKING
          </p>
          <h1 className="page-title">Smart Scheduler</h1>
          <p className="page-subtitle">
            Plan conflict-free daily and weekly time blocks, view deadlines, and get AI-recommended task ordering. Persisted locally in MUDICHIDU.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            className={`btn btn-sm ${viewMode === "daily" ? "" : "btn-secondary"}`}
            onClick={() => setViewMode("daily")}
          >
            Daily
          </button>
          <button
            className={`btn btn-sm ${viewMode === "weekly" ? "" : "btn-secondary"}`}
            onClick={() => setViewMode("weekly")}
          >
            Weekly
          </button>
          <input
            aria-label="Selected date"
            type="date"
            className="field !w-auto !py-1.5 text-xs"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>
      </div>

      <form onSubmit={handleAddBlock} className="panel space-y-3">
        <p className="pixel">ADD TIME BLOCK FOR {selectedDate}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="field-label" htmlFor="sched-task">Link open task</label>
            <select
              id="sched-task"
              className="field"
              value={taskId}
              onChange={(e) => {
                setTaskId(e.target.value);
                const found = openTasks.find((t) => String(t.id) === e.target.value);
                if (found && !title) setTitle(found.title);
              }}
            >
              <option value="">Custom block...</option>
              {openTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.priority})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="sched-title">Block title</label>
            <input
              id="sched-title"
              className="field"
              placeholder="Deep focus on..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="sched-start">Start time</label>
            <input id="sched-start" type="time" className="field" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div>
            <label className="field-label" htmlFor="sched-end">End time</label>
            <input id="sched-end" type="time" className="field" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
          <button type="submit" className="btn w-full" disabled={!title.trim() && !taskId}>
            <Plus size={15} /> Schedule Block
          </button>
        </div>
      </form>

      {error && <p role="alert" className="error-text">{error}</p>}
      {note && <p role="status" className="text-xs text-emerald-300">{note}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="section-title flex items-center gap-2">
              <Calendar size={16} className="text-orange-700" />
              {viewMode === "daily" ? `Schedule for ${selectedDate}` : "Weekly Schedule"}
            </h2>
          </div>

          {viewMode === "daily" ? (
            !dailyBlocks.length ? (
              <p className="text-xs text-[var(--muted)] py-6 text-center">
                No time blocks scheduled for {selectedDate}. Add one above or use AI recommendations on the right.
              </p>
            ) : (
              <div className="space-y-2.5">
                {dailyBlocks.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl nested-box px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="badge badge-orange shrink-0">
                        <Clock size={11} /> {b.start_time}–{b.end_time}
                      </span>
                      <p className={`text-xs font-semibold truncate ${b.status === "Completed" ? "line-through text-[var(--muted)]" : "text-[var(--text)]"}`}>
                        {b.title}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={async () => {
                          await updateScheduleBlock(b.id, {
                            status: b.status === "Completed" ? "Scheduled" : "Completed",
                          });
                          load();
                        }}
                      >
                        <CheckCircle2 size={12} /> {b.status === "Completed" ? "Reopen" : "Complete"}
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={async () => {
                          await deleteScheduleBlock(b.id);
                          load();
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-7 gap-2.5">
              {weekDates.map((d) => {
                const dayList = blocks.filter((b) => b.block_date === d);
                return (
                  <div
                    key={d}
                    className={`rounded-xl border p-2.5 space-y-2 ${d === selectedDate ? "border-orange-400 bg-orange-50/80" : "border-[var(--line)] bg-[var(--nested-bg)]"}`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDate(d)}
                      className="text-left w-full text-[11px] font-bold text-[var(--text)]"
                    >
                      {new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                    </button>
                    {!dayList.length ? (
                      <p className="text-[10px] text-[var(--muted)]">Free</p>
                    ) : (
                      dayList.map((b) => (
                        <div key={b.id} className="rounded-lg bg-white border border-[var(--line)] p-2 text-[11px]">
                          <p className="text-orange-700 font-bold">{b.start_time}–{b.end_time}</p>
                          <p className="text-[var(--text)] truncate">{b.title}</p>
                        </div>
                      ))
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="section-title">AI Suggested Order</h2>
              <p className="section-desc">Prioritized by deadlines &amp; urgency</p>
            </div>
            <button className="btn btn-secondary btn-sm" disabled={recBusy} onClick={handleRecommend}>
              <Sparkles size={13} /> {recBusy ? "Ordering..." : "Recommend"}
            </button>
          </div>

          {aiOrder?.rationale && (
            <p className="text-xs text-[var(--text-soft)] rounded-xl nested-box p-3">
              {aiOrder.rationale}
            </p>
          )}

          <div className="space-y-2">
            {(aiOrder?.ordered_tasks || openTasks).slice(0, 7).map((t, idx) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-xl nested-box px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text)] truncate">
                    {idx + 1}. {t.title}
                  </p>
                  <p className="text-[10px] text-[var(--muted)]">
                    {t.priority} {t.due_at ? `· Due ${new Date(t.due_at).toLocaleDateString()}` : ""}
                  </p>
                </div>
                <button className="btn btn-secondary btn-sm shrink-0" onClick={() => autoScheduleTask(t)}>
                  Auto-slot
                </button>
              </div>
            ))}
            {!openTasks.length && <p className="text-xs text-[var(--muted)]">No open tasks to schedule.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
