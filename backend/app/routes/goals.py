import os
import time

from fastapi import APIRouter, Depends, HTTPException

from app import config
from app.routes import history
from app.schemas.goal import Draft, GoalAnalysis, GoalRequest, ResolveRequest
from app.security import get_visitor_id
from app.services import prism, sarvam

router = APIRouter()


@router.get("/health")
@router.get("/api/health")
def health():
    return {"status": "ok"}


@router.get("/api/system/capabilities")
def capabilities():
    has_key = bool(config.api_key())
    has_voice_agent = bool(
        (os.getenv("SARVAM_AGENT_API_KEY", "").strip() or has_key)
        and all(os.getenv(f"SARVAM_AGENT_{n}", "").strip() for n in ("ORG_ID", "WORKSPACE_ID", "APP_ID"))
    )
    return {
        "sarvam_api": has_key,
        "voice_agent": has_voice_agent,
        "cowork": has_key,
        "products": [
            {"name": "Sarvam 105B", "active": has_key, "role": "Goal analysis, plans, drafts & rescue"},
            {"name": "Token Factory (Gemma 4)", "active": has_key, "role": "5-minute restart recovery steps"},
            {"name": "Sarvam Prism", "active": has_key, "role": "Second-opinion blocker classification"},
            {"name": "Saaras v4", "active": has_key, "role": "Multilingual & Tanglish voice input"},
            {"name": "Bulbul v4 Flash", "active": has_key, "role": "Spoken coaching & restart audio"},
            {"name": "Sarvam Dictate", "active": has_key, "role": "Clean filler-free voice notes"},
            {"name": "Mayura v1", "active": has_key, "role": "Indian language translation"},
            {"name": "Document AI", "active": has_key, "role": "Resume & PDF/image parsing"},
            {"name": "Content Studio", "active": has_key, "role": "Voice-cloned audio/video dubbing"},
            {"name": "Voice Agents", "active": has_voice_agent, "role": "Live spoken coaching calls"},
            {"name": "Cowork Agents", "active": has_key, "role": "Autonomous weekly task review"},
        ],
    }


@router.post("/api/goals/analyze", response_model=GoalAnalysis)
async def analyze_goal(payload: GoalRequest, visitor_id: str = Depends(get_visitor_id)):
    try:
        trace = []
        query_text = payload.goal if not payload.struggle else f"{payload.goal}\n{payload.struggle}"

        t_mem = time.perf_counter()
        past = history.recall(query_text, visitor_id=visitor_id)
        trace.append({
            "step": "Personal Memory",
            "model": "sqlite-recall",
            "ms": round((time.perf_counter() - t_mem) * 1000),
            "detail": "Matched past sessions & strategies" if past else "No matching history yet",
        })

        t_llm = time.perf_counter()
        result = await sarvam.analyze(
            payload.goal,
            language=payload.language,
            past=past,
            struggle=payload.struggle,
        )
        trace.append({
            "step": "Sarvam 105B",
            "model": config.MODEL,
            "ms": round((time.perf_counter() - t_llm) * 1000),
            "detail": f"Diagnosed {result.friction.type} blocker & action plan",
        })

        t_prism = time.perf_counter()
        checked = await prism.classify(query_text)
        result.prism_type, result.prism_probability = checked or ("", 0)
        if checked:
            trace.append({
                "step": "Sarvam Prism",
                "model": "sarvam-prism",
                "ms": round((time.perf_counter() - t_prism) * 1000),
                "detail": f"Classified {checked[0]} ({round(checked[1] * 100)}%)",
            })

        result.trace = trace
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
        t0 = time.perf_counter()
        draft = await sarvam.resolve(
            payload.goal if not payload.struggle else f"{payload.goal}\nStruggle: {payload.struggle}",
            payload.question,
            payload.answer,
            payload.language,
            payload.document,
        )
        draft.trace = [{
            "step": "Sarvam 105B",
            "model": config.MODEL,
            "ms": round((time.perf_counter() - t0) * 1000),
            "detail": "Generated personalized draft" + (" using Document AI context" if payload.document else ""),
        }]
        return draft
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))
