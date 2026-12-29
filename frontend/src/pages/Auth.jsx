import { useEffect, useState } from "react";
import {
  ArrowLeft, ArrowRight, Brain, CheckCircle2, Command, Eye, EyeOff,
  KeyRound, Lock, Mail, ShieldCheck, Sparkles, User, UserCheck,
} from "lucide-react";
import {
  forgotPassword, LANGUAGES, loginUser, registerUser, resetPassword,
  setAuthSession, verifyEmailCode,
} from "../api";

export default function Auth({
  initialMode = "login",
  onAuthenticated,
  onContinueGuest,
  canGoBack = false,
  onCancel,
}) {
  const [mode, setMode] = useState(initialMode === "register" ? "register" : "login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("English");
  const [claimGuest, setClaimGuest] = useState(true);
  const [mergeGuest, setMergeGuest] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Forgot password & email OTP verification state
  const [forgotStep, setForgotStep] = useState(1);
  const [otpCode, setOtpCode] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [pendingVerify, setPendingVerify] = useState(null);

  const [loading, setLoading] = useState(false);
  const [slowWake, setSlowWake] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading) {
      setSlowWake(false);
      return;
    }
    const t = setTimeout(() => setSlowWake(true), 3000);
    return () => clearTimeout(t);
  }, [loading]);

  function switchMode(next) {
    setMode(next);
    setError("");
    setInfoMsg("");
    setOtpCode("");
    setForgotStep(1);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setInfoMsg("");
    setLoading(true);
    try {
      if (mode === "forgot") {
        if (forgotStep === 1) {
          const res = await forgotPassword(email);
          setInfoMsg(res.message || "If an account exists for that email, a 6-digit reset code has been sent.");
          setForgotStep(2);
        } else {
          const res = await resetPassword({ email, code: otpCode, new_password: password });
          setAuthSession(res.token, res.user);
          if (onAuthenticated) onAuthenticated(res.user, res);
        }
        return;
      }

      const payload =
        mode === "register"
          ? await registerUser({
              name,
              email,
              password,
              preferred_language: preferredLanguage,
              claim_guest: claimGuest,
            })
          : await loginUser({
              email,
              password,
              merge_guest: mergeGuest,
            });
      setAuthSession(payload.token, payload.user);
      if (mode === "register" && payload.verification_sent) {
        setPendingVerify(payload);
        setInfoMsg(`We sent a 6-digit verification code to ${payload.user.email}.`);
      } else if (onAuthenticated) {
        onAuthenticated(payload.user, payload);
      }
    } catch (err) {
      setError(err.message || "Authentication failed. Please check your details.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifySignupEmail(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await verifyEmailCode(otpCode);
      if (res?.user) {
        setAuthSession(pendingVerify.token, res.user);
        if (onAuthenticated) onAuthenticated(res.user, { ...pendingVerify, user: res.user });
      }
    } catch (err) {
      setError(err.message || "Verification failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col justify-between p-4 sm:p-8">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="brand-mark">
            <Command size={20} strokeWidth={2.5} />
          </div>
          <div>
            <p className="text-base font-extrabold tracking-tight text-[var(--text)]">MUDICHIDU</p>
            <p className="text-[10px] font-extrabold tracking-widest uppercase text-[var(--muted)]">
              UNDERSTAND · REMEMBER · RESOLVE · EXECUTE
            </p>
          </div>
        </div>
        {canGoBack && onCancel && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>
            <ArrowLeft size={14} /> Back to Workspace
          </button>
        )}
      </header>

      <main className="max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 rounded-2xl bg-[#171310] text-[#f8f0e0] p-6 sm:p-8 flex flex-col justify-between border border-[#2f2720] shadow-xl">
          <div className="space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[10px] font-extrabold tracking-widest uppercase text-[#ffbe94]">
              <Sparkles size={12} /> AI FOLLOW-THROUGH WORKSPACE
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight tracking-tight text-[#f8f0e0]">
              Sign in so MUDICHIDU remembers your blockers, goals &amp; rhythm.
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed text-[#cfc3b2]">
              Your account links every goal, task, 5-minute restart, voice preference, and AI Coach memory note to your personal profile across sessions and devices.
            </p>
          </div>

          <ul className="space-y-3 my-6 text-xs text-[#e7dccb]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 size={15} className="text-[#ff9c59] shrink-0 mt-0.5" />
              <span><strong>Remembers Personal Details:</strong> Name, preferred Indian language, and Bulbul TTS voice stay saved.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Brain size={15} className="text-[#ff9c59] shrink-0 mt-0.5" />
              <span><strong>Persistent Blocker Memory:</strong> Smart Recovery recalls what tripped you up and what strategies actually worked.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <UserCheck size={15} className="text-[#ff9c59] shrink-0 mt-0.5" />
              <span><strong>Email Recovery &amp; Isolation:</strong> Reset passwords safely via 6-digit email verification and keep workspaces isolated.</span>
            </li>
          </ul>

          <div className="pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-[#b7aa97]">
            <span>Powered by 11 Sarvam AI Products</span>
            <span className="font-bold text-[#ffbe94]">Stop Procrastinating</span>
          </div>
        </div>

        <div className="lg:col-span-7 panel p-6 sm:p-8 flex flex-col justify-center">
          {pendingVerify ? (
            <form onSubmit={handleVerifySignupEmail} className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-800">
                <ShieldCheck size={20} />
                <h2 className="text-xl font-extrabold text-[var(--text)]">Verify your email</h2>
              </div>
              {infoMsg && (
                <p role="status" className="text-xs font-medium text-emerald-800 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3.5 py-2.5">
                  {infoMsg}
                </p>
              )}
              <div>
                <label className="field-label" htmlFor="verify-otp">6-digit verification code</label>
                <input
                  id="verify-otp"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  placeholder="123456"
                  className="field tracking-widest font-bold"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                />
              </div>
              {error && (
                <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                  {error}
                </div>
              )}
              <button type="submit" disabled={loading} className="btn w-full">
                {loading ? "Verifying..." : "Verify Email & Open Workspace"} <ArrowRight size={15} />
              </button>
              <button
                type="button"
                className="btn btn-secondary w-full"
                onClick={() => onAuthenticated && onAuthenticated(pendingVerify.user, pendingVerify)}
              >
                Skip for now (verify later in Settings)
              </button>
            </form>
          ) : (
            <>
              <div className="inline-flex rounded-xl border border-[var(--line-strong)] bg-[var(--nested-bg)] p-1 mb-6 self-start">
                <button
                  type="button"
                  className={`px-4 py-2 rounded-lg text-xs font-extrabold transition ${
                    mode === "login"
                      ? "bg-[#171310] text-[#f8f0e0] shadow-sm"
                      : "text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                  onClick={() => switchMode("login")}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className={`px-4 py-2 rounded-lg text-xs font-extrabold transition ${
                    mode === "register"
                      ? "bg-[#171310] text-[#f8f0e0] shadow-sm"
                      : "text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                  onClick={() => switchMode("register")}
                >
                  Create Account
                </button>
              </div>

              <div className="mb-5">
                <h2 className="text-xl font-extrabold text-[var(--text)]">
                  {mode === "login"
                    ? "Welcome back"
                    : mode === "register"
                    ? "Create your MUDICHIDU account"
                    : "Reset your password"}
                </h2>
                <p className="text-xs text-[var(--muted)] mt-1">
                  {mode === "login"
                    ? "Sign in with your email and password to restore your saved goals, tasks, and preferences."
                    : mode === "register"
                    ? "Save your profile, preferred language, and action plans so nothing gets lost between visits."
                    : "Enter your account email to receive a 6-digit verification code and choose a new password."}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === "register" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="field-label" htmlFor="auth-name">Full name</label>
                      <div className="relative">
                        <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                        <input
                          id="auth-name"
                          type="text"
                          required
                          maxLength={80}
                          placeholder="e.g. Aishwarya"
                          className="field !pl-9"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="field-label" htmlFor="auth-lang">Preferred language</label>
                      <select
                        id="auth-lang"
                        className="field"
                        value={preferredLanguage}
                        onChange={(e) => setPreferredLanguage(e.target.value)}
                      >
                        {LANGUAGES.map((l) => (
                          <option key={l} value={l}>{l}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="field-label" htmlFor="auth-email">Email address</label>
                  <div className="relative">
                    <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="you@example.com"
                      className="field !pl-9"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>

                {mode === "forgot" && forgotStep === 2 && (
                  <div>
                    <label className="field-label" htmlFor="forgot-code">6-digit email code</label>
                    <div className="relative">
                      <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                      <input
                        id="forgot-code"
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={6}
                        placeholder="Enter 6-digit code"
                        className="field !pl-9 tracking-widest font-bold"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {(mode !== "forgot" || forgotStep === 2) && (
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="field-label" htmlFor="auth-password">
                        {mode === "forgot" ? "New password" : "Password"}
                      </label>
                      {mode === "login" && (
                        <button
                          type="button"
                          className="text-xs font-bold text-orange-800 hover:underline mb-1"
                          onClick={() => switchMode("forgot")}
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" />
                      <input
                        id="auth-password"
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={mode === "register" || mode === "forgot" ? 6 : 1}
                        autoComplete={mode === "login" ? "current-password" : "new-password"}
                        placeholder={
                          mode === "register" || mode === "forgot"
                            ? "At least 6 characters"
                            : "Enter your password"
                        }
                        className="field !pl-9 !pr-10"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--text)]"
                        onClick={() => setShowPassword((s) => !s)}
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                )}

                {mode === "register" && (
                  <label className="flex items-center gap-2.5 text-xs text-[var(--text-soft)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={claimGuest}
                      onChange={(e) => setClaimGuest(e.target.checked)}
                    />
                    <span>Save any existing guest tasks &amp; goals from this browser into my new account</span>
                  </label>
                )}

                {mode === "login" && (
                  <label className="flex items-center gap-2.5 text-xs text-[var(--text-soft)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={mergeGuest}
                      onChange={(e) => setMergeGuest(e.target.checked)}
                    />
                    <span>Also import current browser guest tasks into this account</span>
                  </label>
                )}

                {infoMsg && (
                  <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
                    {infoMsg}
                  </div>
                )}

                {slowWake && !error && (
                  <div role="status" className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-amber-900">
                    Waking up backend server — free-tier cold starts take ~20–30 seconds on the first request...
                  </div>
                )}

                {error && (
                  <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-800">
                    {error}
                  </div>
                )}

                <button type="submit" disabled={loading} className="btn w-full">
                  {loading
                    ? mode === "login"
                      ? "Signing in..."
                      : mode === "register"
                      ? "Creating account..."
                      : forgotStep === 1
                      ? "Sending code..."
                      : "Resetting password..."
                    : mode === "login"
                    ? "Sign In to Workspace"
                    : mode === "register"
                    ? "Create Account & Remember Details"
                    : forgotStep === 1
                    ? "Send 6-Digit Reset Code"
                    : "Reset Password & Sign In"}
                  <ArrowRight size={15} />
                </button>

                {mode === "forgot" && (
                  <div className="flex items-center justify-between text-xs pt-1">
                    {forgotStep === 2 ? (
                      <button
                        type="button"
                        className="font-bold text-orange-800 hover:underline"
                        onClick={() => {
                          setForgotStep(1);
                          setError("");
                        }}
                      >
                        Request a new code
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      className="font-bold text-[var(--muted)] hover:text-[var(--text)]"
                      onClick={() => switchMode("login")}
                    >
                      Back to Sign In
                    </button>
                  </div>
                )}
              </form>

              {onContinueGuest && (
                <div className="mt-5 pt-5 border-t border-[var(--line)] space-y-2.5">
                  <button
                    type="button"
                    className="btn btn-secondary w-full"
                    onClick={onContinueGuest}
                  >
                    Continue as Guest (Try in 1 Click)
                  </button>
                  <p className="text-[11px] text-center text-[var(--muted)]">
                    Guest mode keeps data in this browser only. Sign in anytime from the sidebar or Settings to sync your profile.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-[11px] text-[var(--muted)]">
        MUDICHIDU · Sarvam AI Hackathon · Passwords hashed with scrypt &amp; session tokens protected server-side.
      </footer>
    </div>
  );
}
