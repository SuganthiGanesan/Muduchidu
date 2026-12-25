import { useRef, useState } from "react";

// Convert the browser recording to 16 kHz mono WAV.
async function toWav(blob) {
  const context = new AudioContext();
  const decoded = await context.decodeAudioData(await blob.arrayBuffer());
  await context.close();
  const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const samples = (await offline.startRendering()).getChannelData(0);
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true); view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true));
  return new Blob([view], { type: "audio/wav" });
}

async function check(res) {
  if (res.ok) return res;
  const data = await res.json().catch(() => null);
  throw new Error(data?.detail || "Voice request failed.");
}

export function Mic({ onText }) {
  const recorder = useRef(null);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");

  async function toggle() {
    if (status === "recording") return recorder.current.stop();
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks = [];
      const timer = setTimeout(() => rec.state === "recording" && rec.stop(), 29000);
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = async () => {
        clearTimeout(timer);
        stream.getTracks().forEach((t) => t.stop());
        setStatus("busy");
        try {
          const form = new FormData();
          form.append("file", await toWav(new Blob(chunks)), "speech.wav");
          const res = await check(await fetch("/api/voice/transcribe", { method: "POST", body: form }));
          onText((await res.json()).text);
        } catch (e) {
          setError(e.message);
        }
        setStatus("idle");
      };
      recorder.current = rec;
      rec.start();
      setStatus("recording");
    } catch {
      setError("Microphone unavailable. Allow access or type instead.");
    }
  }

  return (
    <div>
      <button type="button" className="btn" disabled={status === "busy"} onClick={toggle}>
        {status === "recording" ? "Stop" : status === "busy" ? "Listening..." : "Speak"}
      </button>
      {error && <p role="alert" className="mt-2 text-rose-300">{error}</p>}
    </div>
  );
}

export function Speak({ text, language }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function play() {
    setBusy(true);
    setError("");
    try {
      const res = await check(await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language }),
      }));
      await new Audio(URL.createObjectURL(await res.blob())).play();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  return (
    <div className="mt-3">
      <button type="button" className="btn" disabled={busy} onClick={play}>
        {busy ? "Loading voice..." : "Hear question"}
      </button>
      {error && <p role="alert" className="mt-2 text-rose-300">{error}</p>}
    </div>
  );
}
