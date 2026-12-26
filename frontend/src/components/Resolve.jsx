import { useState } from "react";
import { resolveGoal } from "../api";
import { Mic } from "./Voice";

const box = "field";
const button = "btn";

export default function Resolve({ goal, question, language }) {
  const [answer, setAnswer] = useState("");
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function prepare() {
    setBusy(true);
    setNote("");
    try {
      setDraft(await resolveGoal({ goal, question, answer, language }));
    } catch (e) {
      setNote(e.message);
    }
    setBusy(false);
  }

  async function translate(target) {
    setBusy(true);
    setNote("");
    try {
      const res = await fetch("/api/voice/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: draft.content, language: target }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.detail || "Translation failed.");
      setDraft({ ...draft, content: data.text });
    } catch (e) {
      setNote(e.message);
    }
    setBusy(false);
  }

  async function saveTask() {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: draft.next_step.slice(0, 200) || draft.title.slice(0, 200),
        notes: draft.content.slice(0, 8000),
        context: `Goal: ${goal}\nQuestion: ${question}\nAnswer: ${answer}`.slice(0, 6000),
      }),
    }).catch(() => null);
    setNote(res?.ok ? "Saved to My Tasks." : "Could not save the task.");
  }

  async function approve() {
    try {
      await navigator.clipboard.writeText(draft.content);
      setNote("Approved and copied. Nothing was sent.");
    } catch {
      setNote("Could not copy. Select the text and copy it yourself.");
    }
  }

  return (
    <div className="card space-y-4">
      <p className="pixel">YOUR ANSWER</p>
      <textarea aria-label="Your answer" className={`${box} h-24`} maxLength={2000}
        placeholder="Type your answer" value={answer} onChange={(e) => setAnswer(e.target.value)} />
      <Mic onText={(t) => setAnswer((old) => `${old} ${t}`.trim())} />
      <button className={button} disabled={busy || !answer.trim()} onClick={prepare}>
        {busy ? "Preparing..." : "Prepare my fix"}
      </button>
      {draft && (
        <>
          <h3 className="text-lg font-semibold">{draft.title}</h3>
          <textarea aria-label="Draft" className={`${box} h-64`} value={draft.content}
            onChange={(e) => setDraft({ ...draft, content: e.target.value })} />
          <p><strong>Next 10 minutes:</strong> {draft.next_step}</p>
          <select aria-label="Translate draft" className="field !p-2" value="" disabled={busy}
            onChange={(e) => translate(e.target.value)}>
            <option value="" disabled>Translate draft to...</option>
            {["Tamil", "Hindi", "Telugu", "Kannada", "Malayalam", "Bengali", "Marathi", "Gujarati", "Punjabi", "Odia"].map((l) => <option key={l}>{l}</option>)}
          </select>
          <button className={button} onClick={saveTask}>Save as task</button>
          <button className={button} onClick={approve}>Approve and copy</button>
        </>
      )}
      {note && <p role="status" className="text-violet-200">{note}</p>}
    </div>
  );
}
