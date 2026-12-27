import json
import time
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app import config, db
from app.routes import history as history_route
from app.routes.tasks import run
from app.security import get_visitor_id
from app.services import sarvam

router = APIRouter(prefix="/api/tasks")
recovery_router = APIRouter(prefix="/api/recovery")


class Question(BaseModel):
    question: str = Field(min_length=1)


class Plan(BaseModel):
    blocker: str
    same_blocker: bool
    action: str = Field(min_length=1)
    why_easier: str
    different_approach: str = ""
    smaller_steps: list[str] = Field(default_factory=list)
    attempt_id: int | None = None
    trace: list[dict] = Field(default_factory=list)


class Answer(BaseModel):
    question: str = Field(min_length=1, max_length=500)
    answer: str = Field(min_length=1, max_length=2000)


class RecoveryOutcomeIn(BaseModel):
    outcome: Literal["completed", "stuck_again", "skipped"]
    duration_seconds: int = Field(default=300, ge=0, le=3600)


ASK = """The user has not finished a task. Ask ONE short, specific, non-judgmental question about
what stopped them this time, based on the task and history. If there were earlier attempts, ask
about what changed or what specifically blocked the smaller step. Reply in the language the user
used earlier, otherwise English. Return only JSON: {"question": ""}"""

PLAN = """The user is still stuck. Use their answer, the task, earlier attempts, and personal memory.
Compare the new blocker with earlier blockers (set same_blocker true if it matches).
Suggest a DIFFERENT approach than what failed earlier. Break the task into 2-4 smaller_steps, and
make 'action' ONE concrete 5-minute restart micro-step not already tried.
blocker: a short phrase for what is stopping them now.
different_approach: one sentence explaining the new angle.
why_easier: one sentence on why this is easier to start. Do not diagnose psychological conditions or invent facts.
Reply in the language of the user's answer. Return only JSON:
{"blocker": "", "same_blocker": false, "different_approach": "", "smaller_steps": ["", ""], "action": "", "why_easier": ""}"""


def load(task_id: int, visitor_id: str = "default"):
    rows, _ = run("select * from tasks where id = ? and visitor_id = ?", (task_id, visitor_id))
    if not rows:
        raise HTTPException(404, "Task not found.")
    task = rows[0]
    task_history = json.loads(task["history"] or "[]")
    memory_note = history_route.recall(f"{task['title']} {task['context']}", visitor_id=visitor_id)
    text = (
        f"Task: {task['title']}\nOriginal context: {task['context'][:2000]}\n"
        f"Earlier attempts: {json.dumps(task_history[-5:], ensure_ascii=False)}"
    )
    if memory_note:
        text += f"\nPersonal memory:\n{memory_note[:1200]}"
    return task, task_history, text


async def ask(system, user, model):
    try:
        return await sarvam.ask(system, user, model)
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))


@router.post("/{task_id}/stuck")
async def stuck(task_id: int, visitor_id: str = Depends(get_visitor_id)):
    _, _, text = load(task_id, visitor_id)
    return await ask(ASK, text, Question)


@router.post("/{task_id}/recover", response_model=Plan)
async def recover(task_id: int, payload: Answer, visitor_id: str = Depends(get_visitor_id)):
    task, task_history, text = load(task_id, visitor_id)
    prev_blocker = task_history[-1].get("blocker", "") if task_history else ""
    prompt = f"{text}\nPrevious blocker: {prev_blocker or 'none'}\nQuestion: {payload.question}\nAnswer: {payload.answer}"
    used = config.RESTART_MODEL
    t0 = time.perf_counter()
    try:
        plan = await sarvam.ask(PLAN, prompt, Plan, model_id=used)
    except sarvam.SarvamError:
        used = config.MODEL
        plan = await ask(PLAN, prompt, Plan)
    ms = round((time.perf_counter() - t0) * 1000)
    plan.trace = [{
        "step": "Token Factory (Gemma 4)" if used == config.RESTART_MODEL else "Sarvam 105B Fallback",
        "model": used,
        "ms": ms,
        "detail": f"Generated 5-min step (blocker: {plan.blocker})",
    }]

    now = db.utc_now()
    attempt_id = db.insert(
        """insert into recovery_attempts
           (visitor_id, task_id, previous_blocker, new_blocker, same_blocker, question, answer,
            suggested_approach, micro_action, smaller_steps, why_easier, model_used, outcome, created_at)
           values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)""",
        (
            visitor_id,
            task_id,
            prev_blocker,
            plan.blocker,
            1 if plan.same_blocker else 0,
            payload.question,
            payload.answer,
            plan.different_approach,
            plan.action,
            json.dumps(plan.smaller_steps, ensure_ascii=False),
            plan.why_easier,
            used,
            now,
        ),
    )
    plan.attempt_id = attempt_id

    task_history.append({**payload.model_dump(), **plan.model_dump(), "model": used, "created_at": now})
    saved = json.dumps(task_history, ensure_ascii=False)
    run("update tasks set history = ? where id = ? and visitor_id = ?", (saved, task_id, visitor_id))
    notes_lines = [f"5-minute restart. {plan.why_easier}"]
    if plan.different_approach:
        notes_lines.append(f"Approach: {plan.different_approach}")
    if plan.smaller_steps:
        notes_lines.append("Steps:\n" + "\n".join(f"- {s}" for s in plan.smaller_steps))
    db.insert(
        """insert into tasks (visitor_id, title, notes, context, history, goal_id, priority, estimated_minutes, created_at)
           values (?, ?, ?, ?, ?, ?, 'High', 5, ?)""",
        (
            visitor_id,
            plan.action[:200],
            "\n".join(notes_lines),
            text[:2000],
            saved,
            task.get("goal_id"),
            now,
        ),
    )
    return plan


@recovery_router.get("/attempts")
def list_attempts(visitor_id: str = Depends(get_visitor_id)):
    rows, _ = run(
        """select ra.*, t.title as task_title
           from recovery_attempts ra
           left join tasks t on t.id = ra.task_id
           where ra.visitor_id = ?
           order by ra.id desc limit 50""",
        (visitor_id,),
    )
    for r in rows:
        try:
            r["smaller_steps"] = json.loads(r.get("smaller_steps") or "[]")
        except ValueError:
            r["smaller_steps"] = []
    return rows


@recovery_router.post("/attempts/{attempt_id}/outcome")
def record_outcome(
    attempt_id: int,
    payload: RecoveryOutcomeIn,
    visitor_id: str = Depends(get_visitor_id),
):
    rows, _ = run(
        """select ra.*, t.title as task_title
           from recovery_attempts ra
           left join tasks t on t.id = ra.task_id
           where ra.id = ? and ra.visitor_id = ?""",
        (attempt_id, visitor_id),
    )
    if not rows:
        raise HTTPException(404, "Recovery attempt not found.")
    attempt = rows[0]
    now = db.utc_now()
    completed_at = now if payload.outcome == "completed" else None
    run(
        "update recovery_attempts set outcome = ?, duration_seconds = ?, completed_at = ? where id = ? and visitor_id = ?",
        (payload.outcome, payload.duration_seconds, completed_at, attempt_id, visitor_id),
    )

    kind = "worked" if payload.outcome == "completed" else "failed" if payload.outcome == "stuck_again" else None
    if kind:
        title = (
            f"5-min restart worked on {attempt.get('task_title') or attempt['new_blocker']}"
            if kind == "worked"
            else f"Approach stalled on {attempt.get('task_title') or attempt['new_blocker']}"
        )
        content = (
            f"Micro-action: {attempt['micro_action']}. "
            f"Approach: {attempt.get('suggested_approach') or attempt.get('why_easier', '')}"
        ).strip()
        db.insert(
            """insert into memory_items (visitor_id, kind, title, content, blocker_type, evidence, source_type, source_id, created_at)
               values (?, ?, ?, ?, ?, ?, 'recovery_attempt', ?, ?)""",
            (visitor_id, kind, title[:200], content[:1000], attempt["new_blocker"][:80], attempt["answer"][:300], attempt_id, now),
        )
    return {"ok": True, "outcome": payload.outcome}
