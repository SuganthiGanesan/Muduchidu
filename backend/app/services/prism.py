"""Sarvam Prism (Decisions API): classifies the blocker with a probability."""
import logging

import httpx

from app import config

BLOCKERS = {
    "knowledge": "The person does not know how to do the task",
    "resource": "The person is missing something needed, such as a document, money or a lead",
    "complexity": "The task feels too big or has too many parts",
    "execution": "The person knows how but has not started or keeps postponing",
    "decision": "The person cannot choose between options",
    "unclear": "No reason for being stuck is given",
}
log = logging.getLogger("uvicorn.error")


async def classify(goal: str, transport: httpx.AsyncBaseTransport | None = None):
    """Returns (blocker, probability), or None so the main analysis still works."""
    body = {"model": "sarvam-prism", "state": goal, "questions": {"blocker": {
        "type": "choice",
        "instructions": "Why is this person stuck? The text may be English, Tamil or Tanglish.",
        "criteria": BLOCKERS}}}
    try:
        async with httpx.AsyncClient(timeout=20, transport=transport) as client:
            r = await client.post("https://api.sarvam.ai/v2/systemone", json=body,
                                  headers={"api-subscription-key": config.api_key()})
        r.raise_for_status()
        answer = r.json()["answers"]["blocker"]
        return answer["choice"], float(answer["probabilities"][answer["choice"]])
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as e:
        log.warning("Prism skipped: %s", e)
        return None
