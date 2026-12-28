import { useEffect, useState } from "react";
import { CheckCircle2, Pause, Play, RotateCcw, Sparkles, Timer, X } from "lucide-react";
import { getRecoveryAttempts, recordRecoveryOutcome, updateTask } from "../api";
import { Speak } from "./Voice";

export default function FiveMinuteRestartModal({ session, settings, onClose, onCompleted, onStillStuck }) {
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusNote, setStatusNote] = useState("");
  const [history, setHistory] = useState([]);

  useEffect(() => {
    setSecondsLeft(300);
    setRunning(false);
    setStatusNote("");
    getRecoveryAttempts().then(setHistory).catch(() => {});
  }, [session?.title, session?.attemptId]);

  useEffect(() => {
    if (!running || secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [running, secondsLeft]);

  useEffect(() => {
    if (secondsLeft === 0 && running) setRunning(false);
  }, [secondsLeft, running]);

  if (!session) return null;

  const elapsed = 300 - secondsLeft;
  const pct = Math.round((elapsed / 300) * 100);
  const radius = 58;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ - (elapsed / 300) * circ;
  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, "0");

  async function markComplete() {
    setBusy(true);
    setRunning(false);
    try {
      if (session.attemptId) {
        await recordRecoveryOutcome(session.attemptId, {
          outcome: "completed",
          duration_seconds: Math.max(10, elapsed),
        });
      }
      if (session.taskId) {
        await updateTask(session.taskId, { status: "Completed" }).catch(() => {});
      }
      setStatusNote("Logged as completed. Personal memory updated with what worked.");
      if (onCompleted) await onCompleted();
    } catch (e) {
      setStatusNote(e.message);
    }
    setBusy(false);
  }

  async function markStuckAgain() {
    setBusy(true);
    setRunning(false);
    try {
      if (session.attemptId) {
        await recordRecoveryOutcome(session.attemptId, {
          outcome: "stuck_again",
          duration_seconds: elapsed,
        });
      }
      if (onStillStuck) onStillStuck(session);
    } catch (e) {
      setStatusNote(e.message);
    }
    setBusy(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4">
      <div className="panel w-full max-w-xl max-h-[90vh] overflow-y-auto space-y-5 border border-orange-500/30">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow !mb-1">
              <Sparkles size={12} /> FIVE-MINUTE RESTART
            </p>
            <h2 className="text-lg font-bold text-[var(--text)]">{session.title}</h2>
            {session.whyEasier && <p className="mt-1 text-xs text-[var(--muted)]">{session.whyEasier}</p>}
          </div>
          <button className="icon-button" aria-label="Close five minute restart" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-6 rounded-xl nested-box p-5">
          <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 140 140" className="w-36 h-36 -rotate-90">
              <circle cx="70" cy="70" r={radius} fill="none" stroke="rgba(102,82,54,0.16)" strokeWidth="10" />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={secondsLeft === 0 ? "#0f8a5f" : "#e25f1c"}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={dashOffset}
                style={{ transition: "stroke-dashoffset 0.5s ease" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-extrabold tracking-tight text-[var(--text)]">
                {mins}:{secs}
              </span>
              <span className="text-[10px] font-semibold text-[var(--muted)]">{pct}% elapsed</span>
            </div>
          </div>

          <div className="flex-1 space-y-3 text-center sm:text-left">
            <p className="text-xs leading-5 text-[var(--text-soft)]">
              You only need to work on this micro-step for 5 minutes. Starting lowers resistance — stop or keep going when the timer ends.
            </p>
            <div className="flex flex-wrap justify-center sm:justify-start gap-2">
              <button
                className="btn btn-sm"
                onClick={() => {
                  if (secondsLeft === 0) setSecondsLeft(300);
                  setRunning((r) => !r);
                }}
              >
                {running ? <><Pause size={13} /> Pause</> : <><Play size={13} /> {secondsLeft === 300 ? "Start 5 min" : "Resume"}</>}
              </button>
              <button
                className="btn btn-sm btn-secondary"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(300);
                }}
              >
                <RotateCcw size={13} /> Reset
              </button>
            </div>
            <Speak
              text={session.title}
              language={settings?.preferred_language || "English"}
              speaker={settings?.voice_speaker || "shubh_en_recovery"}
              label="Hear step (Bulbul)"
            />
          </div>
        </div>

        {session.smallerSteps?.length > 0 && (
          <div className="rounded-xl nested-box p-4">
            <p className="pixel mb-2">MICRO-STEPS</p>
            <ul className="space-y-1.5">
              {session.smallerSteps.map((s, idx) => (
                <li key={idx} className="text-xs text-[var(--text-soft)] flex items-start gap-2">
                  <span className="text-orange-700 font-bold">{idx + 1}.</span> {s}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--line)]">
          <button className="btn btn-sm btn-secondary" disabled={busy} onClick={markStuckAgain}>
            <Timer size={13} /> Still stuck — try different angle
          </button>
          <button className="btn btn-sm" disabled={busy} onClick={markComplete}>
            <CheckCircle2 size={14} /> Completed 5-min restart
          </button>
        </div>

        {statusNote && (
          <p role="status" className="text-xs text-emerald-700 font-semibold">
            {statusNote}
          </p>
        )}

        {history.length > 0 && (
          <details className="rounded-xl nested-box p-3">
            <summary className="cursor-pointer text-[11px] font-bold tracking-wider text-[var(--muted)] uppercase">
              Recent Recovery History ({history.length})
            </summary>
            <ul className="mt-2.5 space-y-2 max-h-40 overflow-y-auto">
              {history.slice(0, 8).map((h) => (
                <li key={h.id} className="text-xs text-[var(--text-soft)] flex items-center justify-between gap-2 border-b border-[var(--line)] pb-1.5">
                  <span className="truncate">{h.micro_action}</span>
                  <span className={`badge ${h.outcome === "completed" ? "badge-green" : h.outcome === "stuck_again" ? "badge-rose" : "badge-amber"}`}>
                    {h.outcome}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}
