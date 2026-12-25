export async function analyzeGoal(goal) {
  const res = await fetch("/api/goals/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ goal }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const detail = typeof data?.detail === "string" ? data.detail : null;
    throw new Error(detail || "Analysis failed. Check that the backend is running.");
  }
  return data;
}
