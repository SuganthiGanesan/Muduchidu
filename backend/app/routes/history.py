import re

from fastapi import APIRouter

from app.routes.tasks import run

router = APIRouter(prefix="/api/history")
TABLE = """create table if not exists sessions (
    id integer primary key, goal text not null, blocker text not null, reason text not null,
    created text not null default current_timestamp)"""


def query(sql: str, args=()):
    run(TABLE)
    return run(sql, args)[0]


def words(text: str) -> set[str]:
    return {w for w in re.split(r"\W+", text.lower()) if len(w) > 3}


def recall(goal: str) -> str:
    """A short note on up to 3 similar past sessions and the steps completed for them."""
    wanted = words(goal)
    rows = query("select * from sessions order by id desc limit 100")
    similar = sorted((r for r in rows if len(wanted & words(r["goal"])) >= 2),
                     key=lambda r: len(wanted & words(r["goal"])), reverse=True)[:3]
    if not similar:
        return ""
    done, _ = run("select title, context from tasks where status = 'Completed'")
    lines = []
    for r in similar:
        worked = [t["title"] for t in done if r["goal"] in t["context"]][:3]
        line = f"- {r['goal'][:200]} (blocker: {r['blocker']})"
        lines.append(line + (f"; completed: {'; '.join(worked)}" if worked else ""))
    return "\n".join(dict.fromkeys(lines))


def save(goal: str, blocker: str, reason: str):
    query("insert into sessions (goal, blocker, reason) values (?, ?, ?)", (goal, blocker, reason))


@router.get("")
def history():
    return query("select * from sessions order by id desc limit 100")


@router.delete("")
def clear():
    query("delete from sessions")
    return {"ok": True}


@router.delete("/{session_id}")
def delete(session_id: int):
    query("delete from sessions where id = ?", (session_id,))
    return {"ok": True}
