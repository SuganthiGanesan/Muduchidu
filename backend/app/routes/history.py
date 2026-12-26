import re

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app import db
from app.routes import tasks
from app.security import get_visitor_id

router = APIRouter(prefix="/api/history")
TABLE = """create table if not exists sessions (
    id integer primary key, goal text not null, blocker text not null, reason text not null,
    created text not null default current_timestamp)"""


def query(sql: str, args=()):
    return tasks.run(sql, args)[0]


def _stem(word: str) -> str:
    for suffix in ("ing", "ed", "es", "s", "ly"):
        if len(word) > 4 and word.endswith(suffix):
            return word[: -len(suffix)]
    return word


def words(text: str) -> set[str]:
    tokens = [w for w in re.split(r"\W+", text.lower()) if len(w) > 3]
    stems = {_stem(w) for w in tokens}
    return set(tokens) | stems


def _trigrams(text: str) -> set[str]:
    cleaned = re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", text.lower())).strip()
    if len(cleaned) < 3:
        return set()
    return {cleaned[i : i + 3] for i in range(len(cleaned) - 2)}


def _similarity(a: str, b: str) -> float:
    wa, wb = words(a), words(b)
    overlap = len(wa & wb)
    ta, tb = _trigrams(a), _trigrams(b)
    tri_score = (len(ta & tb) / max(1, len(ta | tb))) if (ta and tb) else 0.0
    if overlap >= 2:
        return overlap + tri_score
    if overlap == 1 and tri_score >= 0.28:
        return 1.0 + tri_score
    return tri_score if tri_score >= 0.35 else 0.0


def recall(goal: str, visitor_id: str = "default") -> str:
    """Retrieve relevant past sessions, effective/failed strategies, and completed steps."""
    settings = query("select memory_enabled from user_settings where visitor_id = ?", (visitor_id,))
    if settings and settings[0].get("memory_enabled") == 0:
        return ""

    rows = query(
        "select * from sessions where visitor_id = ? order by id desc limit 100",
        (visitor_id,),
    )
    scored = []
    for r in rows:
        score = _similarity(goal, f"{r['goal']} {r['reason']}")
        if score >= 1.0:
            scored.append((score, r))
    similar = [r for _, r in sorted(scored, key=lambda pair: pair[0], reverse=True)[:3]]

    done = query(
        "select title, context from tasks where visitor_id = ? and status = 'Completed'",
        (visitor_id,),
    )
    recoveries = query(
        """select ra.new_blocker, ra.micro_action, ra.suggested_approach, ra.outcome, t.title as task_title
           from recovery_attempts ra
           left join tasks t on t.id = ra.task_id
           where ra.visitor_id = ? order by ra.id desc limit 40""",
        (visitor_id,),
    )
    mem_rows = query(
        "select kind, title, content from memory_items where visitor_id = ? order by id desc limit 20",
        (visitor_id,),
    )

    lines = []
    for r in similar:
        worked = [t["title"] for t in done if r["goal"] in t["context"] or _similarity(r["goal"], t["title"]) >= 1.5][:3]
        line = f"- {r['goal'][:200]} (blocker: {r['blocker']})"
        lines.append(line + (f"; completed: {'; '.join(worked)}" if worked else ""))

    worked_rec = [
        f"- What worked on '{r['task_title'] or r['new_blocker']}': {r['micro_action']}"
        for r in recoveries
        if r["outcome"] == "completed" and _similarity(goal, f"{r['task_title'] or ''} {r['new_blocker']} {r['micro_action']}") >= 0.4
    ][:2]
    failed_rec = [
        f"- Previously stalled after trying: {r['micro_action']} (blocker: {r['new_blocker']})"
        for r in recoveries
        if r["outcome"] == "stuck_again" and _similarity(goal, f"{r['task_title'] or ''} {r['new_blocker']}") >= 0.4
    ][:2]
    mem_hints = [
        f"- Memory ({m['kind']}): {m['title']} — {m['content'][:140]}"
        for m in mem_rows
        if _similarity(goal, f"{m['title']} {m['content']}") >= 1.0 or m["kind"] == "preference"
    ][:2]

    all_lines = list(dict.fromkeys(lines + worked_rec + failed_rec + mem_hints))
    return "\n".join(all_lines)


def save(
    goal: str,
    blocker: str,
    reason: str,
    visitor_id: str = "default",
    desired_outcome: str = "",
    language: str = "English",
    prism_type: str = "",
    prism_probability: float = 0.0,
):
    query(
        """insert into sessions (visitor_id, goal, blocker, reason, desired_outcome, language, prism_type, prism_probability, created)
           values (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (visitor_id, goal, blocker, reason, desired_outcome, language, prism_type, prism_probability, db.utc_now()),
    )


@router.get("")
def history(
    blocker: Annotated[str | None, Query()] = None,
    visitor_id: Annotated[str, Depends(get_visitor_id)] = "default",
):
    if blocker:
        return query(
            "select * from sessions where visitor_id = ? and blocker = ? order by id desc limit 100",
            (visitor_id, blocker),
        )
    return query(
        "select * from sessions where visitor_id = ? order by id desc limit 100",
        (visitor_id,),
    )


@router.delete("")
def clear(visitor_id: Annotated[str, Depends(get_visitor_id)] = "default"):
    query("delete from sessions where visitor_id = ?", (visitor_id,))
    return {"ok": True}


@router.delete("/{session_id}")
def delete(session_id: int, visitor_id: Annotated[str, Depends(get_visitor_id)] = "default"):
    query("delete from sessions where id = ? and visitor_id = ?", (session_id, visitor_id))
    return {"ok": True}
