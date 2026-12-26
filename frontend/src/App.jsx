import { Bell, History as HistoryIcon, ListChecks, MessageCircle, PanelLeft, Zap } from "lucide-react";
import { useState } from "react";
import History from "./pages/History";
import Coach from "./pages/Coach";
import Tasks from "./pages/Tasks";

const items = [
  ["coach", "AI Coach", MessageCircle],
  ["tasks", "My Tasks", ListChecks],
  ["reminders", "Reminders", Bell],
  ["hub", "Action Hub", Zap],
  ["history", "History", HistoryIcon],
];

export default function App() {
  const [view, setView] = useState("coach");
  const [open, setOpen] = useState(() => window.innerWidth > 768);
  const row = "flex w-full items-center gap-3 rounded-lg p-3";

  return (
    <div className="flex min-h-screen">
      <nav className={`${open ? "w-48" : "w-16"} shrink-0 space-y-2 border-r-2 border-indigo-900 p-2 transition-all`}>
        <button aria-label="Toggle sidebar" aria-expanded={open} className={row} onClick={() => setOpen(!open)}>
          <PanelLeft size={20} />
        </button>
        {items.map(([id, label, Icon]) => (
          <button key={id} aria-label={label} aria-current={view === id ? "page" : undefined}
            className={`${row} ${view === id ? "bg-indigo-800 font-semibold" : ""}`} onClick={() => setView(id)}>
            <Icon size={20} />{open && label}
          </button>
        ))}
      </nav>
      <div className="min-w-0 flex-1">
        <div className={view === "coach" ? "" : "hidden"}><Coach /></div>
        <div className={view === "coach" ? "" : "mx-auto max-w-2xl px-5 py-12"}>{view === "history" ? <History /> : <Tasks view={view} />}</div>
      </div>
    </div>
  );
}
