import { useEffect, useState } from "react";

async function post(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.detail || "Request failed.");
  return data;
}

export default function Recovery({ task, onChange, onStart }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [left, setLeft] = useState(null);
  const history = JSON.parse(task.history || "[]");

  useEffect(() => {
    if (!left) return;
    const timer = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  async function attempt(work) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  if (task.status === "Completed") {
    return <p className="text-indigo-200">Done. To continue, set it back to Pending, or stop here.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" onClick={() => { setLeft(300); onStart(); }}>Start 5 minutes</button>
        <button className="btn" disabled={busy}
          onClick={() => attempt(async () => setQuestion((await post(`/api/tasks/${task.id}/stuck`)).question))}>
          I’m still stuck
        </button>
        {left !== null && (
          <span className="pixel" role="timer">
            {left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "TIME! MARK IT COMPLETED OR CARRY ON"}
          </span>
        )}
      </div>
      {question && (
        <>
          <p className="font-semibold">{question}</p>
          <textarea aria-label="What stopped you" className="field h-20" maxLength={2000}
            value={answer} onChange={(e) => setAnswer(e.target.value)} />
          <button className="btn" disabled={busy || !answer.trim()}
            onClick={() => attempt(async () => {
              await post(`/api/tasks/${task.id}/recover`, { question: question.slice(0, 500), answer });
              setQuestion("");
              setAnswer("");
              await onChange();
            })}>
            Give me a smaller step
          </button>
        </>
      )}
      {busy && <p role="status">Thinking...</p>}
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      {history.length > 0 && (
        <details>
          <summary className="pixel cursor-pointer">RECOVERY HISTORY ({history.length})</summary>
          <ul className="mt-2 space-y-2">
            {history.map((h, i) => <li key={i}>{h.blocker} → {h.action}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}
