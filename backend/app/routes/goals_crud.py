from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app import db
from app.routes.tasks import Priority, run
from app.schemas.goal import Language
from app.security import get_visitor_id
from app.services import sarvam

router = APIRouter(prefix="/api/goals-manage")
GoalStatus = Literal["Active", "Completed", "Paused", "At Risk"]


class GoalCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=4000)
    desired_outcome: str = Field(default="", max_length=2000)
    target_date: str | None = Field(default=None, max_length=64)
    priority: Priority = "Medium"
    category: str = Field(default="General", max_length=60)
    milestones: list[str] = Field(default_factory=list)


class GoalUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=4000)
    desired_outcome: str | None = Field(default=None, max_length=2000)
    target_date: str | None = Field(default=None, max_length=64)
    priority: Priority | None = None
    status: GoalStatus | None = None
    category: str | None = Field(default=None, max_length=60)


class MilestoneCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class MilestoneUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    completed: bool | None = None


class GenerateGoalPlanIn(BaseModel):
    language: Language = "English"
    save: bool = True


def _hydrate_goals(visitor_id: str) -> list[dict]:
    goals, _ = run(
        "select * from goals where visitor_id = ? order by id desc",
        (visitor_id,),
    )
    milestones, _ = run(
        "select * from milestones where visitor_id = ? order by sort_order asc, id asc",
        (visitor_id,),
    )
    linked_tasks, _ = run(
        "select id, goal_id, title, status from tasks where visitor_id = ? and goal_id is not null",
        (visitor_id,),
    )
    ms_by_goal: dict[int, list[dict]] = {}
    for m in milestones:
        m["completed"] = bool(m["completed"])
        ms_by_goal.setdefault(m["goal_id"], []).append(m)
    tasks_by_goal: dict[int, list[dict]] = {}
    for t in linked_tasks:
        tasks_by_goal.setdefault(t["goal_id"], []).append(t)

    for g in goals:
        gms = ms_by_goal.get(g["id"], [])
        gts = tasks_by_goal.get(g["id"], [])
        g["milestones"] = gms
        g["linked_tasks_count"] = len(gts)
        if gms:
            done_ms = sum(1 for m in gms if m["completed"])
            g["progress"] = round((done_ms / len(gms)) * 100)
        elif gts:
            done_ts = sum(1 for t in gts if t["status"] == "Completed")
            g["progress"] = round((done_ts / len(gts)) * 100)
        else:
            g["progress"] = 100 if g["status"] == "Completed" else 0
    return goals


@router.get("")
def list_goals(visitor_id: str = Depends(get_visitor_id)):
    return _hydrate_goals(visitor_id)


@router.post("", status_code=201)
def create_goal(payload: GoalCreate, visitor_id: str = Depends(get_visitor_id)):
    now = db.utc_now()
    goal_id = db.insert(
        """insert into goals (visitor_id, title, description, desired_outcome, target_date, priority, status, category, created_at)
           values (?, ?, ?, ?, ?, ?, 'Active', ?, ?)""",
        (
            visitor_id,
            payload.title,
            payload.description,
            payload.desired_outcome,
            payload.target_date,
            payload.priority,
            payload.category,
            now,
        ),
    )
    for idx, m in enumerate(payload.milestones):
        clean = m.strip()
        if clean:
            db.insert(
                """insert into milestones (visitor_id, goal_id, title, completed, sort_order, created_at)
                   values (?, ?, ?, 0, ?, ?)""",
                (visitor_id, goal_id, clean[:200], idx, now),
            )
    return {"ok": True, "id": goal_id}


@router.patch("/{goal_id}")
def update_goal(goal_id: int, payload: GoalUpdate, visitor_id: str = Depends(get_visitor_id)):
    data = payload.model_dump(exclude_unset=True)
    for non_null in ("title", "priority", "status"):
        if non_null in data and data[non_null] is None:
            raise HTTPException(422, f"{non_null} cannot be null.")
    if not data:
        raise HTTPException(422, "Nothing valid to update.")
    if "status" in data:
        data["completed_at"] = db.utc_now() if data["status"] == "Completed" else None
    cols = ", ".join(f"{k} = ?" for k in data)
    _, count = run(
        f"update goals set {cols} where id = ? and visitor_id = ?",
        (*data.values(), goal_id, visitor_id),
    )
    if not count:
        raise HTTPException(404, "Goal not found.")
    return {"ok": True}


@router.delete("/{goal_id}")
def delete_goal(goal_id: int, visitor_id: str = Depends(get_visitor_id)):
    run("delete from milestones where goal_id = ? and visitor_id = ?", (goal_id, visitor_id))
    run("delete from goals where id = ? and visitor_id = ?", (goal_id, visitor_id))
    return {"ok": True}


@router.post("/{goal_id}/milestones", status_code=201)
def add_milestone(goal_id: int, payload: MilestoneCreate, visitor_id: str = Depends(get_visitor_id)):
    rows, _ = run("select id from goals where id = ? and visitor_id = ?", (goal_id, visitor_id))
    if not rows:
        raise HTTPException(404, "Goal not found.")
    existing, _ = run("select count(*) as c from milestones where goal_id = ? and visitor_id = ?", (goal_id, visitor_id))
    order = existing[0]["c"] if existing else 0
    mid = db.insert(
        "insert into milestones (visitor_id, goal_id, title, completed, sort_order, created_at) values (?, ?, ?, 0, ?, ?)",
        (visitor_id, goal_id, payload.title, order, db.utc_now()),
    )
    return {"ok": True, "id": mid}


@router.patch("/{goal_id}/milestones/{milestone_id}")
def update_milestone(
    goal_id: int,
    milestone_id: int,
    payload: MilestoneUpdate,
    visitor_id: str = Depends(get_visitor_id),
):
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(422, "Nothing valid to update.")
    if "completed" in data:
        if data["completed"] is None:
            raise HTTPException(422, "completed cannot be null.")
        data["completed_at"] = db.utc_now() if data["completed"] else None
        data["completed"] = 1 if data["completed"] else 0
    cols = ", ".join(f"{k} = ?" for k in data)
    _, count = run(
        f"update milestones set {cols} where id = ? and goal_id = ? and visitor_id = ?",
        (*data.values(), milestone_id, goal_id, visitor_id),
    )
    if not count:
        raise HTTPException(404, "Milestone not found.")
    return {"ok": True}


@router.delete("/{goal_id}/milestones/{milestone_id}")
def delete_milestone(goal_id: int, milestone_id: int, visitor_id: str = Depends(get_visitor_id)):
    run(
        "delete from milestones where id = ? and goal_id = ? and visitor_id = ?",
        (milestone_id, goal_id, visitor_id),
    )
    return {"ok": True}


@router.post("/{goal_id}/milestones/{milestone_id}/to-task", status_code=201)
def milestone_to_task(goal_id: int, milestone_id: int, visitor_id: str = Depends(get_visitor_id)):
    rows, _ = run(
        """select m.title, g.title as goal_title, g.priority, g.target_date
           from milestones m join goals g on g.id = m.goal_id
           where m.id = ? and m.goal_id = ? and m.visitor_id = ?""",
        (milestone_id, goal_id, visitor_id),
    )
    if not rows:
        raise HTTPException(404, "Milestone not found.")
    row = rows[0]
    tid = db.insert(
        """insert into tasks (visitor_id, title, notes, context, goal_id, priority, due_at, estimated_minutes, created_at)
           values (?, ?, ?, ?, ?, ?, ?, 25, ?)""",
        (
            visitor_id,
            row["title"][:200],
            f"Milestone from goal: {row['goal_title']}",
            f"Goal: {row['goal_title']}",
            goal_id,
            row["priority"],
            row["target_date"],
            db.utc_now(),
        ),
    )
    return {"ok": True, "id": tid}


@router.post("/{goal_id}/generate-plan")
async def generate_goal_plan(
    goal_id: int,
    payload: GenerateGoalPlanIn,
    visitor_id: str = Depends(get_visitor_id),
):
    rows, _ = run("select * from goals where id = ? and visitor_id = ?", (goal_id, visitor_id))
    if not rows:
        raise HTTPException(404, "Goal not found.")
    goal = rows[0]
    try:
        plan = await sarvam.plan_goal(
            goal["title"],
            goal["description"],
            goal["target_date"],
            payload.language,
        )
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))

    if payload.save:
        now = db.utc_now()
        existing, _ = run(
            "select count(*) as c from milestones where goal_id = ? and visitor_id = ?",
            (goal_id, visitor_id),
        )
        start_order = existing[0]["c"] if existing else 0
        for idx, m in enumerate(plan.milestones):
            clean = m.strip()
            if clean:
                db.insert(
                    "insert into milestones (visitor_id, goal_id, title, completed, sort_order, created_at) values (?, ?, ?, 0, ?, ?)",
                    (visitor_id, goal_id, clean[:200], start_order + idx, now),
                )
    return plan
