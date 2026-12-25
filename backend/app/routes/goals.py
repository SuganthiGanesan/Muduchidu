from fastapi import APIRouter, HTTPException

from app.schemas.goal import GoalAnalysis, GoalRequest
from app.services import sarvam

router = APIRouter()


@router.get("/health")
def health():
    return {"status": "ok"}


@router.post("/api/goals/analyze", response_model=GoalAnalysis)
async def analyze_goal(payload: GoalRequest):
    try:
        return await sarvam.analyze(payload.goal)
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))
