import { useEffect, useRef, useState } from "react";
import {
  Activity, BarChart3, Bell, Brain, CalendarDays, ChevronRight, Command, ExternalLink,
  Flame, History as HistoryIcon, LayoutDashboard, ListTodo, LogIn, LogOut, Mail, Menu,
  MessageCircle, MessageSquareText, PanelLeftClose, PlayCircle, Settings as SettingsIcon, Target, X, Zap,
} from "lucide-react";
import {
  clearAuthSession, getAuthToken, getCapabilities, getMe, getSettings,
  getStoredUser, getTasks, isGuestMode, LANGUAGES, logoutUser, setAuthSession,
  setGuestMode, subscribeAuthCleared, subscribeBackendWaking, TUTORIAL_VIDEO_URL, updateProfile, updateSettings, wakeBackend,
} from "./api";
import ChatPanel from "./components/ChatPanel";
import FiveMinuteRestartModal from "./components/FiveMinuteRestartModal";
import ActionHub from "./pages/ActionHub";
import Auth from "./pages/Auth";
import ChatAssistant from "./pages/ChatAssistant";
import Coach from "./pages/Coach";
import Dashboard from "./pages/Dashboard";
import DeadlineRescue from "./pages/DeadlineRescue";
import EmailAssistant from "./pages/EmailAssistant";
import Goals from "./pages/Goals";
import History from "./pages/History";
import Insights from "./pages/Insights";
import Memory from "./pages/Memory";
import Reminders from "./pages/Reminders";
import Scheduler from "./pages/Scheduler";
import Settings from "./pages/Settings";
import Tasks from "./pages/Tasks";

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [
      { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
      { id: "coach", label: "AI Coach", icon: MessageCircle },
      { id: "chat", label: "Chat Assistant", icon: MessageSquareText },
    ],
  },
  {
    label: "Productivity",
    items: [
      { id: "goals", label: "My Goals", icon: Target },
      { id: "tasks", label: "My Tasks", icon: ListTodo },
      { id: "hub", label: "Action Hub", icon: Zap },
      { id: "scheduler", label: "Smart Scheduler", icon: CalendarDays },
      { id: "reminders", label: "Smart Reminders", icon: Bell },
    ],
  },
  {
    label: "Intelligence",
    items: [
      { id: "memory", label: "Personal Memory", icon: Brain },
      { id: "history", label: "Blocker History", icon: HistoryIcon },
      { id: "insights", label: "Progress & Insights", icon: BarChart3 },
    ],
  },
  {
    label: "Tools",
    items: [
      { id: "email", label: "Email Assistant", icon: Mail },
      { id: "rescue", label: "Deadline Rescue", icon: Flame },
    ],
  },
  {
    label: "Preferences",
    items: [{ id: "settings", label: "Settings", icon: SettingsIcon }],
  },
];

const ALL_ITEMS = NAV_GROUPS.flatMap((g) => g.items.map((it) => ({ ...it, group: g.label })));

export default function App() {
  const [view, setView] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 900);
  const [authUser, setAuthUser] = useState(() => getStoredUser());
  const [showAuthScreen, setShowAuthScreen] = useState(() => !getAuthToken() && !isGuestMode());
  const [authInitialMode, setAuthInitialMode] = useState("login");
  const [workspaceEpoch, setWorkspaceEpoch] = useState(0);
  const [settings, setSettings] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [stackOpen, setStackOpen] = useState(false);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [capabilities, setCapabilities] = useState(null);
  const [backendWaking, setBackendWaking] = useState(false);
  const [sampleGoal, setSampleGoal] = useState(null);
  const [restartSession, setRestartSession] = useState(null);
  const notifiedRef = useRef(new Set());
  const wasWakingRef = useRef(false);

  useEffect(() => {
    return subscribeAuthCleared(() => {
      setAuthUser(null);
    });
  }, []);

  useEffect(() => {
    return subscribeBackendWaking((waking) => {
      setBackendWaking(waking);
      if (waking) {
        wasWakingRef.current = true;
      } else if (wasWakingRef.current) {
        wasWakingRef.current = false;
        getCapabilities().then(setCapabilities).catch(() => {});
        setWorkspaceEpoch((n) => n + 1);
      }
    });
  }, []);

  useEffect(() => {
    wakeBackend();
    getCapabilities().then(setCapabilities).catch(() => {});
    if (getAuthToken()) {
      getMe()
        .then((res) => {
          if (res?.user) {
            setAuthSession(getAuthToken(), res.user);
            setAuthUser(res.user);
            setShowAuthScreen(false);
          }
        })
        .catch(() => {
          // Only clear UI session if apiFetch already invalidated the token (401 Unauthorized).
          if (!getAuthToken()) {
            setAuthUser(null);
            if (!isGuestMode()) setShowAuthScreen(true);
          }
        });
    }
  }, []);

  useEffect(() => {
    if (showAuthScreen) return;
    getSettings().then(setSettings).catch(() => {});
  }, [workspaceEpoch, showAuthScreen]);

  useEffect(() => {
    const v = settings?.theme_variant;
    const valid = ["warm-ivory", "soft-sand", "linen-cream"].includes(v) ? v : "warm-ivory";
    document.documentElement.setAttribute("data-theme", valid);
  }, [settings?.theme_variant]);

  useEffect(() => {
    if (showAuthScreen) return;
    function pollTasks() {
      getTasks().then(setTasks).catch(() => {});
    }
    pollTasks();
    const timer = setInterval(pollTasks, 25000);
    return () => clearInterval(timer);
  }, [view, workspaceEpoch, showAuthScreen]);

  useEffect(() => {
    if (showAuthScreen) return;
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setChatDrawerOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showAuthScreen]);

  useEffect(() => {
    if (settings?.browser_notifications === false) return;
    if (typeof window === "undefined" || window.Notification?.permission !== "granted") return;
    tasks
      .filter((t) => t.overdue && t.status !== "Completed" && t.remind_at && !notifiedRef.current.has(t.id + t.remind_at))
      .forEach((t) => {
        notifiedRef.current.add(t.id + t.remind_at);
        new window.Notification("MUDICHIDU Reminder", { body: t.title });
      });
  }, [tasks, settings?.browser_notifications]);

  const activeItem = ALL_ITEMS.find((i) => i.id === view) || ALL_ITEMS[0];
  const overdueTasks = tasks.filter((t) => t.overdue && t.status !== "Completed");
  const todayFormatted = new Date().toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const displayName = authUser?.name || settings?.display_name || "Explorer";

  function openAuthScreen(mode = "login") {
    setAuthInitialMode(mode);
    setNotifOpen(false);
    setStackOpen(false);
    setShowAuthScreen(true);
  }

  function handleAuthenticated(user) {
    setAuthUser(user);
    setGuestMode(false);
    setShowAuthScreen(false);
    setView("dashboard");
    setWorkspaceEpoch((n) => n + 1);
  }

  function handleContinueGuest() {
    setGuestMode(true);
    setShowAuthScreen(false);
    setWorkspaceEpoch((n) => n + 1);
  }

  async function handleLogout() {
    await logoutUser();
    clearAuthSession();
    setAuthUser(null);
    setGuestMode(false);
    setSettings(null);
    setTasks([]);
    setAuthInitialMode("login");
    setShowAuthScreen(true);
    setWorkspaceEpoch((n) => n + 1);
  }

  function navigateTo(nextView) {
    setView(nextView);
    setNotifOpen(false);
    setStackOpen(false);
    if (window.innerWidth <= 900) setSidebarOpen(false);
  }

  function handleTrySample(sample) {
    setSampleGoal(sample);
    navigateTo("coach");
  }

  function renderPage() {
    switch (view) {
      case "dashboard":
        return (
          <Dashboard
            onNavigate={navigateTo}
            onStartRestart={setRestartSession}
            settings={settings}
            onTrySample={handleTrySample}
          />
        );
      case "coach":
        return (
          <Coach
            settings={settings}
            onSettingsUpdated={setSettings}
            onStartRestart={setRestartSession}
            onNavigate={navigateTo}
            sampleGoal={sampleGoal}
            onClearSample={() => setSampleGoal(null)}
          />
        );
      case "chat":
        return (
          <ChatAssistant
            settings={settings}
            onNavigate={navigateTo}
            onDataChanged={() => getTasks().then(setTasks).catch(() => {})}
          />
        );
      case "goals":
        return <Goals settings={settings} onNavigate={navigateTo} />;
      case "tasks":
        return <Tasks onOpenRestartModal={setRestartSession} />;
      case "hub":
        return <ActionHub onNavigate={navigateTo} onOpenRestartModal={setRestartSession} />;
      case "scheduler":
        return <Scheduler settings={settings} />;
      case "reminders":
        return <Reminders />;
      case "memory":
        return <Memory />;
      case "history":
        return <History />;
      case "insights":
        return <Insights />;
      case "email":
        return <EmailAssistant settings={settings} />;
      case "rescue":
        return <DeadlineRescue settings={settings} onOpenRestartModal={setRestartSession} />;
      case "settings":
        return (
          <Settings
            settings={settings}
            onSettingsUpdated={setSettings}
            authUser={authUser}
            onOpenAuth={openAuthScreen}
            onLogout={handleLogout}
            onUserUpdated={setAuthUser}
          />
        );
      default:
        return <Dashboard onNavigate={navigateTo} onStartRestart={setRestartSession} settings={settings} />;
    }
  }

  if (showAuthScreen) {
    return (
      <Auth
        initialMode={authInitialMode}
        onAuthenticated={handleAuthenticated}
        onContinueGuest={handleContinueGuest}
        canGoBack={Boolean(authUser || isGuestMode())}
        onCancel={() => setShowAuthScreen(false)}
      />
    );
  }

  return (
    <div className="app-shell">
      {sidebarOpen && <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : "sidebar-closed"}`}>
        <div className="brand-row">
          <div className="brand-mark">
            <Command size={19} strokeWidth={2.5} />
          </div>
          {sidebarOpen && (
            <div className="brand-copy">
              <span>MUDICHIDU</span>
              <small>FOLLOW-THROUGH AI</small>
            </div>
          )}
          <button
            className="icon-button sidebar-toggle"
            aria-label="Toggle sidebar"
            onClick={() => setSidebarOpen((o) => !o)}
          >
            {sidebarOpen ? <PanelLeftClose size={17} /> : <ChevronRight size={17} />}
          </button>
        </div>

        <nav className="flex-1 space-y-2" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="nav-group">
              {sidebarOpen && <p className="nav-label">{group.label}</p>}
              <div className="nav-list">
                {group.items.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    aria-label={label}
                    aria-current={view === id ? "page" : undefined}
                    title={!sidebarOpen ? label : undefined}
                    className={`nav-item ${view === id ? "nav-item-active" : ""}`}
                    onClick={() => navigateTo(id)}
                  >
                    <Icon size={17} strokeWidth={1.9} className="shrink-0" />
                    {sidebarOpen && (
                      <>
                        <span className="truncate">{label}</span>
                        {id === "reminders" && overdueTasks.length > 0 && (
                          <span className="ml-auto badge badge-rose !py-0.5 !px-1.5 !text-[9px]">
                            {overdueTasks.length}
                          </span>
                        )}
                        {view === id && !(id === "reminders" && overdueTasks.length > 0) && (
                          <span className="nav-active-dot" />
                        )}
                      </>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {sidebarOpen ? (
          <a
            href={TUTORIAL_VIDEO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mb-3 flex items-center justify-between gap-2.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[#f8f0e0] hover:bg-white/10 transition group"
          >
            <div className="flex items-center gap-2 min-w-0">
              <PlayCircle size={16} className="text-[#ffbe94] shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold leading-tight truncate">New User Tutorial</p>
                <p className="text-[9.5px] text-[#b7aa97] truncate">Watch how it works</p>
              </div>
            </div>
            <ExternalLink size={12} className="text-[#ffbe94] shrink-0 group-hover:translate-x-0.5 transition-transform" />
          </a>
        ) : (
          <a
            href={TUTORIAL_VIDEO_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="New User Tutorial — Watch how MUDICHIDU works"
            aria-label="New User Tutorial"
            className="nav-item mb-2 justify-center"
          >
            <PlayCircle size={17} strokeWidth={1.9} className="text-[#ffbe94] shrink-0" />
          </a>
        )}

        <div className="sidebar-profile">
          <div className="profile-avatar">{displayName.slice(0, 1).toUpperCase()}</div>
          {sidebarOpen && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#f8f0e0] truncate">{displayName}</p>
              <p className="text-[10px] text-[#b7aa97] truncate">
                {authUser ? authUser.email : `${settings?.preferred_language || "English"} · Guest`}
              </p>
            </div>
          )}
          {sidebarOpen && (
            authUser ? (
              <button
                type="button"
                title="Sign out"
                aria-label="Sign out"
                onClick={handleLogout}
                className="p-1.5 rounded-lg text-[#b7aa97] hover:text-[#f8f0e0] hover:bg-white/10 transition"
              >
                <LogOut size={15} />
              </button>
            ) : (
              <button
                type="button"
                title="Sign in to remember details"
                aria-label="Sign in"
                onClick={() => openAuthScreen("login")}
                className="p-1.5 rounded-lg text-[#ffbe94] hover:text-[#f8f0e0] hover:bg-white/10 transition"
              >
                <LogIn size={15} />
              </button>
            )
          )}
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu icon-button"
              aria-label="Toggle navigation"
              onClick={() => setSidebarOpen((o) => !o)}
            >
              <Menu size={18} />
            </button>
            <div className="breadcrumb">
              <span>{activeItem.group}</span>
              <ChevronRight size={13} />
              <strong>{activeItem.label}</strong>
            </div>
          </div>

          <div className="topbar-right relative">
            <span className="hide-sm text-xs font-semibold text-[var(--text-soft)]">{todayFormatted}</span>
            <select
              aria-label="Workspace language"
              title="Switch coaching & voice language"
              className="hide-sm field !w-auto !min-h-8 !py-1 !px-2.5 text-xs font-semibold"
              value={settings?.preferred_language || "English"}
              onChange={async (e) => {
                const preferred_language = e.target.value;
                setSettings((prev) => ({ ...(prev || {}), preferred_language }));
                try {
                  const updated = await updateSettings({ preferred_language });
                  setSettings(updated);
                  if (authUser) {
                    const prof = await updateProfile({ preferred_language });
                    if (prof?.user) {
                      setAuthSession(getAuthToken(), prof.user);
                      setAuthUser(prof.user);
                    }
                  }
                } catch {}
              }}
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
            <button
              type="button"
              className="hide-sm status-pill cursor-pointer"
              onClick={() => {
                setStackOpen((s) => !s);
                setNotifOpen(false);
              }}
            >
              <span className="status-pulse" /> Sarvam AI · {capabilities?.products?.filter((p) => p.active).length ?? 11} Active
            </button>

            {stackOpen && (
              <div className="absolute right-10 top-12 w-80 rounded-xl border border-[#2f2720] bg-[#171310] text-[#f8f0e0] p-3.5 shadow-2xl z-40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold tracking-widest uppercase text-[#b7aa97]">
                    SARVAM AI STACK (11 PRODUCTS)
                  </span>
                  <button className="text-[11px] font-bold text-[#ffbe94]" onClick={() => setStackOpen(false)}>
                    Close
                  </button>
                </div>
                <ul className="space-y-1.5 max-h-72 overflow-y-auto">
                  {(capabilities?.products || []).map((p) => (
                    <li key={p.name} className="flex items-center justify-between gap-2 text-xs rounded-lg bg-white/10 px-2.5 py-1.5">
                      <div className="min-w-0">
                        <p className="font-bold text-[#f8f0e0] truncate">{p.name}</p>
                        <p className="text-[10px] text-[#b7aa97] truncate">{p.role}</p>
                      </div>
                      <span className={`badge !text-[9px] shrink-0 ${p.active ? "badge-green" : "badge-amber"}`}>
                        {p.active ? "Active" : "Needs Env"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => (authUser ? navigateTo("settings") : openAuthScreen("login"))}
            >
              {authUser ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
                  <span className="max-w-[96px] truncate">{authUser.name}</span>
                </>
              ) : (
                <>
                  <LogIn size={13} /> Sign In
                </>
              )}
            </button>

            <button
              type="button"
              aria-label="Notifications"
              className="icon-button relative !bg-[#171310] !text-[#f8f0e0] !border-[#171310]"
              onClick={() => setNotifOpen((o) => !o)}
            >
              <Bell size={16} />
              {overdueTasks.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-700 text-[9px] font-bold text-white grid place-items-center">
                  {overdueTasks.length}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-72 rounded-xl border border-[#2f2720] bg-[#171310] text-[#f8f0e0] p-3.5 shadow-2xl z-40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold tracking-widest uppercase text-[#b7aa97]">NOTIFICATIONS</span>
                  <button className="text-[11px] font-bold text-[#ffbe94]" onClick={() => navigateTo("reminders")}>
                    Open Reminders
                  </button>
                </div>
                {!overdueTasks.length ? (
                  <p className="text-xs text-[#b7aa97]">No overdue alerts right now.</p>
                ) : (
                  <ul className="space-y-2 max-h-56 overflow-y-auto">
                    {overdueTasks.map((t) => (
                      <li key={t.id} className="text-xs rounded-lg bg-white/10 border border-rose-400/30 p-2">
                        <p className="font-bold text-[#f8f0e0] truncate">{t.title}</p>
                        <p className="text-[10px] text-rose-300 mt-0.5">Overdue reminder/deadline</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </header>

        {backendWaking && (
          <div
            role="status"
            className="mx-4 sm:mx-6 mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-900"
          >
            Waking up backend server on Render — free-tier cold starts take ~20–45 seconds...
          </div>
        )}

        <main className="page-area" key={workspaceEpoch}>{renderPage()}</main>

        <footer className="app-footer">
          <span>MUDICHIDU</span>
          <span className="hide-sm">Understand. Remember. Resolve. Execute.</span>
          <span className="ml-auto inline-flex items-center gap-1.5 text-[10px] font-bold text-[var(--text)]">
            <Activity size={12} className="text-[var(--orange)]" /> STOP PROCRASTINATING · SARVAM AI
          </span>
        </footer>
      </div>

      <FiveMinuteRestartModal
        session={restartSession}
        settings={settings}
        onClose={() => setRestartSession(null)}
        onCompleted={() => getTasks().then(setTasks).catch(() => {})}
        onStillStuck={() => {
          setRestartSession(null);
          navigateTo("tasks");
        }}
      />

      {view !== "chat" && (
        <button
          type="button"
          aria-label="Open Chat Assistant"
          onClick={() => setChatDrawerOpen(true)}
          className="fixed bottom-5 right-5 z-40 btn shadow-2xl !rounded-full !px-5 !min-h-11"
        >
          <MessageSquareText size={16} /> Ask Assistant
          <span className="hide-sm text-[10px] opacity-75 border border-white/25 rounded px-1.5 py-0.5">Ctrl+K</span>
        </button>
      )}

      {chatDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
          <div className="w-full max-w-lg h-full bg-[var(--bg)] border-l border-[var(--line-strong)] p-5 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--line)]">
              <div>
                <p className="pixel !text-[var(--orange-strong)]">QUICK ASSISTANT</p>
                <h2 className="section-title">Ask, add task, or schedule</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setChatDrawerOpen(false);
                    navigateTo("chat");
                  }}
                >
                  Full view
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Close quick assistant"
                  onClick={() => setChatDrawerOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <ChatPanel
                compact
                settings={settings}
                onNavigate={(v) => {
                  setChatDrawerOpen(false);
                  navigateTo(v);
                }}
                onDataChanged={() => getTasks().then(setTasks).catch(() => {})}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
