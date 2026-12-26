from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app import db
from app.schemas.goal import Language, RescueAnalysisOut
from app.security import get_visitor_id
from app.services import sarvam

router = APIRouter(prefix="/api/rescue")


class RescueRequest(BaseModel):
    goal_or_task: str = Field(min_length=3, max_length=1000)
    deadline: str = Field(min_length=2, max_length=120)
    remaining_work: str = Field(min_length=3, max_length=3000)
    available_hours: float = Field(default=2.0, gt=0, le=500)
    language: Language = "English"


class RescueApplyIn(BaseModel):
    goal_or_task: str = Field(min_length=1, max_length=200)
    deadline: str | None = Field(default=None, max_length=64)
    steps: list[str] = Field(min_length=1, max_length=10)


@router.post("/analyze", response_model=RescueAnalysisOut)
async def analyze_rescue(payload: RescueRequest, visitor_id: str = Depends(get_visitor_id)):
    try:
        return await sarvam.rescue_deadline(
            payload.goal_or_task,
            payload.deadline,
            payload.remaining_work,
            payload.available_hours,
            payload.language,
        )
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))


@router.post("/apply", status_code=201)
def apply_rescue(payload: RescueApplyIn, visitor_id: str = Depends(get_visitor_id)):
    now = db.utc_now()
    created_ids = []
    for step in payload.steps:
        clean = step.strip()
        if clean:
            tid = db.insert(
                """insert into tasks (visitor_id, title, notes, context, priority, due_at, estimated_minutes, created_at)
                   values (?, ?, ?, ?, 'Urgent', ?, 20, ?)""",
                (
                    visitor_id,
                    clean[:200],
                    f"Deadline Rescue step for: {payload.goal_or_task}",
                    f"Rescue plan for {payload.goal_or_task} (Deadline: {payload.deadline or 'Urgent'})",
                    payload.deadline,
                    now,
                ),
            )
            created_ids.append(tid)
    return {"ok": True, "created_count": len(created_ids), "task_ids": created_ids}
