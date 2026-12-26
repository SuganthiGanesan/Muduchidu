import re
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app import db
from app.routes.tasks import run
from app.schemas.goal import Language
from app.security import get_visitor_id
from app.services import sarvam

router = APIRouter(prefix="/api/schedule")
TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
BlockStatus = Literal["Scheduled", "Completed", "Skipped"]


class ScheduleBlockIn(BaseModel):
    task_id: int | None = None
    title: str = Field(min_length=1, max_length=200)
    block_date: str
    start_time: str
    end_time: str
    notes: str = Field(default="", max_length=1000)


class ScheduleBlockPatch(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    block_date: str | None = None
    start_time: str | None = None
    end_time: str | None = None
    notes: str | None = Field(default=None, max_length=1000)
    status: BlockStatus | None = None


class ScheduleRecommendIn(BaseModel):
    language: Language = "English"


def _validate_slot(block_date: str, start_time: str, end_time: str):
    if not DATE_RE.match(block_date):
        raise HTTPException(422, "block_date must be YYYY-MM-DD.")
    if not TIME_RE.match(start_time) or not TIME_RE.match(end_time):
        raise HTTPException(422, "Times must be HH:MM (24-hour).")
    if start_time >= end_time:
        raise HTTPException(422, "end_time must be after start_time.")


def _check_conflict(visitor_id: str, block_date: str, start_time: str, end_time: str, exclude_id: int | None = None):
    rows, _ = run(
        "select id, title, start_time, end_time from schedule_blocks where visitor_id = ? and block_date = ?",
        (visitor_id, block_date),
    )
    for r in rows:
        if exclude_id is not None and r["id"] == exclude_id:
            continue
        if start_time < r["end_time"] and end_time > r["start_time"]:
            raise HTTPException(
                409,
                f"Time conflict with '{r['title']}' ({r['start_time']}–{r['end_time']}). Choose a non-overlapping slot.",
            )


@router.get("")
def list_schedule(
    date: str | None = Query(default=None),
    visitor_id: str = Depends(get_visitor_id),
):
    if date:
        blocks, _ = run(
            "select * from schedule_blocks where visitor_id = ? and block_date = ? order by start_time asc",
            (visitor_id, date),
        )
    else:
        blocks, _ = run(
            "select * from schedule_blocks where visitor_id = ? order by block_date asc, start_time asc",
            (visitor_id,),
        )
    tasks, _ = run(
        "select id, title, priority, due_at, remind_at, status, estimated_minutes from tasks where visitor_id = ? and status != 'Completed' order by id desc",
        (visitor_id,),
    )
    return {"blocks": blocks, "open_tasks": tasks}


@router.post("", status_code=201)
def create_block(payload: ScheduleBlockIn, visitor_id: str = Depends(get_visitor_id)):
    _validate_slot(payload.block_date, payload.start_time, payload.end_time)
    _check_conflict(visitor_id, payload.block_date, payload.start_time, payload.end_time)
    bid = db.insert(
        """insert into schedule_blocks (visitor_id, task_id, title, block_date, start_time, end_time, notes, status, created_at)
           values (?, ?, ?, ?, ?, ?, ?, 'Scheduled', ?)""",
        (
            visitor_id,
            payload.task_id,
            payload.title,
            payload.block_date,
            payload.start_time,
            payload.end_time,
            payload.notes,
            db.utc_now(),
        ),
    )
    return {"ok": True, "id": bid}


@router.patch("/{block_id}")
def update_block(block_id: int, payload: ScheduleBlockPatch, visitor_id: str = Depends(get_visitor_id)):
    rows, _ = run(
        "select * from schedule_blocks where id = ? and visitor_id = ?",
        (block_id, visitor_id),
    )
    if not rows:
        raise HTTPException(404, "Schedule block not found.")
    cur = rows[0]
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(422, "Nothing valid to update.")

    new_date = data.get("block_date", cur["block_date"])
    new_start = data.get("start_time", cur["start_time"])
    new_end = data.get("end_time", cur["end_time"])
    _validate_slot(new_date, new_start, new_end)
    _check_conflict(visitor_id, new_date, new_start, new_end, exclude_id=block_id)

    cols = ", ".join(f"{k} = ?" for k in data)
    run(
        f"update schedule_blocks set {cols} where id = ? and visitor_id = ?",
        (*data.values(), block_id, visitor_id),
    )
    return {"ok": True}


@router.delete("/{block_id}")
def delete_block(block_id: int, visitor_id: str = Depends(get_visitor_id)):
    run("delete from schedule_blocks where id = ? and visitor_id = ?", (block_id, visitor_id))
    return {"ok": True}


@router.post("/recommend")
async def recommend_order(payload: ScheduleRecommendIn, visitor_id: str = Depends(get_visitor_id)):
    tasks, _ = run(
        "select id, title, priority, due_at, remind_at, status, estimated_minutes from tasks where visitor_id = ? and status != 'Completed'",
        (visitor_id,),
    )
    if not tasks:
        return {"ordered_tasks": [], "rationale": "No pending tasks to schedule."}

    prio_rank = {"Urgent": 0, "High": 1, "Medium": 2, "Low": 3}
    fallback_sorted = sorted(
        tasks,
        key=lambda t: (
            prio_rank.get(t.get("priority", "Medium"), 2),
            t.get("due_at") or t.get("remind_at") or "9999-12-31",
            t.get("estimated_minutes") or 15,
        ),
    )

    try:
        rec = await sarvam.recommend_schedule(str(tasks), language=payload.language)
        by_id = {t["id"]: t for t in tasks}
        ordered = [by_id[i] for i in rec.ordered_task_ids if i in by_id]
        seen = {t["id"] for t in ordered}
        for t in fallback_sorted:
            if t["id"] not in seen:
                ordered.append(t)
        return {"ordered_tasks": ordered, "rationale": rec.rationale, "source": "sarvam-105b"}
    except sarvam.SarvamError:
        return {
            "ordered_tasks": fallback_sorted,
            "rationale": "Ordered deterministically by priority, earliest deadline, and estimated effort.",
            "source": "priority-heuristic",
        }
