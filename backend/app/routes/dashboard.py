from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.routes.tasks import _is_overdue, run
from app.schemas.goal import Language
from app.security import get_visitor_id
from app.services import sarvam

router = APIRouter(prefix="/api/dashboard")


class RecommendationIn(BaseModel):
    language: Language = "English"


def _parse_dt(val: str | None) -> datetime | None:
    if not val:
        return None
    try:
        dt = datetime.fromisoformat(val.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


@router.get("")
def get_dashboard(visitor_id: str = Depends(get_visitor_id)):
    now = datetime.now().astimezone()
    today_str = now.date().isoformat()

    tasks, _ = run("select * from tasks where visitor_id = ? order by id desc", (visitor_id,))
    goals, _ = run("select * from goals where visitor_id = ? order by id desc", (visitor_id,))
    sessions, _ = run("select * from sessions where visitor_id = ? order by id desc limit 50", (visitor_id,))
    recoveries, _ = run(
        "select * from recovery_attempts where visitor_id = ? order by id desc limit 50",
        (visitor_id,),
    )
    settings_rows, _ = run("select * from user_settings where visitor_id = ?", (visitor_id,))
    settings = settings_rows[0] if settings_rows else {"display_name": "Explorer", "preferred_language": "English"}

    for t in tasks:
        t["overdue"] = _is_overdue(t, now)

    total_tasks = len(tasks)
    completed_tasks = sum(1 for t in tasks if t["status"] == "Completed")
    pending_tasks = sum(1 for t in tasks if t["status"] == "Pending")
    in_progress_tasks = sum(1 for t in tasks if t["status"] == "In Progress")
    overdue_tasks = sum(1 for t in tasks if t["overdue"])
    active_goals = sum(1 for g in goals if g["status"] in ("Active", "At Risk"))

    # Consistency score: derived strictly from real completion + recovery ratio and active days (last 7 days).
    if total_tasks == 0 and not recoveries:
        consistency_score = None
    else:
        completion_ratio = (completed_tasks / total_tasks) if total_tasks else 0.0
        completed_rec = sum(1 for r in recoveries if r["outcome"] == "completed")
        rec_bonus = (completed_rec / len(recoveries)) * 0.2 if recoveries else 0.0
        overdue_penalty = (overdue_tasks / max(1, total_tasks)) * 0.25 if total_tasks else 0.0
        raw_score = max(0.0, min(1.0, completion_ratio * 0.8 + rec_bonus - overdue_penalty))
        consistency_score = round(raw_score * 100)

    # Weekly productivity chart (last 7 days, real timestamps only)
    weekly = []
    for offset in range(6, -1, -1):
        day = (now - timedelta(days=offset)).date()
        day_iso = day.isoformat()
        day_completed = sum(
            1 for t in tasks
            if t["status"] == "Completed" and (t.get("completed_at") or "").startswith(day_iso)
        )
        day_sessions = sum(1 for s in sessions if (s.get("created") or "").startswith(day_iso))
        day_recoveries = sum(
            1 for r in recoveries
            if r["outcome"] == "completed" and (r.get("completed_at") or "").startswith(day_iso)
        )
        weekly.append({
            "date": day_iso,
            "label": day.strftime("%a"),
            "completed": day_completed,
            "sessions": day_sessions,
            "recoveries": day_recoveries,
        })

    # Upcoming deadlines (tasks with due_at/remind_at or goals with target_date, not completed)
    deadlines = []
    for t in tasks:
        if t["status"] == "Completed":
            continue
        dt_str = t.get("due_at") or t.get("remind_at")
        if dt_str:
            deadlines.append({
                "kind": "task",
                "id": t["id"],
                "title": t["title"],
                "due_at": dt_str,
                "priority": t.get("priority", "Medium"),
                "overdue": t["overdue"],
            })
    for g in goals:
        if g["status"] == "Completed" or not g.get("target_date"):
            continue
        dt = _parse_dt(g["target_date"])
        deadlines.append({
            "kind": "goal",
            "id": g["id"],
            "title": g["title"],
            "due_at": g["target_date"],
            "priority": g.get("priority", "Medium"),
            "overdue": bool(dt and dt <= now),
        })
    deadlines.sort(key=lambda d: d["due_at"])

    # Suggested next action (priority: overdue > Urgent/High > In Progress > Pending)
    prio_rank = {"Urgent": 0, "High": 1, "Medium": 2, "Low": 3}
    open_tasks = [t for t in tasks if t["status"] != "Completed"]
    open_tasks.sort(
        key=lambda t: (
            0 if t["overdue"] else 1,
            prio_rank.get(t.get("priority", "Medium"), 2),
            0 if t["status"] == "In Progress" else 1,
            t["id"],
        )
    )
    suggested_next = open_tasks[0] if open_tasks else None

    # Recent activity feed (merged & sorted)
    activity = []
    for s in sessions[:6]:
        activity.append({
            "type": "analysis",
            "title": s["goal"][:120],
            "detail": f"Diagnosed blocker: {s['blocker']}",
            "timestamp": s["created"],
        })
    for t in tasks[:6]:
        activity.append({
            "type": "task",
            "title": t["title"][:120],
            "detail": f"Status: {t['status']}" + (" · Overdue" if t["overdue"] else ""),
            "timestamp": t.get("completed_at") or t.get("created_at") or today_str,
        })
    for r in recoveries[:5]:
        activity.append({
            "type": "recovery",
            "title": r["micro_action"][:120],
            "detail": f"5-min restart ({r['outcome']})",
            "timestamp": r.get("completed_at") or r["created_at"],
        })
    activity.sort(key=lambda a: a.get("timestamp") or "", reverse=True)

    today_completed = sum(
        1 for t in tasks if t["status"] == "Completed" and (t.get("completed_at") or "").startswith(today_str)
    )

    return {
        "display_name": settings.get("display_name", "Explorer"),
        "today": today_str,
        "summary": {
            "active_goals": active_goals,
            "total_goals": len(goals),
            "total_tasks": total_tasks,
            "completed_tasks": completed_tasks,
            "pending_tasks": pending_tasks,
            "in_progress_tasks": in_progress_tasks,
            "overdue_tasks": overdue_tasks,
            "today_completed": today_completed,
            "consistency_score": consistency_score,
            "total_sessions": len(sessions),
            "recovery_attempts": len(recoveries),
        },
        "weekly_productivity": weekly,
        "task_breakdown": {
            "pending": pending_tasks,
            "in_progress": in_progress_tasks,
            "completed": completed_tasks,
            "overdue": overdue_tasks,
        },
        "upcoming_deadlines": deadlines[:6],
        "recent_activity": activity[:8],
        "suggested_next_action": suggested_next,
    }


@router.post("/recommendation")
async def generate_daily_recommendation(
    payload: RecommendationIn,
    visitor_id: str = Depends(get_visitor_id),
):
    tasks, _ = run(
        "select title, status, priority, due_at, remind_at from tasks where visitor_id = ? and status != 'Completed' order by id desc limit 12",
        (visitor_id,),
    )
    goals, _ = run(
        "select title, target_date, status from goals where visitor_id = ? and status != 'Completed' order by id desc limit 6",
        (visitor_id,),
    )
    sessions, _ = run(
        "select goal, blocker, reason from sessions where visitor_id = ? order by id desc limit 5",
        (visitor_id,),
    )
    if not tasks and not goals and not sessions:
        return {
            "headline": "Start with one stuck task",
            "recommendation": "You have no active goals or tasks recorded yet. Use AI Coach to break down one goal you have been putting off.",
            "focus_task_title": "",
            "reason": "No task or goal history exists yet for this workspace.",
        }

    context = (
        f"Open tasks: {tasks}\n"
        f"Active goals: {goals}\n"
        f"Recent blockers: {sessions}"
    )
    try:
        return await sarvam.daily_recommendation(context, language=payload.language)
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))
