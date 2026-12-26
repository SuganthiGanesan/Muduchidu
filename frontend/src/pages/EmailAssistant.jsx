import { useEffect, useState } from "react";
import { Check, Copy, Info, Mail, Sparkles, Trash2 } from "lucide-react";
import {
  createEmailDraft, deleteEmailDraft, getEmailDrafts,
  LANGUAGES, translateText, updateEmailDraft,
} from "../api";

export default function EmailAssistant({ settings }) {
  const [prompt, setPrompt] = useState("");
  const [recipient, setRecipient] = useState("");
  const [tone, setTone] = useState("Professional");
  const [language, setLanguage] = useState(settings?.preferred_language || "English");

  const [draft, setDraft] = useState(null);
  const [drafts, setDrafts] = useState([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function loadDrafts() {
    getEmailDrafts().then(setDrafts).catch(() => {});
  }

  useEffect(() => {
    loadDrafts();
  }, []);

  async function handleGenerate(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setNote("");
    try {
      const res = await createEmailDraft({
        prompt,
        recipient_context: recipient,
        tone,
        language,
      });
      setDraft(res);
      await loadDrafts();
    } catch (e2) {
      setError(e2.message);
    }
    setBusy(false);
  }

  async function handleTranslate(target) {
    if (!draft) return;
    setBusy(true);
    try {
      const res = await translateText(`${draft.subject}\n\n${draft.body}`, target);
      const [subj, ...rest] = res.text.split("\n\n");
      setDraft({ ...draft, subject: subj || draft.subject, body: rest.join("\n\n") || res.text });
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  async function handleApproveAndCopy() {
    if (!draft) return;
    const fullText = `Subject: ${draft.subject}\n\n${draft.body}`;
    try {
      await navigator.clipboard.writeText(fullText);
      if (draft.id) {
        await updateEmailDraft(draft.id, { subject: draft.subject, body: draft.body, status: "Approved" });
        await loadDrafts();
      }
      setDraft({ ...draft, status: "Approved" });
      setNote("Draft approved and copied to clipboard. Nothing was sent automatically.");
    } catch {
      setNote("Could not copy automatically — select the text and copy it manually.");
    }
  }

  return (
    <section className="space-y-6">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> TOOLS · EMAIL WORKFLOW
          </p>
          <h1 className="page-title">Email Assistant</h1>
          <p className="page-subtitle">
            Stop procrastinating on tricky emails. Describe what you need to say, edit the Sarvam-generated draft, and approve when ready.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-sky-300 bg-sky-50/80 px-4 py-3 flex items-start gap-3 text-xs text-[var(--text-soft)]">
        <Info size={16} className="text-sky-700 shrink-0 mt-0.5" />
        <p>
          MUDICHIDU <strong>never sends emails automatically</strong>. No external email account is connected; once you review and approve your draft, copy it into your email client to send.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleGenerate} className="panel space-y-4">
          <p className="pixel">DESCRIBE THE EMAIL YOU NEED TO WRITE</p>
          <div>
            <label className="field-label" htmlFor="email-recipient">Recipient / Context (optional)</label>
            <input
              id="email-recipient"
              className="field"
              placeholder="e.g., Hiring manager at Sarvam AI, or Professor about extension"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="email-tone">Tone</label>
              <select id="email-tone" className="field" value={tone} onChange={(e) => setTone(e.target.value)}>
                {["Professional", "Warm", "Concise", "Follow-up", "Apologetic"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="email-lang">Language</label>
              <select id="email-lang" className="field" value={language} onChange={(e) => setLanguage(e.target.value)}>
                {LANGUAGES.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="email-prompt">What do you want to communicate?</label>
            <textarea
              id="email-prompt"
              className="field min-h-32"
              placeholder="e.g., Follow up politely on my interview last week and share my updated GitHub link..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </div>
          <button type="submit" className="btn" disabled={busy || prompt.trim().length < 5}>
            <Sparkles size={15} /> {busy ? "Drafting email..." : "Generate Email Draft"}
          </button>
          {error && <p role="alert" className="error-text">{error}</p>}
        </form>

        <div className="card space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="section-title flex items-center gap-2">
              <Mail size={16} className="text-orange-700" /> Draft Editor
            </h2>
            {draft?.status && (
              <span className={`badge ${draft.status === "Approved" ? "badge-green" : "badge-amber"}`}>
                {draft.status}
              </span>
            )}
          </div>

          {!draft ? (
            <p className="text-xs text-[var(--muted)] py-10 text-center">
              Generate a new draft on the left or pick a saved draft below.
            </p>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="field-label" htmlFor="draft-subject">Subject</label>
                <input
                  id="draft-subject"
                  className="field"
                  value={draft.subject}
                  onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="draft-body">Body</label>
                <textarea
                  id="draft-body"
                  className="field min-h-56"
                  value={draft.body}
                  onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                />
              </div>
              {draft.follow_up_tip && (
                <p className="text-xs text-[var(--muted)]">Tip: {draft.follow_up_tip}</p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Translate draft"
                  className="field !w-auto !py-1.5 text-xs"
                  value=""
                  disabled={busy}
                  onChange={(e) => handleTranslate(e.target.value)}
                >
                  <option value="" disabled>Translate (Mayura)...</option>
                  {LANGUAGES.filter((l) => l !== "Tanglish").map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
                <button className="btn btn-sm" onClick={handleApproveAndCopy}>
                  {draft.status === "Approved" ? <Check size={14} /> : <Copy size={14} />} Approve &amp; Copy
                </button>
              </div>
              {note && <p role="status" className="text-xs font-medium text-emerald-700">{note}</p>}
            </div>
          )}
        </div>
      </div>

      {drafts.length > 0 && (
        <div className="card space-y-3">
          <h2 className="section-title">Saved Drafts ({drafts.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {drafts.map((d) => (
              <div key={d.id} className="rounded-xl nested-box p-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  className="text-left min-w-0 flex-1"
                  onClick={() => {
                    setDraft(d);
                    setNote("");
                  }}
                >
                  <p className="text-xs font-bold text-[var(--text)] truncate">{d.subject}</p>
                  <p className="text-[11px] text-[var(--muted)] mt-0.5">{d.tone} · {d.status}</p>
                </button>
                <button
                  className="icon-button !w-7 !h-7 text-[var(--muted)] hover:text-rose-700"
                  onClick={async () => {
                    await deleteEmailDraft(d.id);
                    loadDrafts();
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
