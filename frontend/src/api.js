const VISITOR_KEY = "mudichidu_visitor_id";
const GUEST_TOKEN_KEY = "mudichidu_guest_token";
const LEGACY_VISITOR_KEY = "mudichidu_legacy_visitor_id";
const AUTH_TOKEN_KEY = "mudichidu_auth_token";
const AUTH_USER_KEY = "mudichidu_auth_user";
const GUEST_MODE_KEY = "mudichidu_guest_mode";
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
export const TUTORIAL_VIDEO_URL = "https://youtu.be/re83K5UEcJk";

let guestBootstrapPromise = null;
let wakePromise = null;
const wakingListeners = new Set();
const authClearedListeners = new Set();
let isBackendWaking = false;

const REMOTE_RETRY_DELAYS_MS = [2500, 4000, 5000, 7000, 9000, 10000, 12000];
const LOCAL_RETRY_DELAYS_MS = [1500];

function setBackendWaking(next) {
  if (isBackendWaking === next) return;
  isBackendWaking = next;
  wakingListeners.forEach((fn) => {
    try {
      fn(next);
    } catch {}
  });
}

export function subscribeBackendWaking(listener) {
  wakingListeners.add(listener);
  listener(isBackendWaking);
  return () => wakingListeners.delete(listener);
}

function isTransientGatewayStatus(status) {
  return status === 502 || status === 503 || status === 504;
}

function isLocalHost() {
  return (
    typeof window !== "undefined" &&
    ["localhost", "127.0.0.1"].includes(window.location.hostname)
  );
}

export function getAuthToken() {
  return localStorage.getItem(AUTH_TOKEN_KEY) || "";
}

export function getGuestToken() {
  return localStorage.getItem(GUEST_TOKEN_KEY) || "";
}

export function getLegacyVisitorId() {
  return localStorage.getItem(LEGACY_VISITOR_KEY) || "";
}

export function setGuestSession(guestToken, visitorId = "") {
  if (!guestToken) return;
  const resolvedId = visitorId || guestToken.split(".")[0] || "";
  const prev = localStorage.getItem(VISITOR_KEY);
  if (prev && prev !== resolvedId && !prev.startsWith("g_") && !localStorage.getItem(LEGACY_VISITOR_KEY)) {
    localStorage.setItem(LEGACY_VISITOR_KEY, prev);
  }
  localStorage.setItem(GUEST_TOKEN_KEY, guestToken);
  if (resolvedId) {
    localStorage.setItem(VISITOR_KEY, resolvedId);
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAuthSession(token, user) {
  if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
  if (user) localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  localStorage.removeItem(GUEST_MODE_KEY);
}

export function clearAuthSession() {
  const hadSession = Boolean(localStorage.getItem(AUTH_TOKEN_KEY) || localStorage.getItem(AUTH_USER_KEY));
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
  if (hadSession) {
    authClearedListeners.forEach((fn) => {
      try {
        fn();
      } catch {}
    });
  }
}

export function subscribeAuthCleared(listener) {
  authClearedListeners.add(listener);
  return () => authClearedListeners.delete(listener);
}

export function isGuestMode() {
  return localStorage.getItem(GUEST_MODE_KEY) === "1";
}

export function setGuestMode(enabled) {
  if (enabled) {
    localStorage.setItem(GUEST_MODE_KEY, "1");
  } else {
    localStorage.removeItem(GUEST_MODE_KEY);
  }
}

export function getVisitorId() {
  const gt = getGuestToken();
  if (gt && gt.includes(".")) {
    const id = gt.split(".")[0];
    if (localStorage.getItem(VISITOR_KEY) !== id) {
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  }
  return localStorage.getItem(VISITOR_KEY) || "";
}

async function fetchWithWakeRetry(url, fetchOptions, method = "GET") {
  const delays = API_BASE_URL ? REMOTE_RETRY_DELAYS_MS : LOCAL_RETRY_DELAYS_MS;
  const maxAttempts = delays.length + 1;
  let res;
  let hadRetry = false;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      res = await fetch(url, fetchOptions);
    } catch {
      const canRetry = attempt < delays.length && (Boolean(API_BASE_URL) || method === "GET");
      if (canRetry) {
        hadRetry = true;
        if (API_BASE_URL) setBackendWaking(true);
        await new Promise((r) => setTimeout(r, delays[attempt]));
        continue;
      }
      if (hadRetry) setBackendWaking(false);
      throw new Error(
        API_BASE_URL
          ? `Cannot reach backend at ${API_BASE_URL}. If hosted on Render Free Tier, wait ~30–45s for wake-up and confirm ALLOWED_ORIGINS includes ${window.location.origin}.`
          : "Cannot reach backend API. Check that the backend server is running."
      );
    }
    const canRetryStatus =
      isTransientGatewayStatus(res.status) &&
      attempt < delays.length &&
      (Boolean(API_BASE_URL) || method === "GET");
    if (canRetryStatus) {
      hadRetry = true;
      if (API_BASE_URL) setBackendWaking(true);
      await new Promise((r) => setTimeout(r, delays[attempt]));
      continue;
    }
    break;
  }
  if (res && !isTransientGatewayStatus(res.status)) {
    setBackendWaking(false);
  } else if (hadRetry) {
    setBackendWaking(false);
  }
  return res;
}

export function wakeBackend() {
  if (!wakePromise) {
    wakePromise = fetchWithWakeRetry(
      `${API_BASE_URL}/api/health`,
      { method: "GET", credentials: "same-origin" },
      "GET",
    )
      .catch(() => null)
      .finally(() => {
        wakePromise = null;
      });
  }
  return wakePromise;
}

export async function ensureGuestSession() {
  const existing = getGuestToken();
  if (existing && existing.includes(".")) return existing;

  // Preserve any pre-upgrade unsigned visitor ID reference before rotating to a server-signed guest session.
  const unsigned = localStorage.getItem(VISITOR_KEY);
  if (unsigned && !unsigned.startsWith("g_") && !localStorage.getItem(LEGACY_VISITOR_KEY)) {
    localStorage.setItem(LEGACY_VISITOR_KEY, unsigned);
  }

  if (!guestBootstrapPromise) {
    guestBootstrapPromise = (async () => {
      const res = await fetchWithWakeRetry(
        `${API_BASE_URL}/api/auth/guest`,
        { method: "POST", credentials: "same-origin" },
        "GET",
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.guest_token) {
        throw new Error(data?.detail || "Could not initialize secure guest session.");
      }
      setGuestSession(data.guest_token, data.visitor_id);
      return data.guest_token;
    })().finally(() => {
      guestBootstrapPromise = null;
    });
  }
  return guestBootstrapPromise;
}

export async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = getAuthToken();
  const skipGuestBootstrap =
    Boolean(token) ||
    path.startsWith("/api/auth/login") ||
    path.startsWith("/api/auth/register") ||
    path.startsWith("/api/auth/guest") ||
    path.startsWith("/api/health") ||
    path.startsWith("/api/system/capabilities");

  if (token) {
    if (!headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  } else if (!skipGuestBootstrap) {
    const guestTok = await ensureGuestSession();
    headers.set("X-Guest-Token", guestTok);
    headers.set("X-Visitor-Id", getVisitorId());
  } else {
    const gt = getGuestToken();
    if (gt) {
      headers.set("X-Guest-Token", gt);
      headers.set("X-Visitor-Id", getVisitorId());
    }
  }

  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const method = (options.method || "GET").toUpperCase();
  const url = `${API_BASE_URL}${path}`;
  const res = await fetchWithWakeRetry(url, { ...options, credentials: "same-origin", headers }, method);

  if (!token) {
    const issuedToken = res.headers.get("X-Guest-Token");
    const issuedId = res.headers.get("X-Visitor-Id");
    if (issuedToken) {
      setGuestSession(issuedToken, issuedId || "");
    }
  }

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("audio/")) {
    if (!res.ok) throw new Error("Voice request failed.");
    return res.blob();
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith("/api/auth/login")) {
      clearAuthSession();
    }
    if (res.status === 403 && !token && getGuestToken() && typeof data?.detail === "string" && data.detail.toLowerCase().includes("guest session")) {
      localStorage.removeItem(GUEST_TOKEN_KEY);
    }
    if (res.status === 404 && !API_BASE_URL && !isLocalHost() && path.startsWith("/api/")) {
      throw new Error(
        "Vercel frontend is not connected to your Render backend. Set VITE_API_BASE_URL in Vercel Environment Variables to your Render URL and redeploy."
      );
    }
    if (isTransientGatewayStatus(res.status) && API_BASE_URL) {
      throw new Error(
        `Backend server at ${API_BASE_URL} is waking up or temporarily unavailable (${res.status}). Please wait a moment and try again.`
      );
    }
    const detail = typeof data?.detail === "string" ? data.detail : null;
    throw new Error(detail || "Request failed. Check that the backend is running.");
  }
  return data;
}

export const checkBackendHealth = () => apiFetch("/api/health");

const jsonReq = (path, method, body) =>
  apiFetch(path, { method, body: body !== undefined ? JSON.stringify(body) : undefined });

export const LANGUAGES = [
  "English", "Tamil", "Tanglish", "Hindi", "Telugu", "Kannada", "Malayalam",
  "Bengali", "Marathi", "Gujarati", "Punjabi", "Odia",
];

// Dashboard
export const getDashboard = () => apiFetch("/api/dashboard");
export const getDailyRecommendation = (language = "English") =>
  jsonReq("/api/dashboard/recommendation", "POST", { language });

// AI Coach
export const analyzeGoal = (goal, language = "English", struggle = "") =>
  jsonReq("/api/goals/analyze", "POST", { goal, language, struggle });
export const resolveGoal = (body) => jsonReq("/api/goals/resolve", "POST", body);

// Chat Assistant
export const getChatHistory = () => apiFetch("/api/chat");
export const sendChatMessage = (message, language = "English") =>
  jsonReq("/api/chat", "POST", { message, language });
export const clearChatHistory = () => apiFetch("/api/chat", { method: "DELETE" });

// Goals & Milestones
export const getGoals = () => apiFetch("/api/goals-manage");
export const createGoal = (body) => jsonReq("/api/goals-manage", "POST", body);
export const updateGoal = (id, body) => jsonReq(`/api/goals-manage/${id}`, "PATCH", body);
export const deleteGoal = (id) => apiFetch(`/api/goals-manage/${id}`, { method: "DELETE" });
export const addMilestone = (goalId, title) =>
  jsonReq(`/api/goals-manage/${goalId}/milestones`, "POST", { title });
export const updateMilestone = (goalId, mid, body) =>
  jsonReq(`/api/goals-manage/${goalId}/milestones/${mid}`, "PATCH", body);
export const deleteMilestone = (goalId, mid) =>
  apiFetch(`/api/goals-manage/${goalId}/milestones/${mid}`, { method: "DELETE" });
export const milestoneToTask = (goalId, mid) =>
  jsonReq(`/api/goals-manage/${goalId}/milestones/${mid}/to-task`, "POST", {});
export const generateGoalPlan = (goalId, language = "English", save = true) =>
  jsonReq(`/api/goals-manage/${goalId}/generate-plan`, "POST", { language, save });

// Tasks & Recovery
export const getTasks = () => apiFetch("/api/tasks");
export const createTask = (body) => jsonReq("/api/tasks", "POST", body);
export const updateTask = (id, body) => jsonReq(`/api/tasks/${id}`, "PATCH", body);
export const deleteTask = (id) => apiFetch(`/api/tasks/${id}`, { method: "DELETE" });
export const askStuckQuestion = (taskId) => jsonReq(`/api/tasks/${taskId}/stuck`, "POST");
export const recoverTask = (taskId, body) => jsonReq(`/api/tasks/${taskId}/recover`, "POST", body);
export const getRecoveryAttempts = () => apiFetch("/api/recovery/attempts");
export const recordRecoveryOutcome = (attemptId, body) =>
  jsonReq(`/api/recovery/attempts/${attemptId}/outcome`, "POST", body);

// Scheduler
export const getSchedule = (date) =>
  apiFetch(date ? `/api/schedule?date=${encodeURIComponent(date)}` : "/api/schedule");
export const createScheduleBlock = (body) => jsonReq("/api/schedule", "POST", body);
export const updateScheduleBlock = (id, body) => jsonReq(`/api/schedule/${id}`, "PATCH", body);
export const deleteScheduleBlock = (id) => apiFetch(`/api/schedule/${id}`, { method: "DELETE" });
export const recommendSchedule = (language = "English") =>
  jsonReq("/api/schedule/recommend", "POST", { language });

// Memory, History, Insights
export const getMemory = () => apiFetch("/api/memory");
export const addMemoryItem = (body) => jsonReq("/api/memory", "POST", body);
export const deleteMemoryItem = (id) => apiFetch(`/api/memory/${id}`, { method: "DELETE" });
export const clearMemoryItems = () => apiFetch("/api/memory", { method: "DELETE" });

export const getHistory = (blocker = "") =>
  apiFetch(blocker ? `/api/history?blocker=${encodeURIComponent(blocker)}` : "/api/history");
export const deleteHistoryItem = (id) => apiFetch(`/api/history/${id}`, { method: "DELETE" });
export const clearHistoryItems = () => apiFetch("/api/history", { method: "DELETE" });

export const getInsights = () => apiFetch("/api/insights");

// Tools: Deadline Rescue & Email Assistant
export const analyzeRescue = (body) => jsonReq("/api/rescue/analyze", "POST", body);
export const applyRescue = (body) => jsonReq("/api/rescue/apply", "POST", body);

export const getEmailDrafts = () => apiFetch("/api/email/drafts");
export const createEmailDraft = (body) => jsonReq("/api/email/draft", "POST", body);
export const updateEmailDraft = (id, body) => jsonReq(`/api/email/drafts/${id}`, "PATCH", body);
export const deleteEmailDraft = (id) => apiFetch(`/api/email/drafts/${id}`, { method: "DELETE" });

// Settings & Voice
export const getCapabilities = () => apiFetch("/api/system/capabilities");
export const getSettings = () => apiFetch("/api/settings");
export const updateSettings = (body) => jsonReq("/api/settings", "PATCH", body);
export const exportVisitorData = () => apiFetch("/api/settings/export");
export const clearVisitorData = (scope) =>
  apiFetch(`/api/settings/data?scope=${encodeURIComponent(scope)}`, { method: "DELETE" });

export const DEFAULT_VOICE_SPEAKER = "shubh_en_recovery";

const LEGACY_SPEAKER_MAP = {
  shubh: "shubh_en_recovery",
  ritu: "ritu_en_edtech",
  priya: "priya_hi_recovery",
  neha: "neha_en_customer",
  rahul: "rahul_hi_conversational",
  pooja: "pooja_te_conversation",
  simran: "simran_en_recovery",
  kavya: "kavya_hi_conversational",
};

export const BULBUL_SPEAKERS = [
  { id: "shubh_en_recovery", label: "Shubh · EN Recovery (Default)" },
  { id: "simran_en_recovery", label: "Simran · EN Recovery" },
  { id: "ritu_en_edtech", label: "Ritu · EN Coach" },
  { id: "neha_en_customer", label: "Neha · EN Warm" },
  { id: "sanchita_en_recovery", label: "Sanchita · EN Support" },
  { id: "dev_en_recovery", label: "Dev · EN Recovery" },
  { id: "rohan_en_recovery", label: "Rohan · EN Recovery" },
  { id: "shubh_enhi_companion", label: "Shubh · EN/HI Companion" },
  { id: "simran_enhi_companion", label: "Simran · EN/HI Companion" },
  { id: "priya_hi_recovery", label: "Priya · HI Recovery" },
  { id: "rahul_hi_conversational", label: "Rahul · HI Conversational" },
  { id: "kavya_hi_conversational", label: "Kavya · HI Conversational" },
  { id: "pooja_te_conversation", label: "Pooja · TE Conversational" },
  { id: "gokul_ta_narration", label: "Gokul · TA Narration" },
  { id: "vijay_ta_narration", label: "Vijay · TA Narration" },
];

export function normalizeSpeaker(speaker) {
  const clean = (speaker || "").trim();
  if (clean in LEGACY_SPEAKER_MAP) return LEGACY_SPEAKER_MAP[clean];
  if (BULBUL_SPEAKERS.some((s) => s.id === clean)) return clean;
  return DEFAULT_VOICE_SPEAKER;
}

export const transcribeAudio = (formData, path = "/api/voice/transcribe") =>
  apiFetch(path, { method: "POST", body: formData });
export const speakText = (text, language = "English", speaker = DEFAULT_VOICE_SPEAKER) =>
  jsonReq("/api/voice/speak", "POST", { text, language, speaker: normalizeSpeaker(speaker) });
export const translateText = (text, language) =>
  jsonReq("/api/voice/translate", "POST", { text, language });

// Authentication & Remembered Profile
export const registerUser = (body) =>
  jsonReq("/api/auth/register", "POST", {
    ...body,
    guest_visitor_id: getVisitorId() || null,
    guest_token: getGuestToken() || null,
  });
export const loginUser = (body) =>
  jsonReq("/api/auth/login", "POST", {
    ...body,
    guest_visitor_id: getVisitorId() || null,
    guest_token: getGuestToken() || null,
  });
export const getMe = () => apiFetch("/api/auth/me");
export const logoutUser = () => apiFetch("/api/auth/logout", { method: "POST" }).catch(() => ({ ok: true }));
export const updateProfile = (body) => jsonReq("/api/auth/profile", "PATCH", body);
