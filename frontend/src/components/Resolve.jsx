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
          <button className={button} onClick={approve}>Approve and copy</button>
        </>
      )}
      {note && <p role="status" className="text-violet-200">{note}</p>}
    </div>
  );
}
