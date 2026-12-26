import { useState } from "react";
import { analyzeGoal } from "../api";
import { Mic } from "../components/Voice";
import Result from "../components/Result";

export default function Coach() {
  const [goal, setGoal] = useState("");
  const [language, setLanguage] = useState("English");
  const [state, setState] = useState({ status: "idle" });
  const loading = state.status === "loading";

  async function submit() {
    setState({ status: "loading" });
    try {
      setState({ status: "success", data: await analyzeGoal(goal, language), goal, language });
    } catch (e) {
      setState({ status: "error", error: e.message });
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <p className="text-2xl font-bold">MUDICHIDU</p>
      <p className="pixel mt-1 uppercase">Understand. Remember. Resolve. Execute.</p>
      <h1 className="mt-10 text-4xl font-bold leading-tight sm:text-5xl">What have you been putting off?</h1>
      <div className="card mt-8">
      <label htmlFor="goal" className="pixel">YOUR STUCK TASK</label>
      <textarea
        id="goal"
        aria-label="Your goal or unfinished task"
        className="field mt-4 h-32"
        maxLength={2000}
        placeholder="3 AI jobs apply pannanum, but resume ready illa"
        value={goal}
        onChange={(e) => setGoal(e.target.value)}
      />
      <div className="mt-3">
        <Mic onText={(t) => setGoal((old) => `${old} ${t}`.trim())} />
      </div>
      <label className="pixel mt-3 block">
        REPLY LANGUAGE
        <select className="field mt-1 !p-2" value={language} onChange={(e) => setLanguage(e.target.value)}>
          {["English", "Tamil", "Tanglish", "Hindi", "Telugu", "Kannada", "Malayalam", "Bengali", "Marathi", "Gujarati", "Punjabi", "Odia"].map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </label>
      <button
        className="btn mt-4"
        disabled={loading || goal.trim().length < 3}
        onClick={submit}
      >
        {loading ? "Analyzing..." : "Analyze"}
      </button>
      </div>
      {state.status === "error" && <p role="alert" className="mt-4 text-rose-300">{state.error}</p>}
      {state.status === "success" && <Result key={state.data.goal_title + state.goal} data={state.data} goal={state.goal} language={state.language} />}
    </main>
  );
}
