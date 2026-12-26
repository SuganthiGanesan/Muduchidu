import sqlite3
from contextlib import closing
from datetime import datetime
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import AwareDatetime, BaseModel, Field

router = APIRouter(prefix="/api/tasks")
DB = Path(__file__).resolve().parents[2] / "mudichidu.db"


def run(sql: str, args=()):
    with closing(sqlite3.connect(DB)) as con, con:
        con.row_factory = sqlite3.Row
        con.execute("""create table if not exists tasks (
            id integer primary key, title text not null, notes text not null default '',
            status text not null default 'Pending', remind_at text)""")
        have = {r["name"] for r in con.execute("pragma table_info(tasks)")}
        for name, default in (("context", "''"), ("history", "'[]'")):
            if name not in have:  # upgrade an existing database without losing tasks
                con.execute(f"alter table tasks add column {name} text not null default {default}")
        cur = con.execute(sql, args)
        return [dict(r) for r in cur.fetchall()], cur.rowcount


class NewTask(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    notes: str = Field(default="", max_length=8000)
    context: str = Field(default="", max_length=6000)


class Change(BaseModel):
    status: Literal["Pending", "In Progress", "Completed"] | None = None
    remind_at: AwareDatetime | None = None


@router.get("")
def list_tasks():
    rows, _ = run("select * from tasks order by id desc")
    now = datetime.now().astimezone()
    for r in rows:
        r["overdue"] = bool(r["remind_at"] and r["status"] != "Completed"
                            and datetime.fromisoformat(r["remind_at"]) <= now)
    return rows


@router.post("", status_code=201)
def add_task(task: NewTask):
    run("insert into tasks (title, notes, context) values (?, ?, ?)",
        (task.title, task.notes, task.context))
    return {"ok": True}


@router.patch("/{task_id}")
def change_task(task_id: int, change: Change):
    # Only fields that were sent are updated; remind_at: null clears the reminder.
    data = change.model_dump(mode="json", exclude_unset=True)
    if data.get("status", "x") is None or not data:
        raise HTTPException(422, "Nothing valid to change.")
    columns = ", ".join(f"{name} = ?" for name in data)
    _, count = run(f"update tasks set {columns} where id = ?", (*data.values(), task_id))
    if not count:
        raise HTTPException(404, "Task not found.")
    return {"ok": True}


@router.delete("/{task_id}")
def delete_task(task_id: int):
    run("delete from tasks where id = ?", (task_id,))
    return {"ok": True}
