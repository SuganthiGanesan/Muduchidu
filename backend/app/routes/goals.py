from fastapi import APIRouter, HTTPException

from app.schemas.goal import Draft, GoalAnalysis, GoalRequest, ResolveRequest
from app.services import sarvam

router = APIRouter()


@router.get("/health")
def health():
    return {"status": "ok"}


@router.post("/api/goals/analyze", response_model=GoalAnalysis)
async def analyze_goal(payload: GoalRequest):
    try:
        return await sarvam.analyze(payload.goal, language=payload.language)
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))


@router.post("/api/goals/resolve", response_model=Draft)
async def resolve_goal(payload: ResolveRequest):
    try:
        return await sarvam.resolve(payload.goal, payload.question, payload.answer,
                                    payload.language)
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))