import { useEffect, useState } from "react";

export default function History() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  async function load(path = "", method = "GET") {
    try {
      let res = await fetch(`/api/history${path}`, { method });
      if (res.ok && method !== "GET") res = await fetch("/api/history");
      if (!res.ok) throw new Error();
      setRows(await res.json());
      setError("");
    } catch {
      setError("Could not load history. Is the backend running?");
    }
  }

  useEffect(() => { load(); }, []);

  const shown = rows.filter((r) => `${r.goal} ${r.blocker}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold">Blocker History</h1>
      <input aria-label="Search history" className="field" placeholder="Search goals or blockers"
        value={search} onChange={(e) => setSearch(e.target.value)} />
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      {!shown.length && !error && <p>Nothing here yet.</p>}
      {shown.map((r) => (
        <article key={r.id} className="card space-y-2">
          <p className="pixel uppercase">{r.blocker} · {r.created.slice(0, 10)}</p>
          <h2 className="font-semibold">{r.goal}</h2>
          <p className="text-indigo-200">{r.reason}</p>
          <button className="btn" onClick={() => load(`/${r.id}`, "DELETE")}>Delete</button>
        </article>
      ))}
      {rows.length > 0 && <button className="btn" onClick={() => load("", "DELETE")}>Delete all history</button>}
    </section>
  );
}
