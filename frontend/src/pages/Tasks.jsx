import { useEffect, useRef, useState } from "react";
import Recovery from "../components/Recovery";

export default function Tasks({ view }) {
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const notified = useRef(new Set());

  async function call(path = "", method = "GET", body) {
    const res = await fetch(`/api/tasks${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });
    if (!res.ok) throw new Error("Could not reach your tasks. Is the backend running?");
    return res.json();
  }

  async function act(...args) {
    try {
      if (args.length) await call(...args);
      setTasks(await call());
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    act();
    const timer = setInterval(() => act(), 20000);
    return () => clearInterval(timer);
  }, [view]);

  useEffect(() => {
    if (window.Notification?.permission !== "granted") return;
    tasks.filter((t) => t.overdue && !notified.current.has(t.id + t.remind_at)).forEach((t) => {
      notified.current.add(t.id + t.remind_at);
      new Notification("MUDICHIDU reminder", { body: t.title });
    });
  }, [tasks]);

  if (view === "coach") return null;

  const count = (test) => tasks.filter(test).length;
  const next = tasks.find((t) => t.overdue) || tasks.findLast((t) => t.status !== "Completed");
  const shown = view === "reminders" ? tasks.filter((t) => t.remind_at && t.status !== "Completed") : tasks;

  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold">
        {view === "hub" ? "Action Hub" : view === "reminders" ? "Reminders" : "My Tasks"}
      </h1>
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      {view === "hub" ? (
        <>
          <div className="grid grid-cols-2 gap-4">
            {[["Pending", count((t) => t.status === "Pending")],
              ["In progress", count((t) => t.status === "In Progress")],
              ["Completed", count((t) => t.status === "Completed")],
              ["Overdue", count((t) => t.overdue)]].map(([label, n]) => (
              <div key={label} className="card"><p className="pixel">{label}</p><p className="text-3xl font-bold">{n}</p></div>
            ))}
          </div>
          <div className="card">
            <p className="pixel">NEXT ACTION</p>
            <p className="mt-2 font-semibold">{next ? next.title : "Nothing pending. Ask the AI Coach for your next step."}</p>
          </div>
        </>
      ) : (
        <>
          {view === "tasks" && (
            <div className="flex gap-3">
              <input aria-label="New task" className="field" maxLength={200} placeholder="Add a task"
                value={title} onChange={(e) => setTitle(e.target.value)} />
              <button className="btn" disabled={!title.trim()}
                onClick={() => { act("", "POST", { title: title.trim() }); setTitle(""); }}>Add</button>
            </div>
          )}
          {view === "reminders" && (
            <button className="btn" onClick={() => window.Notification?.requestPermission()}>Allow notifications</button>
          )}
          {!shown.length && <p>{view === "reminders" ? "No reminders. Set a time on a task." : "No tasks yet."}</p>}
          {shown.map((t) => (
            <article key={t.id} className="card space-y-3">
              <h2 className="font-semibold">{t.title} {t.overdue && <span className="text-rose-300">(overdue)</span>}</h2>
              {t.notes && <p className="whitespace-pre-wrap text-indigo-200">{t.notes}</p>}
              {t.remind_at && <p className="pixel">REMIND: {new Date(t.remind_at).toLocaleString()}</p>}
              <div className="flex flex-wrap gap-3">
                <select aria-label="Status" className="field !w-auto !p-2" value={t.status}
                  onChange={(e) => act(`/${t.id}`, "PATCH", { status: e.target.value })}>
                  {["Pending", "In Progress", "Completed"].map((s) => <option key={s}>{s}</option>)}
                </select>
                <input aria-label="Reminder time" type="datetime-local" className="field !w-auto !p-2"
                  onChange={(e) => e.target.value && act(`/${t.id}`, "PATCH", { remind_at: new Date(e.target.value).toISOString() })} />
                {t.remind_at && (
                  <button className="btn" onClick={() => act(`/${t.id}`, "PATCH", { remind_at: new Date(Date.now() + 600000).toISOString() })}>Snooze 10 min</button>
                )}
                <button className="btn" onClick={() => act(`/${t.id}`, "DELETE")}>Delete</button>
              </div>
              <Recovery task={t} onChange={() => act()}
                onStart={() => act(`/${t.id}`, "PATCH", { status: "In Progress" })} />
            </article>
          ))}
        </>
      )}
    </section>
  );
}
