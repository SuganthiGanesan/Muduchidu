import { useEffect, useRef, useState } from "react";
import { Phone, PhoneOff, Radio } from "lucide-react";
import { BrowserAudioInterface, ConversationAgent, InteractionType } from "sarvam-conv-ai-sdk/browser";
import { apiFetch } from "../api";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export default function VoiceCoach() {
  const agent = useRef(null);
  const [status, setStatus] = useState("idle");
  const [lines, setLines] = useState([]);
  const [error, setError] = useState("");

  async function stop() {
    const current = agent.current;
    agent.current = null;
    setStatus("idle");
    await current?.stop().catch(() => {});
  }

  useEffect(() => () => { agent.current?.stop().catch(() => {}); }, []);

  async function start() {
    setStatus("connecting");
    setError("");
    setLines([]);
    try {
      const ids = await apiFetch("/api/coach/config");
      const baseOrigin = API_BASE_URL || window.location.origin;
      agent.current = new ConversationAgent({
        apiKey: "",
        baseUrl: `${baseOrigin}/api/sarvam/`,
        config: {
          ...ids,
          user_identifier: crypto.randomUUID(),
          user_identifier_type: "custom",
          interaction_type: InteractionType.CALL,
          input_sample_rate: 16000,
          output_sample_rate: 16000,
        },
        audioInterface: new BrowserAudioInterface(),
        transcriptCallback: async (m) => setLines((old) => [...old.slice(-7), `${m.role}: ${m.content}`]),
      });
      await agent.current.start();
      if ((await agent.current.waitForConnect(10)) === false) throw new Error("Could not connect.");
      setStatus("live");
    } catch (e) {
      await stop();
      setError(e.message || "Could not start the voice coach.");
    }
  }

  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="stat-icon">
            <Radio size={17} />
          </div>
          <div>
            <p className="pixel !text-[var(--orange-strong)]">SARVAM VOICE AGENTS</p>
            <h2 className="section-title mt-0.5">Talk to your voice coach</h2>
            <p className="section-desc">
              Have a live spoken coaching call to talk through resistance out loud.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {status === "live" && <span className="badge badge-green">Live call</span>}
          <button
            type="button"
            className={`btn btn-sm ${status === "live" ? "btn-danger" : ""}`}
            disabled={status === "connecting"}
            onClick={status === "live" ? stop : start}
          >
            {status === "live" ? (
              <>
                <PhoneOff size={14} /> End conversation
              </>
            ) : status === "connecting" ? (
              "Connecting..."
            ) : (
              <>
                <Phone size={14} /> Start talking
              </>
            )}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}

      {lines.length > 0 && (
        <div className="rounded-xl nested-box p-3.5 space-y-1.5">
          <p className="pixel">LIVE TRANSCRIPT</p>
          <ul className="space-y-1 text-xs text-[var(--text)]">
            {lines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
