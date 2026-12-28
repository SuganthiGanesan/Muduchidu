import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle, ArrowUpRight, Bot, CheckCircle2, Send, Sparkles, Trash2, User,
} from "lucide-react";
import { clearChatHistory, getChatHistory, LANGUAGES, sendChatMessage } from "../api";
import SarvamTrace from "./SarvamTrace";
import { Mic, Speak } from "./Voice";

const STARTERS = [
  "What tasks are pending or overdue right now?",
  "Add an Urgent task to update my resume before 6 PM today",
  "Schedule 1 hour deep work tomorrow from 10:00 to 11:00",
  "Create a goal to build 2 AI projects this month with 3 milestones",
];

export default function ChatPanel({ settings, onNavigate, onDataChanged, compact = false }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [language, setLanguage] = useState(settings?.preferred_language || "English");
  const [followups, setFollowups] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);

  useEffect(() => {
    if (settings?.preferred_language) setLanguage(settings.preferred_language);
  }, [settings?.preferred_language]);

  useEffect(() => {
    getChatHistory()
      .then((rows) => setMessages(rows || []))
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  async function send(text = input) {
    const clean = text.trim();
    if (!clean || busy) return;
    setError("");
    setBusy(true);
    setInput("");

    const tempUser = { id: `tmp-${Date.now()}`, role: "user", content: clean, actions: [], trace: [] };
    setMessages((prev) => [...prev, tempUser]);

    try {
      const res = await sendChatMessage(clean, language);
      const assistantMsg = {
        id: res.id,
        role: "assistant",
        content: res.reply,
        actions: res.actions || [],
        trace: res.trace || [],
        navigate_to: res.navigate_to || "",
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setFollowups(res.suggested_followups || []);
      if (res.actions?.some((a) => a.ok) && onDataChanged) {
        onDataChanged();
      }
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  async function handleClear() {
    try {
      await clearChatHistory();
      setMessages([]);
      setFollowups([]);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="flex flex-col h-full space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-[var(--orange-strong)]" />
          <span className="pixel">SARVAM 105B ACTION ASSISTANT</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Chat reply language"
            className="field !w-auto !py-1.5 text-xs"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {LANGUAGES.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          {messages.length > 0 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleClear}>
              <Trash2 size={13} /> Clear
            </button>
          )}
        </div>
      </div>

      <div
        className={`flex-1 overflow-y-auto rounded-xl nested-box p-4 space-y-4 ${
          compact ? "min-h-[340px] max-h-[55vh]" : "min-h-[400px] max-h-[58vh]"
        }`}
      >
        {!messages.length ? (
          <div className="space-y-4 py-4">
            <div className="text-center space-y-1.5">
              <div className="empty-icon">
                <Bot size={20} />
              </div>
              <p className="text-sm font-bold text-[var(--text)]">
                Ask anything or tell MUDICHIDU what to add or schedule
              </p>
              <p className="text-xs text-[var(--muted)] max-w-md mx-auto">
                I read your live tasks, goals, schedule, reminders, and blocker history — and can create tasks, goals, reminders, or time blocks directly.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="text-left rounded-xl bg-[var(--panel)] border border-[var(--line)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--btn-dark)] transition-colors"
                  onClick={() => send(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => {
            const isUser = m.role === "user";
            return (
              <div key={m.id} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 space-y-2.5 ${
                    isUser
                      ? "bg-[#171310] text-[#f8f0e0]"
                      : "bg-[var(--panel)] border border-[var(--line)] text-[var(--text)]"
                  }`}
                >
                  <div className="flex items-center gap-2 text-[10px] font-extrabold tracking-wider uppercase opacity-75">
                    {isUser ? <User size={12} /> : <Bot size={12} />}
                    <span>{isUser ? "You" : "MUDICHIDU Assistant"}</span>
                  </div>

                  <p className="whitespace-pre-wrap text-sm leading-6">{m.content}</p>

                  {!isUser && m.actions?.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {m.actions.map((act, idx) => (
                        <div
                          key={idx}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${
                            act.ok
                              ? "bg-emerald-50 border border-emerald-300 text-emerald-900"
                              : "bg-rose-50 border border-rose-300 text-rose-900"
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            {act.ok ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
                            {act.label}
                          </span>
                          {act.view && onNavigate && (
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 text-[11px] font-bold underline"
                              onClick={() => onNavigate(act.view)}
                            >
                              Open {act.view} <ArrowUpRight size={12} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {!isUser && (
                    <div className="space-y-2 pt-1">
                      <Speak
                        text={m.content}
                        language={language}
                        speaker={settings?.voice_speaker || "shubh_en_recovery"}
                        label="Hear reply (Bulbul)"
                      />
                      <SarvamTrace trace={m.trace} />
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}

        {busy && (
          <div className="flex justify-start">
            <div className="rounded-2xl bg-[var(--panel)] border border-[var(--line)] px-4 py-3 text-xs font-semibold text-[var(--muted)]">
              Checking your workspace &amp; running Sarvam 105B...
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {followups.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {followups.map((f) => (
            <button
              key={f}
              type="button"
              disabled={busy}
              className="btn btn-secondary btn-sm !min-h-7 !text-[11px]"
              onClick={() => send(f)}
            >
              {f}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="panel !p-3 space-y-2.5"
      >
        <textarea
          aria-label="Message MUDICHIDU assistant"
          className="field min-h-16 !py-2.5"
          maxLength={2000}
          placeholder="Ask about your tasks, or say: 'Add a task to review PR tomorrow 9am' or 'Schedule 2pm-3pm for Python'..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Mic
            path="/api/voice/dictate"
            label="Dictate"
            onText={(t) => setInput((old) => `${old} ${t}`.trim())}
          />
          <button type="submit" className="btn btn-sm" disabled={busy || !input.trim()}>
            <Send size={13} /> {busy ? "Sending..." : "Send"}
          </button>
        </div>
      </form>
    </div>
  );
}
