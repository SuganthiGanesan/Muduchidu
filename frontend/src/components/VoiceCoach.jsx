import { useEffect, useRef, useState } from "react";
import { Download, Phone, PhoneOff, Radio } from "lucide-react";
import { BrowserAudioInterface, ConversationAgent, InteractionType } from "sarvam-conv-ai-sdk/browser";
import { apiFetch } from "../api";
import { toWav, triggerBlobDownload } from "./Voice";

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

export default function VoiceCoach() {
  const agent = useRef(null);
  const audioIfaceRef = useRef(null);
  const finishingRef = useRef(false);
  const [status, setStatus] = useState("idle");
  const [lines, setLines] = useState([]);
  const [callRecording, setCallRecording] = useState(null);
  const [preparingRecording, setPreparingRecording] = useState(false);
  const [error, setError] = useState("");
  const recordingUrlRef = useRef("");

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

  async function stop(drainPlayback = false) {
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
      agent.current?.stop().catch(() => {});
      if (recordingUrlRef.current) {
        URL.revokeObjectURL(recordingUrlRef.current);
      }
    };
  }, []);

  async function start() {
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
