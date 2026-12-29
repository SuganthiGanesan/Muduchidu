import { useEffect, useRef, useState } from "react";
import { Download, Mic, Phone, PhoneOff, Radio, Send, Volume2 } from "lucide-react";
import { BrowserAudioInterface, ConversationAgent, InteractionType } from "sarvam-conv-ai-sdk/browser";
import {
  apiFetch, BULBUL_SPEAKERS, normalizeSpeaker, sendChatMessage, speakText,
  transcribeAudio, updateSettings,
} from "../api";
import { Speak, toWav, triggerBlobDownload } from "./Voice";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

class RecordingBrowserAudioInterface extends BrowserAudioInterface {
  constructor(sampleRate = 16000, options = {}) {
    super(sampleRate, options);
    this.onRecordingReady = options.onRecordingReady;
    this._recChunks = [];
    this._recorder = undefined;
    this._recDest = undefined;
    this._micMixNode = undefined;
  }

  async start(inputCallback) {
    await super.start(inputCallback);
    this._recChunks = [];
    if (
      this.playbackContext &&
      this.outputGainNode &&
      this.mediaStream &&
      typeof MediaRecorder !== "undefined"
    ) {
      this._recDest = this.playbackContext.createMediaStreamDestination();
      this.outputGainNode.connect(this._recDest);
      this._micMixNode = this.playbackContext.createMediaStreamSource(this.mediaStream);
      this._micMixNode.connect(this._recDest);
      const preferredMime = MediaRecorder.isTypeSupported?.("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "";
      this._recorder = preferredMime
        ? new MediaRecorder(this._recDest.stream, { mimeType: preferredMime })
        : new MediaRecorder(this._recDest.stream);
      this._recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) this._recChunks.push(e.data);
      };
      this._recorder.start(250);
    }
  }

  async waitForPlaybackDrain(maxMs = 1500) {
    const start = Date.now();
    while (this.activeSources?.size > 0 && Date.now() - start < maxMs) {
      await new Promise((r) => setTimeout(r, 80));
    }
  }

  async stop() {
    let rawBlob = null;
    if (this._recorder && this._recorder.state !== "inactive") {
      rawBlob = await new Promise((resolve) => {
        const rec = this._recorder;
        const chunks = this._recChunks;
        rec.onstop = () => {
          resolve(chunks.length ? new Blob(chunks, { type: rec.mimeType || "audio/webm" }) : null);
        };
        try {
          rec.stop();
        } catch {
          resolve(null);
        }
      });
    }
    try {
      this._micMixNode?.disconnect();
    } catch {}
    try {
      this._recDest?.disconnect();
    } catch {}
    this._micMixNode = undefined;
    this._recDest = undefined;
    this._recorder = undefined;
    this._recChunks = [];
    await super.stop();
    if (rawBlob && this.onRecordingReady) {
      this.onRecordingReady(rawBlob);
    }
  }
}

const SUPPORTED_AGENT_LANGUAGES = new Set([
  "English", "Tamil", "Hindi", "Telugu", "Kannada", "Malayalam",
  "Bengali", "Marathi", "Gujarati", "Punjabi", "Odia",
]);

function resolveAgentLanguage(preferred) {
  if (preferred === "Tanglish") return "Tamil";
  return SUPPORTED_AGENT_LANGUAGES.has(preferred) ? preferred : "English";
}

export default function VoiceCoach({
  settings,
  onSettingsUpdated,
  voiceSpeaker,
  onVoiceChange,
  voiceSaving = false,
}) {
  const agent = useRef(null);
  const audioIfaceRef = useRef(null);
  const finishingRef = useRef(false);
  const [callMode, setCallMode] = useState("bulbul");
  const [status, setStatus] = useState("idle");
  const [bulbulPhase, setBulbulPhase] = useState("idle");
  const [lines, setLines] = useState([]);
  const [callRecording, setCallRecording] = useState(null);
  const [preparingRecording, setPreparingRecording] = useState(false);
  const [localSaving, setLocalSaving] = useState(false);
  const [error, setError] = useState("");
  const recordingUrlRef = useRef("");

  const activeSpeaker = normalizeSpeaker(voiceSpeaker || settings?.voice_speaker);
  const activeLanguage = settings?.preferred_language || "English";
  const activeSpeakerLabel =
    BULBUL_SPEAKERS.find((s) => s.id === activeSpeaker)?.label || activeSpeaker;
  const activeSpeakerName = activeSpeakerLabel.split("·")[0].trim();

  const activeSpeakerRef = useRef(activeSpeaker);
  const activeLanguageRef = useRef(activeLanguage);
  activeSpeakerRef.current = activeSpeaker;
  activeLanguageRef.current = activeLanguage;

  // Refs for multi-voice Bulbul v4 Flash + Saaras v4 live call engine
  const bulbulActiveRef = useRef(false);
  const bulbulCtxRef = useRef(null);
  const bulbulStreamRef = useRef(null);
  const bulbulCallRecRef = useRef(null);
  const bulbulCallChunksRef = useRef([]);
  const bulbulTurnRecRef = useRef(null);
  const bulbulTurnTimerRef = useRef(null);
  const bulbulSourceRef = useRef(null);
  const bulbulDestRef = useRef(null);
  const bulbulMicNodeRef = useRef(null);

  async function handleSelectVoice(nextId) {
    setCallMode("bulbul");
    if (onVoiceChange) {
      await onVoiceChange(nextId);
      return;
    }
    const normalized = normalizeSpeaker(nextId);
    if (onSettingsUpdated) {
      onSettingsUpdated((prev) => ({ ...(prev || {}), voice_speaker: normalized }));
    }
    setLocalSaving(true);
    try {
      const updated = await updateSettings({ voice_speaker: normalized });
      if (onSettingsUpdated) onSettingsUpdated(updated);
    } catch {
      // Ignore transient error; local selection remains active.
    } finally {
      setLocalSaving(false);
    }
  }

  function clearCallRecording() {
    if (recordingUrlRef.current) {
      URL.revokeObjectURL(recordingUrlRef.current);
      recordingUrlRef.current = "";
    }
    setCallRecording(null);
  }

  async function finalizeRecording(rawBlob) {
    setPreparingRecording(true);
    try {
      let finalBlob = rawBlob;
      let ext = "webm";
      try {
        finalBlob = await toWav(rawBlob);
        ext = "wav";
      } catch {
        // Keep original container if offline decode isn't supported for this stream.
      }
      clearCallRecording();
      const url = URL.createObjectURL(finalBlob);
      recordingUrlRef.current = url;
      setCallRecording({ blob: finalBlob, url, ext });
    } finally {
      setPreparingRecording(false);
    }
  }

  async function playBulbulInCall(text) {
    if (!bulbulActiveRef.current) return;
    const ctx = bulbulCtxRef.current;
    const dest = bulbulDestRef.current;
    if (!ctx) return;
    setBulbulPhase("speaking");
    const blob = await speakText(text, activeLanguageRef.current, activeSpeakerRef.current);
    if (!bulbulActiveRef.current) return;
    const audioBuf = await ctx.decodeAudioData(await blob.arrayBuffer());
    if (!bulbulActiveRef.current) return;
    if (ctx.state === "suspended") await ctx.resume();
    await new Promise((resolve) => {
      const src = ctx.createBufferSource();
      src.buffer = audioBuf;
      src.connect(ctx.destination);
      if (dest) src.connect(dest);
      bulbulSourceRef.current = src;
      src.onended = () => {
        if (bulbulSourceRef.current === src) bulbulSourceRef.current = null;
        resolve();
      };
      src.start();
    });
  }

  function startBulbulTurn() {
    if (!bulbulActiveRef.current || !bulbulStreamRef.current) return;
    clearTimeout(bulbulTurnTimerRef.current);
    const stream = bulbulStreamRef.current;
    const rec = new MediaRecorder(stream);
    const chunks = [];
    rec.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    rec.onstop = async () => {
      clearTimeout(bulbulTurnTimerRef.current);
      if (bulbulTurnRecRef.current === rec) bulbulTurnRecRef.current = null;
      if (!bulbulActiveRef.current || !chunks.length) return;
      setBulbulPhase("thinking");
      try {
        const wav = await toWav(new Blob(chunks, { type: rec.mimeType || "audio/webm" }));
        const fd = new FormData();
        fd.append("file", wav, "speech.wav");
        const stt = await transcribeAudio(fd, "/api/voice/transcribe");
        const userText = (stt?.text || "").trim();
        if (!bulbulActiveRef.current) return;
        if (!userText) {
          setError("Didn't catch any speech — speak closer to the mic and try again.");
          startBulbulTurn();
          return;
        }
        setError("");
        setLines((old) => [...old.slice(-49), `user: ${userText}`]);
        const replyData = await sendChatMessage(userText, activeLanguageRef.current);
        if (!bulbulActiveRef.current) return;
        const botReply = (replyData?.reply || "Let's pick one tiny 5-minute action to start.").trim();
        setLines((old) => [...old.slice(-49), `bot: ${botReply}`]);
        await playBulbulInCall(botReply);
        if (bulbulActiveRef.current) startBulbulTurn();
      } catch (e) {
        if (bulbulActiveRef.current) {
          setError(e.message || "Voice turn failed. Listening again...");
          startBulbulTurn();
        }
      }
    };
    bulbulTurnRecRef.current = rec;
    rec.start();
    setBulbulPhase("listening");
    bulbulTurnTimerRef.current = setTimeout(() => {
      if (rec.state === "recording") rec.stop();
    }, 25000);
  }

  function finishBulbulTurn() {
    const rec = bulbulTurnRecRef.current;
    if (rec && rec.state === "recording") {
      rec.stop();
    }
  }

  async function stopBulbulCall() {
    bulbulActiveRef.current = false;
    setBulbulPhase("idle");
    setStatus("idle");
    clearTimeout(bulbulTurnTimerRef.current);
    try {
      bulbulSourceRef.current?.stop();
    } catch {}
    bulbulSourceRef.current = null;
    try {
      if (bulbulTurnRecRef.current && bulbulTurnRecRef.current.state === "recording") {
        bulbulTurnRecRef.current.stop();
      }
    } catch {}
    bulbulTurnRecRef.current = null;

    let rawCallBlob = null;
    const callRec = bulbulCallRecRef.current;
    if (callRec && callRec.state !== "inactive") {
      rawCallBlob = await new Promise((resolve) => {
        const chunks = bulbulCallChunksRef.current;
        callRec.onstop = () => {
          resolve(chunks.length ? new Blob(chunks, { type: callRec.mimeType || "audio/webm" }) : null);
        };
        try {
          callRec.stop();
        } catch {
          resolve(null);
        }
      });
    }
    bulbulCallRecRef.current = null;
    bulbulCallChunksRef.current = [];
    try {
      bulbulMicNodeRef.current?.disconnect();
    } catch {}
    try {
      bulbulDestRef.current?.disconnect();
    } catch {}
    bulbulMicNodeRef.current = null;
    bulbulDestRef.current = null;
    bulbulStreamRef.current?.getTracks().forEach((t) => t.stop());
    bulbulStreamRef.current = null;
    if (bulbulCtxRef.current) {
      await bulbulCtxRef.current.close().catch(() => {});
      bulbulCtxRef.current = null;
    }
    if (rawCallBlob) {
      await finalizeRecording(rawCallBlob);
    }
  }

  async function startBulbulCall() {
    setStatus("connecting");
    setError("");
    setLines([]);
    clearCallRecording();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      if (ctx.state === "suspended") await ctx.resume();
      const dest = ctx.createMediaStreamDestination();
      const micNode = ctx.createMediaStreamSource(stream);
      micNode.connect(dest);

      const chunks = [];
      const preferredMime = MediaRecorder.isTypeSupported?.("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "";
      const callRec = preferredMime
        ? new MediaRecorder(dest.stream, { mimeType: preferredMime })
        : new MediaRecorder(dest.stream);
      callRec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      callRec.start(250);

      bulbulStreamRef.current = stream;
      bulbulCtxRef.current = ctx;
      bulbulDestRef.current = dest;
      bulbulMicNodeRef.current = micNode;
      bulbulCallRecRef.current = callRec;
      bulbulCallChunksRef.current = chunks;
      bulbulActiveRef.current = true;
      setStatus("live");

      const greeting = `Hi! I'm speaking in ${activeSpeakerName}'s voice. What task or goal are you putting off right now?`;
      setLines([`bot: ${greeting}`]);
      await playBulbulInCall(greeting);
      if (bulbulActiveRef.current) startBulbulTurn();
    } catch (e) {
      await stopBulbulCall();
      setError(e.message || "Microphone permission or audio error while starting voice call.");
    }
  }

  async function stop(drainPlayback = false) {
    if (bulbulActiveRef.current || bulbulStreamRef.current || bulbulCallRecRef.current) {
      await stopBulbulCall();
      return;
    }
    if (finishingRef.current) return;
    const current = agent.current;
    const iface = audioIfaceRef.current;
    agent.current = null;
    audioIfaceRef.current = null;
    setStatus("idle");
    if (!current && !iface) return;
    finishingRef.current = true;
    try {
      if (drainPlayback && iface?.waitForPlaybackDrain) {
        await iface.waitForPlaybackDrain(1500);
      }
      await current?.stop().catch(() => {});
    } finally {
      finishingRef.current = false;
    }
  }

  useEffect(() => {
    return () => {
      bulbulActiveRef.current = false;
      clearTimeout(bulbulTurnTimerRef.current);
      bulbulStreamRef.current?.getTracks().forEach((t) => t.stop());
      bulbulCtxRef.current?.close().catch(() => {});
      agent.current?.stop().catch(() => {});
      if (recordingUrlRef.current) {
        URL.revokeObjectURL(recordingUrlRef.current);
      }
    };
  }, []);

  async function start() {
    if (callMode === "bulbul") {
      await startBulbulCall();
      return;
    }
    setStatus("connecting");
    setError("");
    setLines([]);
    clearCallRecording();
    finishingRef.current = false;
    try {
      const ids = await apiFetch("/api/coach/config");
      const baseOrigin = API_BASE_URL || window.location.origin;
      const audioInterface = new RecordingBrowserAudioInterface(16000, {
        onRecordingReady: (rawBlob) => {
          finalizeRecording(rawBlob);
        },
      });
      audioIfaceRef.current = audioInterface;
      const created = new ConversationAgent({
        apiKey: "",
        baseUrl: `${baseOrigin}/api/sarvam/`,
        config: {
          ...ids,
          user_identifier: crypto.randomUUID(),
          user_identifier_type: "custom",
          interaction_type: InteractionType.CALL,
          input_sample_rate: 16000,
          output_sample_rate: 16000,
          initial_language_name: resolveAgentLanguage(activeLanguage),
          agent_variables: {
            preferred_language: activeLanguage,
            voice_speaker: activeSpeaker,
          },
        },
        audioInterface,
        transcriptCallback: async (m) => setLines((old) => [...old.slice(-49), `${m.role}: ${m.content}`]),
        endCallback: () => {
          stop(true);
        },
      });
      agent.current = created;
      await created.start();
      if ((await created.waitForConnect(10)) === false) throw new Error("Could not connect.");
      setStatus("live");
      created.waitForDisconnect().then(() => stop(true)).catch(() => {});
    } catch (e) {
      await stop(false);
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

        <div className="flex flex-wrap items-center gap-2.5">
          {status === "live" && <span className="badge badge-green">Live call · Recording</span>}
          {callRecording && status === "idle" && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                triggerBlobDownload(
                  callRecording.blob,
                  `mudichidu-call-record-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${callRecording.ext}`,
                )
              }
            >
              <Download size={13} /> Download call record (.{callRecording.ext})
            </button>
          )}
          <button
            type="button"
            className={`btn btn-sm ${status === "live" ? "btn-danger" : ""}`}
            disabled={status === "connecting"}
            onClick={status === "live" ? () => stop(false) : start}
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

      <div className="rounded-xl nested-box p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--text)]">
              <Volume2 size={15} className="text-[var(--orange-strong)] shrink-0" />
              <span>Voice</span>
            </div>
            <select
              aria-label="Voice coach Bulbul voice"
              className="field !w-auto !min-h-8 !py-1 !px-2.5 text-xs font-semibold"
              value={activeSpeaker}
              onChange={(e) => handleSelectVoice(e.target.value)}
              disabled={voiceSaving || localSaving}
            >
              {BULBUL_SPEAKERS.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
            <Speak
              text={`Hi, I am your MUDICHIDU voice coach using ${activeSpeakerLabel}. Ready to take one small five-minute step?`}
              language={activeLanguage}
              speaker={activeSpeaker}
              label="Preview voice"
            />
          </div>

          <div className="inline-flex rounded-lg border border-[var(--line-strong)] bg-[var(--panel)] p-0.5 text-[11px] font-bold">
            <button
              type="button"
              disabled={status !== "idle"}
              onClick={() => setCallMode("bulbul")}
              className={`px-2.5 py-1 rounded-md transition ${
                callMode === "bulbul"
                  ? "bg-[#171310] text-[#f8f0e0]"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              {activeSpeakerName} (Bulbul v4)
            </button>
            <button
              type="button"
              disabled={status !== "idle"}
              onClick={() => setCallMode("studio")}
              className={`px-2.5 py-1 rounded-md transition ${
                callMode === "studio"
                  ? "bg-[#171310] text-[#f8f0e0]"
                  : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              Live Studio Agent
            </button>
          </div>
        </div>

        <p className="text-[11px] text-[var(--muted)]">
          {callMode === "bulbul"
            ? `Active call uses ${activeSpeakerLabel} in ${activeLanguage} (Saaras v4 + Sarvam 105B + Bulbul v4 Flash). Switch voices anytime above.`
            : `Live Studio Agent uses your real-time Sarvam Studio persona (${resolveAgentLanguage(activeLanguage)}); switch to "${activeSpeakerName} (Bulbul v4)" to hear your selected speaker.`}
        </p>
      </div>

      {status === "live" && callMode === "bulbul" && (
        <div className="rounded-xl border border-emerald-600/35 bg-emerald-500/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text)]">
            <Mic size={16} className={bulbulPhase === "listening" ? "text-emerald-700 animate-pulse" : "text-[var(--muted)]"} />
            <span>
              {bulbulPhase === "speaking"
                ? `Coach speaking in ${activeSpeakerName}'s voice...`
                : bulbulPhase === "thinking"
                  ? "Transcribing & generating coaching response..."
                  : "Listening to you... click Send reply when finished speaking."}
            </span>
          </div>
          {bulbulPhase === "listening" && (
            <button type="button" className="btn btn-sm" onClick={finishBulbulTurn}>
              <Send size={13} /> Send reply
            </button>
          )}
        </div>
      )}

      {preparingRecording && (
        <p role="status" className="text-xs font-semibold text-[var(--muted)]">
          Finalizing call recording...
        </p>
      )}

      {callRecording && (
        <div className="rounded-xl nested-box p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="pixel">CALL RECORDING</p>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                triggerBlobDownload(
                  callRecording.blob,
                  `mudichidu-call-record-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${callRecording.ext}`,
                )
              }
            >
              <Download size={13} /> Download call record (.{callRecording.ext})
            </button>
          </div>
          <audio controls src={callRecording.url} className="w-full" />
        </div>
      )}

      {lines.length > 0 && (
        <div className="rounded-xl nested-box p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="pixel">LIVE TRANSCRIPT</p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                triggerBlobDownload(
                  new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }),
                  `mudichidu-voice-coach-transcript-${new Date().toISOString().slice(0, 10)}.txt`,
                )
              }
            >
              <Download size={13} /> Download transcript
            </button>
          </div>
          <ul className="space-y-1 text-xs text-[var(--text)] max-h-56 overflow-y-auto">
            {lines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
