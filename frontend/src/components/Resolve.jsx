import { useState } from "react";
import { ArrowRight, Copy, FileText, Play, Save } from "lucide-react";
import { createTask, LANGUAGES, resolveGoal, translateText } from "../api";
import DocumentUpload from "./DocumentUpload";
import DubMessage from "./DubMessage";
import SarvamTrace from "./SarvamTrace";
import { Mic } from "./Voice";

export default function Resolve({ goal, question, language, onStartRestart, onNavigate }) {
  const [answer, setAnswer] = useState("");
  const [doc, setDoc] = useState("");
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function prepare() {
    setBusy(true);
    setNote("");
    try {
      setDraft(await resolveGoal({ goal, question, answer, language, document: doc }));
    } catch (e) {
      setNote(e.message);
    }
    setBusy(false);
  }

  async function translate(target) {
    setBusy(true);
    setNote("");
    try {
      const data = await translateText(draft.content, target);
      setDraft({ ...draft, content: data.text });
    } catch (e) {
      setNote(e.message);
    }
    setBusy(false);
  }

  async function saveTask() {
    try {
      const res = await createTask({
        title: draft.next_step.slice(0, 200) || draft.title.slice(0, 200),
        notes: draft.content.slice(0, 8000),
        context: `Goal: ${goal}\nQuestion: ${question}\nAnswer: ${answer}`.slice(0, 6000),
        priority: "High",
      });
      setNote("Saved to My Tasks.");
      return res.id;
    } catch (e) {
      setNote(e.message || "Could not save the task.");
      return null;
    }
  }

  async function approve() {
    try {
      await navigator.clipboard.writeText(draft.content);
      setNote("Approved and copied. Nothing was sent automatically.");
    } catch {
      setNote("Could not copy automatically. Select the text and copy it.");
    }
  }

  return (
    <div className="card space-y-4 !border-orange-300">
      <div className="flex items-center gap-3">
        <div className="stat-icon">
          <FileText size={17} />
        </div>
        <div>
          <p className="pixel !text-orange-700">TURN CLARITY INTO ACTION</p>
          <h3 className="section-title mt-0.5">Answer the question to draft your fix</h3>
        </div>
      </div>

      <div>
        <label className="field-label" htmlFor="resolve-answer">
          YOUR ANSWER
        </label>
        <textarea
          id="resolve-answer"
          aria-label="Your answer"
          className="field h-24"
          maxLength={2000}
          placeholder="Answer the clarifying question above so MUDICHIDU can generate an actionable draft..."
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
        />
      </div>

      <DocumentUpload onText={setDoc} />

      <div className="flex flex-wrap items-center gap-3">
        <Mic path="/api/voice/dictate" label="Dictate a voice note" onText={(t) => setAnswer((old) => `${old} ${t}`.trim())} />
        <button className="btn btn-sm" disabled={busy || !answer.trim()} onClick={prepare}>
          {busy ? "Preparing your fix..." : <>Prepare my fix <ArrowRight size={14} /></>}
        </button>
      </div>

      {draft && (
        <div className="mt-4 space-y-4 border-t border-[var(--line)] pt-5">
          <div>
            <p className="pixel !text-emerald-700">YOUR PERSONAL ACTION DRAFT</p>
            <h3 className="mt-1.5 text-base font-bold text-[var(--text)]">{draft.title}</h3>
          </div>
          <SarvamTrace trace={draft.trace} />
          <textarea
            aria-label="Draft"
            className="field min-h-52"
            value={draft.content}
            onChange={(e) => setDraft({ ...draft, content: e.target.value })}
          />
          <div className="rounded-xl border border-orange-300 bg-orange-50/80 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="pixel !text-orange-700">YOUR NEXT STEP (10 MIN)</p>
              <p className="mt-1 text-sm text-[var(--text)]">{draft.next_step}</p>
            </div>
            {onStartRestart && (
              <button
                className="btn btn-sm"
                onClick={() =>
                  onStartRestart({
                    title: draft.next_step,
                    whyEasier: "Concrete first step extracted from your personalized draft.",
                  })
                }
              >
                <Play size={13} /> 5-Min Restart
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Translate draft"
              className="field !w-auto !min-w-44 !py-1.5 text-xs"
              value=""
              disabled={busy}
              onChange={(e) => translate(e.target.value)}
            >
              <option value="" disabled>
                Translate draft (Mayura)...
              </option>
              {LANGUAGES.filter((l) => l !== "Tanglish").map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
            <button className="btn btn-secondary btn-sm" onClick={saveTask}>
              <Save size={13} /> Save as task
            </button>
            <button className="btn btn-sm" onClick={approve}>
              <Copy size={13} /> Approve &amp; copy
            </button>
          </div>

          <DubMessage />
        </div>
      )}

      {note && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" className="text-xs font-medium text-emerald-700">
            {note}
          </p>
          {note.includes("Saved to My Tasks") && onNavigate && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate("tasks")}>
              Open My Tasks &amp; Recovery Loop
            </button>
          )}
        </div>
      )}
    </div>
  );
}
