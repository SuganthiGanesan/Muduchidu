from fastapi import APIRouter, HTTPException

from app.schemas.goal import Draft, GoalAnalysis, GoalRequest, ResolveRequest
from app.routes import history
from app.services import prism, sarvam

router = APIRouter()


@router.get("/health")
def health():
    return {"status": "ok"}


@router.post("/api/goals/analyze", response_model=GoalAnalysis)
async def analyze_goal(payload: GoalRequest):
    try:
        result = await sarvam.analyze(payload.goal, language=payload.language,
                                      past=history.recall(payload.goal))
        checked = await prism.classify(payload.goal)
        result.prism_type, result.prism_probability = checked or ("", 0)
        history.save(payload.goal, result.friction.type, result.friction.reason)
        return result
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))


@router.post("/api/goals/resolve", response_model=Draft)
async def resolve_goal(payload: ResolveRequest):
    try:
        return await sarvam.resolve(payload.goal, payload.question, payload.answer,
                                    payload.language)
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))
