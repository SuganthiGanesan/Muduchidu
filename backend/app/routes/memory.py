from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app import db
from app.routes.tasks import run
from app.security import get_visitor_id

router = APIRouter(prefix="/api/memory")


class MemoryCreate(BaseModel):
    kind: Literal["worked", "failed", "blocker_pattern", "preference", "note"] = "note"
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=2000)
    blocker_type: str = Field(default="", max_length=80)


@router.get("")
def get_memory(visitor_id: str = Depends(get_visitor_id)):
    items, _ = run(
        "select * from memory_items where visitor_id = ? order by id desc limit 100",
        (visitor_id,),
    )
    sessions, _ = run(
        "select * from sessions where visitor_id = ? order by id desc limit 100",
        (visitor_id,),
    )
    recoveries, _ = run(
        """select ra.*, t.title as task_title
           from recovery_attempts ra
           left join tasks t on t.id = ra.task_id
           where ra.visitor_id = ? order by ra.id desc limit 50""",
        (visitor_id,),
    )
    completed_tasks, _ = run(
        "select id, title, priority, completed_at from tasks where visitor_id = ? and status = 'Completed' order by id desc limit 30",
        (visitor_id,),
    )
    struggled_tasks, _ = run(
        "select id, title, status, history from tasks where visitor_id = ? and history != '[]' order by id desc limit 30",
        (visitor_id,),
    )

    worked = [m for m in items if m["kind"] == "worked"]
    failed = [m for m in items if m["kind"] == "failed"]
    preferences = [m for m in items if m["kind"] in ("preference", "note")]

    for r in recoveries:
        if r["outcome"] == "completed":
            worked.append({
                "id": f"rec-{r['id']}",
                "kind": "worked",
                "title": r.get("task_title") or r["new_blocker"],
                "content": f"5-min step completed: {r['micro_action']}",
                "blocker_type": r["new_blocker"],
                "created_at": r.get("completed_at") or r["created_at"],
                "readonly": True,
            })
        elif r["outcome"] == "stuck_again":
            failed.append({
                "id": f"rec-{r['id']}",
                "kind": "failed",
                "title": r.get("task_title") or r["new_blocker"],
                "content": f"Got stuck again after: {r['micro_action']}",
                "blocker_type": r["new_blocker"],
                "created_at": r["created_at"],
                "readonly": True,
            })

    blocker_counts: dict[str, int] = {}
    for s in sessions:
        b = s["blocker"]
        blocker_counts[b] = blocker_counts.get(b, 0) + 1

    insights = []
    if blocker_counts:
        top_b, top_c = max(blocker_counts.items(), key=lambda kv: kv[1])
        if top_c >= 2:
            insights.append(
                f"Your most frequent blocker across {len(sessions)} sessions is '{top_b}' ({top_c} times)."
            )
    completed_recs = sum(1 for r in recoveries if r["outcome"] == "completed")
    if completed_recs >= 1:
        insights.append(
            f"Breaking tasks into 5-minute restarts helped you finish {completed_recs} recovery step(s)."
        )

    return {
        "items": items,
        "worked_strategies": worked,
        "unsuccessful_strategies": failed,
        "preferences": preferences,
        "previous_blockers": sessions,
        "struggled_tasks": struggled_tasks,
        "completed_tasks": completed_tasks,
        "memory_insights": insights,
    }


@router.post("", status_code=201)
def add_memory(payload: MemoryCreate, visitor_id: str = Depends(get_visitor_id)):
    mid = db.insert(
        """insert into memory_items (visitor_id, kind, title, content, blocker_type, source_type, created_at)
           values (?, ?, ?, ?, ?, 'user', ?)""",
        (visitor_id, payload.kind, payload.title, payload.content, payload.blocker_type, db.utc_now()),
    )
    return {"ok": True, "id": mid}


@router.delete("/{item_id}")
def delete_memory(item_id: int, visitor_id: str = Depends(get_visitor_id)):
    _, count = run("delete from memory_items where id = ? and visitor_id = ?", (item_id, visitor_id))
    if not count:
        raise HTTPException(404, "Memory item not found.")
    return {"ok": True}


@router.delete("")
def clear_memory(visitor_id: str = Depends(get_visitor_id)):
    run("delete from memory_items where visitor_id = ?", (visitor_id,))
    return {"ok": True}
