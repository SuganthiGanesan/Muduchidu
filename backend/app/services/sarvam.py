import logging

import httpx
from pydantic import ValidationError

from app import config
from app.schemas.goal import GoalAnalysis

log = logging.getLogger("uvicorn.error")

SYSTEM = (
    "Analyse the user's goal or unfinished task. They may write in English, Tamil or Tanglish. "
    "Reply in English, as JSON. Do not invent facts. Put unknowns in missing_information "
    "and ask at most 3 clarifying_questions. Do not guess their emotions."
)


class SarvamError(Exception):
    def __init__(self, message: str, status: int = 502):
        super().__init__(message)
        self.status = status


async def analyze(goal: str, transport: httpx.AsyncBaseTransport | None = None) -> GoalAnalysis:
    key = config.api_key()
    if not key:
        raise SarvamError("SARVAM_API_KEY is missing. Add it to backend/.env.", 503)
    body = {
        "model": config.MODEL,
        "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": goal}],
        "max_tokens": 8192,
        "response_format": {"type": "json_schema", "json_schema": {
            "name": "goal_analysis", "schema": GoalAnalysis.model_json_schema()}},
    }
    try:
        async with httpx.AsyncClient(timeout=90, transport=transport) as client:
            r = await client.post(config.SARVAM_URL, json=body,
                                  headers={"api-subscription-key": key})
    except httpx.TimeoutException:
        raise SarvamError("Sarvam took too long. Try again.", 504)
    except httpx.HTTPError:
        raise SarvamError("Could not reach Sarvam. Check your connection.")
    if r.is_error:
        raise SarvamError(f"Sarvam returned {r.status_code}: {r.text[:200]}")
    try:
        choice = r.json()["choices"][0]
        content = choice["message"]["content"] or ""
        # Tolerate code fences or extra text around the JSON object.
        return GoalAnalysis.model_validate_json(content[content.find("{"):content.rfind("}") + 1])
    except (ValueError, KeyError, IndexError, TypeError, ValidationError) as e:
        log.error("Unreadable Sarvam reply: %s | body: %s", e, r.text[:3000])
        raise SarvamError("Sarvam returned an unreadable answer. Try again.")