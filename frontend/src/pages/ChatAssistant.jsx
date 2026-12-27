import ChatPanel from "../components/ChatPanel";

export default function ChatAssistant({ settings, onNavigate, onDataChanged }) {
  return (
    <section className="space-y-5">
      <div className="page-header !mb-2">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> OVERVIEW · ONE BOX FOR EVERYTHING
          </p>
          <h1 className="page-title">Chat Assistant</h1>
          <p className="page-subtitle">
            Ask questions about your workspace or ask MUDICHIDU to create tasks, set reminders, add goals, and schedule conflict-free time blocks in plain English or Indian languages.
          </p>
        </div>
      </div>

      <ChatPanel settings={settings} onNavigate={onNavigate} onDataChanged={onDataChanged} />
    </section>
  );
}
