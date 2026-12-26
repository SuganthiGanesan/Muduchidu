import { useEffect, useState } from "react";
import { Download, ExternalLink, Volume2 } from "lucide-react";
import { apiFetch } from "../api";

const LANGUAGES = [
  ["English", "en-IN"], ["Tamil", "ta-IN"], ["Hindi", "hi-IN"], ["Telugu", "te-IN"],
  ["Kannada", "kn-IN"], ["Malayalam", "ml-IN"], ["Bengali", "bn-IN"], ["Marathi", "mr-IN"],
];

export default function DubMessage() {
  const [file, setFile] = useState(null);
  const [source, setSource] = useState("en-IN");
  const [target, setTarget] = useState("ta-IN");
  const [job, setJob] = useState("");
  const [url, setUrl] = useState("");
  const [exportType, setExportType] = useState("");
  const [note, setNote] = useState("");

  async function start() {
    setUrl("");
    setExportType("");
    setNote("Uploading...");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("source", source);
      form.append("target", target);
      const res = await apiFetch("/api/dub", { method: "POST", body: form });
      setJob(res.job_id);
      setNote("Dubbing started. Checking status...");
    } catch (e) {
      setNote(e.message);
    }
  }

  useEffect(() => {
    if (!job) return;
    let active = true;
    async function poll() {
      try {
        const data = await apiFetch(`/api/dub/${job}`);
        if (!active) return;
        if (data.status === "completed" && data.url) {
          setUrl(data.url);
          setExportType(data.export_type || "");
          setNote("Your dubbed message is ready.");
          setJob("");
        } else if (data.status === "failed") {
          setNote(data.detail || "Dubbing failed.");
          setJob("");
        } else if (data.status === "exporting" || data.status === "completed") {
          setNote("Finalizing dubbed audio/video export...");
        } else {
          setNote(`Dubbing... ${data.progress ?? 0}%`);
        }
      } catch (e) {
        if (active) setNote(e.message);
      }
    }
    const timer = setInterval(poll, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [job]);

  const picker = (label, value, set) => (
    <select aria-label={label} className="field !w-auto !py-2 text-xs" value={value} onChange={(e) => set(e.target.value)}>
      {LANGUAGES.map(([name, code]) => (
        <option key={code} value={code}>
          {label}: {name}
        </option>
      ))}
    </select>
  );

  const isVideo =
    exportType === "video" ||
    (file?.name?.toLowerCase().endsWith(".mp4") && exportType !== "audio");

  return (
    <div className="space-y-3 border-t border-[var(--line)] pt-4">
      <div className="flex items-center gap-2">
        <Volume2 size={14} className="text-[var(--orange-strong)]" />
        <label className="field-label !mb-0" htmlFor="dub-file">
          SEND IT AS A VOICE MESSAGE IN THEIR LANGUAGE (SARVAM DUBBING)
        </label>
      </div>
      <input
        id="dub-file"
        type="file"
        accept=".wav,.mp3,.m4a,.mp4"
        className="field text-xs"
        onChange={(e) => setFile(e.target.files?.[0] || null)}
      />
      <div className="flex flex-wrap items-center gap-2">
        {picker("From", source, setSource)}
        {picker("To", target, setTarget)}
        <button type="button" className="btn btn-sm" disabled={!file || !!job} onClick={start}>
          {job ? "Dubbing..." : "Dub in my voice"}
        </button>
      </div>

      {note && (
        <p role="status" className="text-xs font-semibold text-emerald-800">
          {note}
        </p>
      )}

      {url && (
        <div className="rounded-xl nested-box p-4 space-y-3">
          <p className="pixel">DUBBED OUTPUT PREVIEW</p>
          {isVideo ? (
            <video controls src={url} className="w-full max-h-72 rounded-lg bg-black" />
          ) : (
            <audio controls src={url} className="w-full" />
          )}
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-sm" href={url} target="_blank" rel="noreferrer">
              <ExternalLink size={13} /> Open dubbed message
            </a>
            <a className="btn btn-secondary btn-sm" href={url} download>
              <Download size={13} /> Download file
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
