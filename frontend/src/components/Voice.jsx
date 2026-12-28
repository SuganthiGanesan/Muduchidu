import { useRef, useState } from "react";
import { Download, Mic as MicIcon, Square, Volume2 } from "lucide-react";
import { DEFAULT_VOICE_SPEAKER, speakText, transcribeAudio } from "../api";

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Convert browser recording to 16 kHz mono WAV for Sarvam Saaras / Dictate / Call Archive.
export async function toWav(blob) {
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
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true));
  return new Blob([view], { type: "audio/wav" });
}

export function Mic({ onText, path = "/api/voice/transcribe", label = "Voice input" }) {
  const recorder = useRef(null);
  const [status, setStatus] = useState("idle");
  const [lastWav, setLastWav] = useState(null);
  const [error, setError] = useState("");

  async function toggle() {
    if (status === "recording") return recorder.current?.stop();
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
          const wav = await toWav(new Blob(chunks));
          setLastWav(wav);
          const form = new FormData();
          form.append("file", wav, "speech.wav");
          const data = await transcribeAudio(form, path);
          if (data?.text) onText(data.text);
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
    <div className="inline-flex flex-col items-start">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={`btn btn-sm ${status === "recording" ? "btn-danger" : "btn-secondary"}`}
          disabled={status === "busy"}
          onClick={toggle}
        >
          {status === "recording" ? (
            <>
              <Square size={12} /> Stop recording
            </>
          ) : status === "busy" ? (
            "Transcribing..."
          ) : (
            <>
              <MicIcon size={13} /> {label}
            </>
          )}
        </button>
        {lastWav && status === "idle" && (
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={() => triggerBlobDownload(lastWav, `mudichidu-recording-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.wav`)}
          >
            <Download size={13} /> Download .wav
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function Speak({
  text,
  language = "English",
  speaker = DEFAULT_VOICE_SPEAKER,
  label = "Hear question",
}) {
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const cacheRef = useRef({ key: "", blob: null });

  async function getAudioBlob() {
    const key = `${language}|${speaker}|${text}`;
    if (cacheRef.current.key === key && cacheRef.current.blob) {
      return cacheRef.current.blob;
    }
    const blob = await speakText(text, language, speaker);
    cacheRef.current = { key, blob };
    return blob;
  }

  async function play() {
    setBusy(true);
    setError("");
    try {
      const blob = await getAudioBlob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      const cleanup = () => URL.revokeObjectURL(url);
      audio.addEventListener("ended", cleanup, { once: true });
      audio.addEventListener("error", cleanup, { once: true });
      await audio.play();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  async function download() {
    setDownloading(true);
    setError("");
    try {
      const blob = await getAudioBlob();
      const slug = `${language}-${speaker}`.toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
      triggerBlobDownload(blob, `mudichidu-bulbul-${slug}.wav`);
    } catch (e) {
      setError(e.message);
    }
    setDownloading(false);
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-sm btn-secondary" disabled={busy || downloading} onClick={play}>
          <Volume2 size={13} /> {busy ? "Loading voice..." : label}
        </button>
        <button type="button" className="btn btn-sm btn-secondary" disabled={busy || downloading} onClick={download}>
          <Download size={13} /> {downloading ? "Preparing..." : "Download .wav"}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
