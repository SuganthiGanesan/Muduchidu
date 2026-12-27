import { useState } from "react";
import { AlertCircle, History, Play, RotateCcw, Sparkles } from "lucide-react";
import { askStuckQuestion, recoverTask } from "../api";
import SarvamTrace from "./SarvamTrace";
import { Mic } from "./Voice";

export default function Recovery({ task, onChange, onStart, onOpenRestartModal }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [latestPlan, setLatestPlan] = useState(null);
  const history = (() => {
    try {
      return JSON.parse(task.history || "[]");
    } catch {
      return [];
    }
  })();

  async function runWork(work) {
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
    return (
      <p className="text-xs font-medium text-emerald-700">
        Completed. Nice progress — switch back to Pending if you need to revisit this task.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          className="btn btn-sm"
          onClick={() => {
            if (onStart) onStart();
            if (onOpenRestartModal) {
              onOpenRestartModal({
                title: task.title,
                taskId: task.id,
                whyEasier: "Starting a 5-minute sprint reduces resistance.",
                smallerSteps: latestPlan?.smaller_steps || [],
                attemptId: latestPlan?.attempt_id || null,
              });
            }
          }}
        >
          <Play size={13} /> 5-Min Restart
        </button>

        <button
          className="btn btn-secondary btn-sm"
          disabled={busy}
          onClick={() =>
            runWork(async () => {
              const res = await askStuckQuestion(task.id);
              setQuestion(res.question);
              setLatestPlan(null);
            })
          }
        >
          <RotateCcw size={13} /> I&apos;m still stuck
        </button>
      </div>

      {question && (
        <div className="rounded-xl border border-violet-300 bg-violet-50/70 p-4 space-y-3">
          <p className="pixel !text-violet-700">RECOVERY CHECK-IN</p>
          <p className="text-sm font-semibold leading-6 text-[var(--text)]">{question}</p>
          <textarea
            aria-label="What stopped you"
            className="field min-h-20"
            maxLength={2000}
            placeholder="Describe what got in the way this time..."
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Mic onText={(t) => setAnswer((old) => `${old} ${t}`.trim())} label="Speak answer" />
            <button
              className="btn btn-sm"
              disabled={busy || !answer.trim()}
              onClick={() =>
                runWork(async () => {
                  const plan = await recoverTask(task.id, {
                    question: question.slice(0, 500),
                    answer,
                  });
                  setLatestPlan(plan);
                  setQuestion("");
                  setAnswer("");
                  if (onChange) await onChange();
                })
              }
            >
              {busy ? "Diagnosing a different angle..." : "Generate 5-min recovery"}
            </button>
          </div>
        </div>
      )}

      {latestPlan && (
        <div className="rounded-xl border border-orange-300 bg-orange-50/80 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="pixel !text-orange-700 flex items-center gap-1.5">
              <Sparkles size={12} /> NEW RECOVERY ACTION
            </span>
            <span className={`badge ${latestPlan.same_blocker ? "badge-amber" : "badge-blue"}`}>
              {latestPlan.same_blocker ? `Recurring: ${latestPlan.blocker}` : `New blocker: ${latestPlan.blocker}`}
            </span>
          </div>
          <p className="text-sm font-bold text-[var(--text)]">{latestPlan.action}</p>
          {latestPlan.different_approach && (
            <p className="text-xs text-[var(--text-soft)]">
              <span className="font-bold text-orange-800">Why we switched strategies:</span>{" "}
              {latestPlan.different_approach}
            </p>
          )}
          <p className="text-xs text-[var(--muted)]">{latestPlan.why_easier}</p>
          <SarvamTrace trace={latestPlan.trace} />
          {latestPlan.smaller_steps?.length > 0 && (
            <ul className="space-y-1 pt-1">
              {latestPlan.smaller_steps.map((s, idx) => (
                <li key={idx} className="text-xs text-[var(--text-soft)]">
                  {idx + 1}. {s}
                </li>
              ))}
            </ul>
          )}
          {onOpenRestartModal && (
            <button
              className="btn btn-sm mt-1"
              onClick={() =>
                onOpenRestartModal({
                  title: latestPlan.action,
                  taskId: task.id,
                  attemptId: latestPlan.attempt_id,
                  whyEasier: latestPlan.why_easier,
                  smallerSteps: latestPlan.smaller_steps,
                })
              }
            >
              <Play size={13} /> Start 5-Min Timer Now
            </button>
          )}
        </div>
      )}

      {busy && (
        <p role="status" className="text-xs text-[var(--muted)]">
          Comparing with your previous blockers and crafting a smaller restart...
        </p>
      )}
      {error && (
        <p role="alert" className="flex items-center gap-2 text-xs text-rose-700">
          <AlertCircle size={14} /> {error}
        </p>
      )}

      {history.length > 0 && (
        <details className="rounded-lg nested-box p-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[10px] font-bold tracking-wider text-[var(--muted)] uppercase">
            <History size={13} /> Recovery History ({history.length})
          </summary>
          <ul className="mt-2.5 space-y-2">
            {history.map((h, i) => (
              <li key={i} className="text-xs leading-5 text-[var(--muted)]">
                <span className="text-[var(--text)] font-medium">{h.blocker}</span>{" "}
                <span className="text-orange-700">→</span> {h.action}
                {h.model && <span className="ml-1.5 text-[10px] text-[var(--muted)]">[{h.model}]</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
