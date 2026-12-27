from datetime import datetime
import json
import re
import time

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from app import config, db
from app.routes.tasks import run
from app.schemas.goal import ChatAction, Language
from app.security import get_visitor_id
from app.services import sarvam

router = APIRouter(prefix="/api/chat")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


class ChatRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    message: str = Field(min_length=1, max_length=2000)
    language: Language = "English"


def _find_task(visitor_id: str, task_id: int | None, title: str) -> dict | None:
    if task_id:
        rows, _ = run("select * from tasks where id = ? and visitor_id = ?", (task_id, visitor_id))
        if rows:
            return rows[0]
    if title.strip():
        rows, _ = run(
            "select * from tasks where visitor_id = ? order by id desc limit 50",
            (visitor_id,),
        )
        needle = title.strip().lower()
        for r in rows:
            if needle in r["title"].lower() or r["title"].lower() in needle:
                return r
    return None


def _execute_action(action: ChatAction, visitor_id: str, now_iso: str) -> dict:
    try:
        if action.type == "create_task":
            title = (action.title or "Untitled task").strip()[:200]
            tid = db.insert(
                """insert into tasks (visitor_id, title, notes, context, priority, due_at, remind_at, estimated_minutes, created_at)
                   values (?, ?, ?, ?, ?, ?, ?, 15, ?)""",
                (
                    visitor_id,
                    title,
                    (action.description or "")[:8000],
                    "Created via Chat Assistant",
                    action.priority,
                    action.due_at,
                    action.remind_at,
                    now_iso,
                ),
            )
            return {"ok": True, "type": "create_task", "id": tid, "label": f"Added task: {title}", "view": "tasks"}

        if action.type == "complete_task":
            found = _find_task(visitor_id, action.task_id, action.title)
            if not found:
                return {"ok": False, "type": "complete_task", "label": f"Task not found: {action.title or action.task_id}"}
            run(
                "update tasks set status = 'Completed', completed_at = ? where id = ? and visitor_id = ?",
                (now_iso, found["id"], visitor_id),
            )
            return {"ok": True, "type": "complete_task", "id": found["id"], "label": f"Completed: {found['title']}", "view": "tasks"}

        if action.type == "create_goal":
            title = (action.title or "New Goal").strip()[:200]
            gid = db.insert(
                """insert into goals (visitor_id, title, description, target_date, priority, status, category, created_at)
                   values (?, ?, ?, ?, ?, 'Active', 'General', ?)""",
                (visitor_id, title, (action.description or "")[:4000], action.target_date, action.priority, now_iso),
            )
            for idx, ms in enumerate(action.milestones[:8]):
                clean = ms.strip()
                if clean:
                    db.insert(
                        "insert into milestones (visitor_id, goal_id, title, completed, sort_order, created_at) values (?, ?, ?, 0, ?, ?)",
                        (visitor_id, gid, clean[:200], idx, now_iso),
                    )
            return {"ok": True, "type": "create_goal", "id": gid, "label": f"Created goal: {title}", "view": "goals"}

        if action.type == "schedule_block":
            bdate = action.block_date or now_iso[:10]
            st = action.start_time or ""
            en = action.end_time or ""
            if not DATE_RE.match(bdate) or not TIME_RE.match(st) or not TIME_RE.match(en) or st >= en:
                return {"ok": False, "type": "schedule_block", "label": f"Invalid time slot for '{action.title}' ({bdate} {st}-{en})"}
            existing, _ = run(
                "select id, title, start_time, end_time from schedule_blocks where visitor_id = ? and block_date = ?",
                (visitor_id, bdate),
            )
            for row in existing:
                if st < row["end_time"] and en > row["start_time"]:
                    return {
                        "ok": False,
                        "type": "schedule_block",
                        "label": f"Schedule conflict on {bdate} ({st}–{en}) with '{row['title']}' ({row['start_time']}–{row['end_time']})",
                        "view": "scheduler",
                    }
            title = (action.title or "Focus block").strip()[:200]
            bid = db.insert(
                """insert into schedule_blocks (visitor_id, task_id, title, block_date, start_time, end_time, notes, status, created_at)
                   values (?, ?, ?, ?, ?, ?, ?, 'Scheduled', ?)""",
                (visitor_id, action.task_id, title, bdate, st, en, (action.description or "")[:1000], now_iso),
            )
            return {"ok": True, "type": "schedule_block", "id": bid, "label": f"Scheduled {bdate} {st}–{en}: {title}", "view": "scheduler"}

        if action.type == "set_reminder":
            if not action.remind_at:
                return {"ok": False, "type": "set_reminder", "label": "Missing reminder timestamp."}
            found = _find_task(visitor_id, action.task_id, action.title)
            if not found:
                title = (action.title or "Reminder").strip()[:200]
                tid = db.insert(
                    "insert into tasks (visitor_id, title, priority, remind_at, created_at) values (?, ?, 'High', ?, ?)",
                    (visitor_id, title, action.remind_at, now_iso),
                )
                return {"ok": True, "type": "set_reminder", "id": tid, "label": f"Reminder set for: {title}", "view": "reminders"}
            run(
                "update tasks set remind_at = ? where id = ? and visitor_id = ?",
                (action.remind_at, found["id"], visitor_id),
            )
            return {"ok": True, "type": "set_reminder", "id": found["id"], "label": f"Reminder updated: {found['title']}", "view": "reminders"}

        if action.type == "save_memory":
            title = (action.title or "Personal Note").strip()[:200]
            content = (action.content or action.description or title).strip()[:2000]
            mid = db.insert(
                "insert into memory_items (visitor_id, kind, title, content, source_type, created_at) values (?, ?, ?, ?, 'chat', ?)",
                (visitor_id, action.kind, title, content, now_iso),
            )
            return {"ok": True, "type": "save_memory", "id": mid, "label": f"Saved memory: {title}", "view": "memory"}
    except Exception as e:
        return {"ok": False, "type": action.type, "label": f"Action failed: {str(e)[:120]}"}
    return {"ok": False, "type": action.type, "label": "Unsupported action."}


def _hydrate_message(row: dict) -> dict:
    try:
        actions = json.loads(row.get("actions_json") or "[]")
    except ValueError:
        actions = []
    try:
        trace = json.loads(row.get("trace_json") or "[]")
    except ValueError:
        trace = []
    return {
        "id": row["id"],
        "role": row["role"],
        "content": row["content"],
        "actions": actions,
        "trace": trace,
        "created_at": row["created_at"],
    }


@router.get("")
def get_chat_history(visitor_id: str = Depends(get_visitor_id)):
    rows, _ = run(
        "select * from chat_messages where visitor_id = ? order by id asc limit 60",
        (visitor_id,),
    )
    return [_hydrate_message(r) for r in rows]


@router.post("")
async def send_chat_message(payload: ChatRequest, visitor_id: str = Depends(get_visitor_id)):
    now_local = datetime.now().astimezone()
    now_iso = db.utc_now()

    tasks, _ = run(
        "select id, title, status, priority, due_at, remind_at from tasks where visitor_id = ? order by id desc limit 25",
        (visitor_id,),
    )
    goals, _ = run(
        "select id, title, status, priority, target_date from goals where visitor_id = ? order by id desc limit 12",
        (visitor_id,),
    )
    blocks, _ = run(
        "select id, title, block_date, start_time, end_time, status from schedule_blocks where visitor_id = ? order by block_date asc, start_time asc limit 20",
        (visitor_id,),
    )
    sessions, _ = run(
        "select goal, blocker, reason from sessions where visitor_id = ? order by id desc limit 8",
        (visitor_id,),
    )
    memories, _ = run(
        "select kind, title, content from memory_items where visitor_id = ? order by id desc limit 8",
        (visitor_id,),
    )
    recent_chat, _ = run(
        "select role, content from chat_messages where visitor_id = ? order by id desc limit 8",
        (visitor_id,),
    )
    recent_chat.reverse()

    context_text = (
        f"Current Local Datetime: {now_local.isoformat()} ({now_local.strftime('%A')})\n"
        f"Tasks ({len(tasks)}): {json.dumps(tasks, ensure_ascii=False)}\n"
        f"Goals ({len(goals)}): {json.dumps(goals, ensure_ascii=False)}\n"
        f"Schedule Blocks ({len(blocks)}): {json.dumps(blocks, ensure_ascii=False)}\n"
        f"Recent Blockers: {json.dumps(sessions, ensure_ascii=False)}\n"
        f"Personal Memory: {json.dumps(memories, ensure_ascii=False)}\n"
        f"Recent Chat: {json.dumps(recent_chat, ensure_ascii=False)}"
    )

    t0 = time.perf_counter()
    try:
        ai_out = await sarvam.chat_assistant(context_text, payload.message, language=payload.language)
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))
    ms = round((time.perf_counter() - t0) * 1000)

    executed = [_execute_action(act, visitor_id, now_iso) for act in ai_out.actions]
    trace = [{
        "step": "Sarvam 105B Assistant",
        "model": config.MODEL,
        "ms": ms,
        "detail": f"Replied + executed {sum(1 for a in executed if a.get('ok'))}/{len(executed)} action(s)"
        if executed else "Answered from live workspace context",
    }]

    db.insert(
        "insert into chat_messages (visitor_id, role, content, actions_json, trace_json, created_at) values (?, 'user', ?, '[]', '[]', ?)",
        (visitor_id, payload.message, now_iso),
    )
    assistant_id = db.insert(
        "insert into chat_messages (visitor_id, role, content, actions_json, trace_json, created_at) values (?, 'assistant', ?, ?, ?, ?)",
        (
            visitor_id,
            ai_out.reply,
            json.dumps(executed, ensure_ascii=False),
            json.dumps(trace, ensure_ascii=False),
            db.utc_now(),
        ),
    )

    return {
        "id": assistant_id,
        "reply": ai_out.reply,
        "actions": executed,
        "suggested_followups": ai_out.suggested_followups[:3],
        "navigate_to": ai_out.navigate_to,
        "trace": trace,
    }


@router.delete("")
def clear_chat(visitor_id: str = Depends(get_visitor_id)):
    run("delete from chat_messages where visitor_id = ?", (visitor_id,))
    return {"ok": True}
