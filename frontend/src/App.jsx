import { useState } from "react";
import { analyzeGoal } from "./api";
import Result from "./components/Result";

export default function App() {
  const [goal, setGoal] = useState("");
  const [state, setState] = useState({ status: "idle" });
  const loading = state.status === "loading";

  async function submit() {
    setState({ status: "loading" });
    try {
      setState({ status: "success", data: await analyzeGoal(goal) });
    } catch (e) {
      setState({ status: "error", error: e.message });
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <p className="text-xl font-bold text-violet-400">MUDICHIDU</p>
      <p className="text-sm text-indigo-300">Understand. Remember. Resolve. Execute.</p>
      <h1 className="mt-10 text-4xl font-semibold">What have you been putting off?</h1>
      <textarea
        aria-label="Your goal or unfinished task"
        className="mt-6 h-36 w-full rounded-xl border border-indigo-700 bg-indigo-950 p-4 focus:outline-2 focus:outline-violet-400"
        maxLength={2000}
        placeholder="3 AI jobs apply pannanum, but resume ready illa"
        value={goal}
        onChange={(e) => setGoal(e.target.value)}
      />
      <button
        className="mt-3 rounded-lg bg-violet-600 px-6 py-3 font-semibold hover:bg-violet-500 disabled:opacity-50"
        disabled={loading || goal.trim().length < 3}
        onClick={submit}
      >
        {loading ? "Analyzing..." : "Analyze"}
      </button>
      {state.status === "error" && <p role="alert" className="mt-4 text-rose-300">{state.error}</p>}
      {state.status === "success" && <Result data={state.data} />}
    </main>
  );
}
