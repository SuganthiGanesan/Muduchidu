import { useState } from "react";
import { CalendarCheck2, Sparkles } from "lucide-react";
import { apiFetch } from "../api";

export default function WeeklyReview() {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function review() {
    setBusy(true);
    setError("");
    try {
      const data = await apiFetch("/api/review", { method: "POST" });
      setText(data.review);
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="stat-icon">
            <CalendarCheck2 size={17} />
          </div>
          <div>
            <p className="pixel !text-[var(--orange-strong)]">SARVAM COWORK AGENT</p>
            <h2 className="section-title mt-0.5">Weekly review</h2>
            <p className="section-desc">
              A Sarvam Managed Agent reviews your tasks, spots recurring blockers, and suggests three next steps under 10 minutes.
            </p>
          </div>
        </div>

        <button type="button" className="btn btn-sm" disabled={busy} onClick={review}>
          <Sparkles size={14} /> {busy ? "Reviewing..." : "Review my week"}
        </button>
      </div>

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}

      {text && (
        <div className="rounded-xl nested-box p-4">
          <p className="pixel mb-2">WEEKLY REVIEW SUMMARY</p>
          <p className="whitespace-pre-wrap text-sm leading-6 text-[var(--text)]">{text}</p>
        </div>
      )}
    </section>
  );
}
