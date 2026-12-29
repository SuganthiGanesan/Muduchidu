import { useEffect, useState } from "react";
import { CheckCircle2, Download, LogIn, LogOut, MailCheck, Save, ShieldCheck, Trash2, UserCheck } from "lucide-react";
import {
  BULBUL_SPEAKERS, clearVisitorData, exportVisitorData, getLegacyVisitorId, getVisitorId, LANGUAGES,
  normalizeSpeaker, sendVerificationCode, setAuthSession, getAuthToken, updateProfile, updateSettings, verifyEmailCode,
} from "../api";

export default function Settings({
  settings,
  onSettingsUpdated,
  authUser,
  onOpenAuth,
  onLogout,
  onUserUpdated,
}) {
  const initialTheme = ["warm-ivory", "soft-sand", "linen-cream"].includes(settings?.theme_variant)
    ? settings.theme_variant
    : "warm-ivory";

  const [form, setForm] = useState({
    display_name: settings?.display_name || authUser?.name || "Explorer",
    preferred_language: settings?.preferred_language || authUser?.preferred_language || "English",
    voice_auto_speak: Boolean(settings?.voice_auto_speak),
    voice_speaker: normalizeSpeaker(settings?.voice_speaker),
    browser_notifications: settings?.browser_notifications ?? true,
    memory_enabled: settings?.memory_enabled ?? true,
    theme_variant: initialTheme,
  });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState("");
  const [verifyErr, setVerifyErr] = useState("");

  async function handleSendVerification() {
    setVerifyBusy(true);
    setVerifyErr("");
    setVerifyMsg("");
    try {
      const res = await sendVerificationCode();
      setVerifyMsg(res.message || "Verification code sent.");
      if (!res.already_verified) setVerifyOpen(true);
    } catch (e) {
      setVerifyErr(e.message);
    }
    setVerifyBusy(false);
  }

  async function handleConfirmVerification(e) {
    e.preventDefault();
    setVerifyBusy(true);
    setVerifyErr("");
    try {
      const res = await verifyEmailCode(verifyCode);
      if (res?.user) {
        setAuthSession(getAuthToken(), res.user);
        if (onUserUpdated) onUserUpdated(res.user);
        setVerifyMsg("Email verified!");
        setVerifyOpen(false);
        setVerifyCode("");
      }
    } catch (e2) {
      setVerifyErr(e2.message);
    }
    setVerifyBusy(false);
  }

  useEffect(() => {
    if (!settings) return;
    setForm({
      display_name: settings.display_name || authUser?.name || "Explorer",
      preferred_language: settings.preferred_language || authUser?.preferred_language || "English",
      voice_auto_speak: Boolean(settings.voice_auto_speak),
      voice_speaker: normalizeSpeaker(settings.voice_speaker),
      browser_notifications: settings.browser_notifications ?? true,
      memory_enabled: settings.memory_enabled ?? true,
      theme_variant: ["warm-ivory", "soft-sand", "linen-cream"].includes(settings.theme_variant)
        ? settings.theme_variant
        : "warm-ivory",
    });
  }, [settings, authUser?.name, authUser?.preferred_language]);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setStatus("");
    setError("");
    try {
      const updated = await updateSettings(form);
      if (onSettingsUpdated) onSettingsUpdated(updated);
      if (authUser) {
        const prof = await updateProfile({
          name: form.display_name,
          preferred_language: form.preferred_language,
        });
        if (prof?.user) {
          setAuthSession(getAuthToken(), prof.user);
          if (onUserUpdated) onUserUpdated(prof.user);
        }
      }
      setStatus("Preferences saved.");
    } catch (e2) {
      setError(e2.message);
    }
    setSaving(false);
  }

  async function handleExport() {
    try {
      const data = await exportVisitorData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mudichidu-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatus("Exported workspace data as JSON.");
    } catch (e) {
      setError(e.message);
    }
  }

  async function handleClear(scope, label) {
    if (!window.confirm(`Are you sure you want to clear ${label}? This cannot be undone.`)) return;
    try {
      await clearVisitorData(scope);
      setStatus(`Cleared ${label}.`);
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section className="space-y-6">
      <div className="page-header">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> PREFERENCES · WORKSPACE SETTINGS
          </p>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Customize your account profile, language, voice output, memory controls, and isolated workspace data.
          </p>
        </div>
      </div>

      <div className="card space-y-3 max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <UserCheck size={17} className="text-orange-700" />
            <h2 className="section-title">
              {authUser ? "Signed-In Account & Remembered Profile" : "Guest Session (Not Signed In)"}
            </h2>
          </div>
          {authUser ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onLogout}>
              <LogOut size={13} /> Sign Out
            </button>
          ) : (
            <div className="flex gap-2">
              <button type="button" className="btn btn-sm" onClick={() => onOpenAuth && onOpenAuth("login")}>
                <LogIn size={13} /> Sign In
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpenAuth && onOpenAuth("register")}>
                Create Account
              </button>
            </div>
          )}
        </div>
        {authUser ? (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-[var(--nested-bg)] border border-[var(--line)] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Name</p>
                <p className="font-bold text-[var(--text)] mt-0.5 truncate">{authUser.name}</p>
              </div>
              <div className="rounded-xl bg-[var(--nested-bg)] border border-[var(--line)] p-3">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Email</p>
                  {authUser.email_verified ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                      <CheckCircle2 size={11} /> Verified
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-amber-700">Unverified</span>
                  )}
                </div>
                <p className="font-bold text-[var(--text)] mt-0.5 truncate">{authUser.email}</p>
              </div>
              <div className="rounded-xl bg-[var(--nested-bg)] border border-[var(--line)] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">Remembered Language</p>
                <p className="font-bold text-[var(--text)] mt-0.5">{authUser.preferred_language || "English"}</p>
              </div>
            </div>

            {!authUser.email_verified && (
              <div className="rounded-xl bg-[var(--nested-bg)] border border-[var(--line)] p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[var(--text-soft)]">
                    Verify your email address with a 6-digit code to enable inbox-backed recovery.
                  </p>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={verifyBusy}
                    onClick={handleSendVerification}
                  >
                    <MailCheck size={13} /> {verifyBusy ? "Sending..." : "Send verification code"}
                  </button>
                </div>
                {verifyOpen && (
                  <form onSubmit={handleConfirmVerification} className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      placeholder="6-digit code"
                      className="field !w-40 text-xs font-bold tracking-widest"
                      value={verifyCode}
                      onChange={(e) => setVerifyCode(e.target.value)}
                    />
                    <button type="submit" className="btn btn-sm" disabled={verifyBusy}>
                      Verify Email
                    </button>
                  </form>
                )}
                {verifyMsg && <p role="status" className="text-xs font-medium text-emerald-700">{verifyMsg}</p>}
                {verifyErr && <p role="alert" className="error-text">{verifyErr}</p>}
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-[var(--muted)]">
            You are currently in Guest Mode. Create an account or sign in so MUDICHIDU remembers your name, preferred language, goals, and blocker history across browsers.
          </p>
        )}
      </div>

      <form onSubmit={handleSave} className="panel space-y-5 max-w-3xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="field-label" htmlFor="set-name">Display name</label>
            <input
              id="set-name"
              className="field"
              maxLength={80}
              value={form.display_name}
              onChange={(e) => setForm({ ...form, display_name: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="set-lang">Preferred language</label>
            <select
              id="set-lang"
              className="field"
              value={form.preferred_language}
              onChange={(e) => setForm({ ...form, preferred_language: e.target.value })}
            >
              {LANGUAGES.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="set-speaker">Bulbul v4 Flash Voice</label>
            <select
              id="set-speaker"
              className="field"
              value={form.voice_speaker}
              onChange={(e) => setForm({ ...form, voice_speaker: e.target.value })}
            >
              {BULBUL_SPEAKERS.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="set-theme">Background shade</label>
            <select
              id="set-theme"
              className="field"
              value={form.theme_variant}
              onChange={(e) => setForm({ ...form, theme_variant: e.target.value })}
            >
              <option value="warm-ivory">Warm Ivory #F8F0E0 (Default)</option>
              <option value="soft-sand">Soft Sand #F2E7D3</option>
              <option value="linen-cream">Linen Cream #FCF7EC</option>
            </select>
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-[var(--line)]">
          <label className="flex items-center justify-between gap-3 text-xs text-[var(--text)] cursor-pointer">
            <span>Enable Personal Memory recall in AI Coach &amp; Recovery</span>
            <input
              type="checkbox"
              checked={form.memory_enabled}
              onChange={(e) => setForm({ ...form, memory_enabled: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between gap-3 text-xs text-[var(--text)] cursor-pointer">
            <span>Enable browser reminder notifications when app is open</span>
            <input
              type="checkbox"
              checked={form.browser_notifications}
              onChange={(e) => setForm({ ...form, browser_notifications: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between gap-3 text-xs text-[var(--text)] cursor-pointer">
            <span>Prefer voice-first coaching responses</span>
            <input
              type="checkbox"
              checked={form.voice_auto_speak}
              onChange={(e) => setForm({ ...form, voice_auto_speak: e.target.checked })}
            />
          </label>
        </div>

        <div className="flex items-center gap-3">
          <button type="submit" className="btn btn-sm" disabled={saving}>
            <Save size={14} /> {saving ? "Saving..." : "Save Preferences"}
          </button>
          {status && <span role="status" className="text-xs font-medium text-emerald-700">{status}</span>}
          {error && <span role="alert" className="error-text">{error}</span>}
        </div>
      </form>

      <div className="card space-y-4 max-w-3xl">
        <div className="flex items-center gap-2">
          <ShieldCheck size={17} className="text-emerald-700" />
          <h2 className="section-title">Visitor Isolation &amp; Data Management</h2>
        </div>
        <p className="text-xs text-[var(--muted)]">
          Your workspace data is isolated under ID <code className="text-orange-700 font-semibold">{authUser?.visitor_id || getVisitorId() || "Pending"}</code> so other visitors cannot access your tasks, goals, or memory.
        </p>
        {!authUser && getLegacyVisitorId() && (
          <p className="text-xs rounded-xl bg-[var(--nested-bg)] border border-[var(--line)] p-3 text-[var(--text-soft)]">
            A previous unsigned browser visitor ID (<code className="font-semibold">{getLegacyVisitorId()}</code>) was preserved locally when upgrading to signed guest sessions. Its rows remain intact in the database, while new guest sessions are protected by a server-signed token.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-secondary btn-sm" onClick={handleExport}>
            <Download size={13} /> Export My Data (JSON)
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => handleClear("history", "blocker history")}>
            <Trash2 size={13} /> Clear Blocker History
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => handleClear("memory", "personal memory notes")}>
            <Trash2 size={13} /> Clear Memory Notes
          </button>
          <button className="btn btn-danger btn-sm" onClick={() => handleClear("all", "all workspace data")}>
            <Trash2 size={13} /> Reset Workspace
          </button>
        </div>
      </div>
    </section>
  );
}
