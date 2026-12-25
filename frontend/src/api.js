async function post(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const detail = typeof data?.detail === "string" ? data.detail : null;
    throw new Error(detail || "Request failed. Check that the backend is running.");
  }
  return data;
}

export const analyzeGoal = (goal, language) => post("/api/goals/analyze", { goal, language });
export const resolveGoal = (body) => post("/api/goals/resolve", body);