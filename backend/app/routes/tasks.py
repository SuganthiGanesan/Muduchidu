from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import AwareDatetime, BaseModel, Field

from app import db
from app.security import get_visitor_id

router = APIRouter(prefix="/api/tasks")
DB = db.DB

Priority = Literal["Low", "Medium", "High", "Urgent"]
TaskStatus = Literal["Pending", "In Progress", "Completed"]


def run(sql: str, args=()):
    return db.run(sql, args, db_path=DB)


class NewTask(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    notes: str = Field(default="", max_length=8000)
    context: str = Field(default="", max_length=6000)
    goal_id: int | None = None
    priority: Priority = "Medium"
    due_at: str | None = Field(default=None, max_length=64)
    remind_at: AwareDatetime | None = None
    estimated_minutes: int = Field(default=15, ge=1, le=480)


class Change(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    notes: str | None = Field(default=None, max_length=8000)
    context: str | None = Field(default=None, max_length=6000)
    status: TaskStatus | None = None
    remind_at: AwareDatetime | None = None
    due_at: str | None = Field(default=None, max_length=64)
    priority: Priority | None = None
    goal_id: int | None = None
    estimated_minutes: int | None = Field(default=None, ge=1, le=480)


def _is_overdue(row: dict, now: datetime) -> bool:
    if row.get("status") == "Completed":
        return False
    for field in ("remind_at", "due_at"):
        val = row.get(field)
        if val:
            try:
                dt = datetime.fromisoformat(val.replace("Z", "+00:00"))
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=now.tzinfo)
                if dt <= now:
                    return True
            except ValueError:
                continue
    return False


@router.get("")
def list_tasks(visitor_id: str = Depends(get_visitor_id)):
    rows, _ = run("select * from tasks where visitor_id = ? order by id desc", (visitor_id,))
    now = datetime.now().astimezone()
    for r in rows:
        r["overdue"] = _is_overdue(r, now)
    return rows


@router.post("", status_code=201)
def add_task(task: NewTask, visitor_id: str = Depends(get_visitor_id)):
    remind_str = task.remind_at.isoformat() if task.remind_at else None
    created = db.utc_now()
    new_id = db.insert(
        """insert into tasks (visitor_id, title, notes, context, goal_id, priority, due_at, remind_at, estimated_minutes, created_at)
           values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            visitor_id,
            task.title,
            task.notes,
            task.context,
            task.goal_id,
            task.priority,
            task.due_at,
            remind_str,
            task.estimated_minutes,
            created,
        ),
        db_path=DB,
    )
    return {"ok": True, "id": new_id}


@router.patch("/{task_id}")
def change_task(task_id: int, change: Change, visitor_id: str = Depends(get_visitor_id)):
    # Only fields that were sent are updated; remind_at/due_at: null clears them.
    data = change.model_dump(mode="json", exclude_unset=True)
    for non_null in ("title", "status", "priority", "estimated_minutes"):
        if non_null in data and data[non_null] is None:
            raise HTTPException(422, f"{non_null} cannot be null.")
    if not data:
        raise HTTPException(422, "Nothing valid to change.")
    if "status" in data:
        data["completed_at"] = db.utc_now() if data["status"] == "Completed" else None
    columns = ", ".join(f"{name} = ?" for name in data)
    _, count = run(
        f"update tasks set {columns} where id = ? and visitor_id = ?",
        (*data.values(), task_id, visitor_id),
    )
    if not count:
        raise HTTPException(404, "Task not found.")
    return {"ok": True}


@router.delete("/{task_id}")
def delete_task(task_id: int, visitor_id: str = Depends(get_visitor_id)):
    run("delete from tasks where id = ? and visitor_id = ?", (task_id, visitor_id))
    return {"ok": True}
