from datetime import datetime, timedelta

from fastapi import APIRouter, Depends

from app.routes.tasks import _is_overdue, run
from app.security import get_visitor_id

router = APIRouter(prefix="/api/insights")


@router.get("")
def get_insights(visitor_id: str = Depends(get_visitor_id)):
    now = datetime.now().astimezone()
    tasks, _ = run("select * from tasks where visitor_id = ? order by id desc", (visitor_id,))
    goals, _ = run("select * from goals where visitor_id = ? order by id desc", (visitor_id,))
    sessions, _ = run("select * from sessions where visitor_id = ? order by id desc", (visitor_id,))
    recoveries, _ = run(
        "select * from recovery_attempts where visitor_id = ? order by id desc",
        (visitor_id,),
    )
    memories, _ = run("select * from memory_items where visitor_id = ? order by id desc", (visitor_id,))

    for t in tasks:
        t["overdue"] = _is_overdue(t, now)

    total_tasks = len(tasks)
    completed_tasks = sum(1 for t in tasks if t["status"] == "Completed")
    task_completion_rate = round((completed_tasks / total_tasks) * 100) if total_tasks else 0

    total_goals = len(goals)
    completed_goals = sum(1 for g in goals if g["status"] == "Completed")
    goal_completion_rate = round((completed_goals / total_goals) * 100) if total_goals else 0

    total_rec = len(recoveries)
    decided_rec = [r for r in recoveries if r["outcome"] in ("completed", "stuck_again")]
    completed_rec = sum(1 for r in recoveries if r["outcome"] == "completed")
    recovery_success_rate = (
        round((completed_rec / len(decided_rec)) * 100) if decided_rec else None
    )

    # 14-day daily completion trend
    daily_trend = []
    for offset in range(13, -1, -1):
        d = (now - timedelta(days=offset)).date()
        d_iso = d.isoformat()
        daily_trend.append({
            "date": d_iso,
            "label": d.strftime("%b %d"),
            "completed": sum(
                1 for t in tasks if t["status"] == "Completed" and (t.get("completed_at") or "").startswith(d_iso)
            ),
            "created": sum(1 for t in tasks if (t.get("created_at") or "").startswith(d_iso)),
            "analyses": sum(1 for s in sessions if (s.get("created") or "").startswith(d_iso)),
        })

    # Blocker breakdown
    blocker_counts: dict[str, int] = {}
    for s in sessions:
        b = s["blocker"]
        blocker_counts[b] = blocker_counts.get(b, 0) + 1
    common_blockers = [
        {"blocker": k, "count": v}
        for k, v in sorted(blocker_counts.items(), key=lambda kv: kv[1], reverse=True)
    ]

    # Most effective strategies (real completed recovery attempts + 'worked' memory items)
    effective_strategies = []
    for r in recoveries:
        if r["outcome"] == "completed":
            effective_strategies.append({
                "strategy": r["suggested_approach"] or r["micro_action"],
                "context": r["new_blocker"],
                "source": "5-minute restart",
            })
    for m in memories:
        if m["kind"] == "worked":
            effective_strategies.append({
                "strategy": m["title"],
                "context": m["content"],
                "source": "Personal memory",
            })

    # Evidence-gated procrastination pattern detection
    total_signals = len(sessions) + len(tasks) + len(recoveries)
    patterns = []
    insufficient_data = total_signals < 3

    if not insufficient_data:
        high_pending = [t for t in tasks if t["status"] != "Completed" and t.get("priority") in ("High", "Urgent")]
        if len(high_pending) >= 2:
            patterns.append({
                "id": "postponing_difficult",
                "title": "Postponing high-priority tasks",
                "description": f"{len(high_pending)} high/urgent priority tasks remain incomplete.",
                "evidence_count": len(high_pending),
                "evidence_examples": [t["title"] for t in high_pending[:3]],
            })

        complexity_sessions = [s for s in sessions if s["blocker"] == "complexity"]
        if len(complexity_sessions) >= 2:
            patterns.append({
                "id": "stuck_on_complex",
                "title": "Getting stuck when tasks feel too large",
                "description": f"Complexity was diagnosed as your blocker in {len(complexity_sessions)} sessions.",
                "evidence_count": len(complexity_sessions),
                "evidence_examples": [s["goal"][:100] for s in complexity_sessions[:3]],
            })

        decision_sessions = [s for s in sessions if s["blocker"] == "decision"]
        if len(decision_sessions) >= 2:
            patterns.append({
                "id": "decision_paralysis",
                "title": "Decision paralysis",
                "description": f"Difficulty choosing between options appeared in {len(decision_sessions)} sessions.",
                "evidence_count": len(decision_sessions),
                "evidence_examples": [s["goal"][:100] for s in decision_sessions[:3]],
            })

        resource_sessions = [s for s in sessions if s["blocker"] == "resource"]
        if len(resource_sessions) >= 2:
            patterns.append({
                "id": "resource_blockers",
                "title": "Missing prerequisites or resources",
                "description": f"Resource blockers appeared {len(resource_sessions)} times.",
                "evidence_count": len(resource_sessions),
                "evidence_examples": [s["goal"][:100] for s in resource_sessions[:3]],
            })

        overdue_list = [t for t in tasks if t["overdue"]]
        if len(overdue_list) >= 2:
            patterns.append({
                "id": "missing_deadlines",
                "title": "Frequently missing deadlines",
                "description": f"{len(overdue_list)} active tasks are currently past their deadline or reminder.",
                "evidence_count": len(overdue_list),
                "evidence_examples": [t["title"] for t in overdue_list[:3]],
            })

        abandoned = [t for t in tasks if t["status"] == "Pending" and t.get("history") not in (None, "", "[]")]
        if len(abandoned) >= 2:
            patterns.append({
                "id": "stalled_after_attempts",
                "title": "Stalling after initial attempts",
                "description": f"{len(abandoned)} tasks remain pending even after recovery steps were generated.",
                "evidence_count": len(abandoned),
                "evidence_examples": [t["title"] for t in abandoned[:3]],
            })

        if completed_rec >= 2:
            patterns.append({
                "id": "simplified_progress",
                "title": "Progress surges after simplifying into micro-steps",
                "description": f"You completed {completed_rec} 5-minute restart steps after getting stuck.",
                "evidence_count": completed_rec,
                "evidence_examples": [r["micro_action"] for r in recoveries if r["outcome"] == "completed"][:3],
            })

    return {
        "metrics": {
            "total_tasks": total_tasks,
            "completed_tasks": completed_tasks,
            "task_completion_rate": task_completion_rate,
            "total_goals": total_goals,
            "completed_goals": completed_goals,
            "goal_completion_rate": goal_completion_rate,
            "total_analyses": len(sessions),
            "recovery_attempts": total_rec,
            "recovery_completed": completed_rec,
            "recovery_success_rate": recovery_success_rate,
        },
        "daily_trend": daily_trend,
        "common_blockers": common_blockers,
        "effective_strategies": effective_strategies[:8],
        "patterns": patterns,
        "insufficient_data": insufficient_data,
        "insufficient_data_note": (
            "Record at least 3 tasks, analyses, or recovery attempts before pattern detection can draw reliable conclusions."
            if insufficient_data
            else ""
        ),
    }
