from fastapi import APIRouter, Depends, HTTPException

from app.routes import history
from app.schemas.goal import Draft, GoalAnalysis, GoalRequest, ResolveRequest
from app.security import get_visitor_id
from app.services import prism, sarvam

router = APIRouter()


@router.get("/health")
def health():
    return {"status": "ok"}


@router.post("/api/goals/analyze", response_model=GoalAnalysis)
async def analyze_goal(payload: GoalRequest, visitor_id: str = Depends(get_visitor_id)):
    try:
        query_text = payload.goal if not payload.struggle else f"{payload.goal}\n{payload.struggle}"
        past = history.recall(query_text, visitor_id=visitor_id)
        result = await sarvam.analyze(
            payload.goal,
            language=payload.language,
            past=past,
            struggle=payload.struggle,
        )
        checked = await prism.classify(query_text)
        result.prism_type, result.prism_probability = checked or ("", 0)
        history.save(
            payload.goal,
            result.friction.type,
            result.friction.reason,
            visitor_id=visitor_id,
            desired_outcome=result.desired_outcome,
            language=payload.language,
            prism_type=result.prism_type,
            prism_probability=result.prism_probability,
        )
        return result
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))


@router.post("/api/goals/resolve", response_model=Draft)
async def resolve_goal(payload: ResolveRequest, visitor_id: str = Depends(get_visitor_id)):
    try:
        return await sarvam.resolve(
            payload.goal if not payload.struggle else f"{payload.goal}\nStruggle: {payload.struggle}",
            payload.question,
            payload.answer,
            payload.language,
            payload.document,
        )
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))
