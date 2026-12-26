import { useState } from "react";
import { apiFetch } from "../api";

export default function DocumentUpload({ onText }) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(file) {
    if (!file) return;
    setBusy(true);
    setStatus("Reading your document...");
    onText("");
    try {
      const form = new FormData();
      form.append("file", file);
      const data = await apiFetch("/api/document/read", { method: "POST", body: form });
      onText(data.text);
      setStatus(`Read ${file.name}. Your draft will use it.`);
    } catch (e) {
      setStatus(e.message);
    }
    setBusy(false);
  }

  return (
    <div>
      <label className="field-label" htmlFor="resume">
        ADD YOUR RESUME OR DOCUMENT (OPTIONAL · SARVAM DOCUMENT AI)
      </label>
      <input
        id="resume"
        type="file"
        accept=".pdf,.png,.jpg,.jpeg"
        className="field text-xs"
        disabled={busy}
        onChange={(e) => upload(e.target.files?.[0])}
      />
      {status && (
        <p role="status" className="mt-2 text-xs font-semibold text-emerald-800">
          {status}
        </p>
      )}
    </div>
  );
}
