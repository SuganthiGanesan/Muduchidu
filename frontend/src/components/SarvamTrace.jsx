import { Cpu } from "lucide-react";

export default function SarvamTrace({ trace = [] }) {
  if (!trace?.length) return null;
  const totalMs = trace.reduce((sum, t) => sum + (t.ms || 0), 0);

  return (
    <details className="rounded-xl nested-box px-3.5 py-2.5 text-xs">
      <summary className="cursor-pointer list-none flex flex-wrap items-center justify-between gap-2 font-bold text-[var(--text)]">
        <span className="inline-flex items-center gap-2">
          <Cpu size={13} className="text-[var(--orange-strong)]" />
          Sarvam AI Pipeline Trace ({trace.length} steps · {totalMs} ms)
        </span>
        <span className="text-[10px] font-semibold text-[var(--muted)]">Click to inspect models</span>
      </summary>
      <ul className="mt-2.5 space-y-1.5 border-t border-[var(--line)] pt-2">
        {trace.map((item, idx) => (
          <li key={idx} className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-[var(--text)]">
              {item.step} <span className="font-normal text-[var(--muted)]">({item.model})</span>
            </span>
            <span className="text-[var(--text-soft)]">{item.detail}</span>
            <span className="badge">{item.ms} ms</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
