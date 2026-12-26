"""Sarvam Voice Agents: gives the browser the agent IDs and proxies its calls, so the key stays here."""
import os

import httpx
from fastapi import APIRouter, HTTPException, Request, Response

from app import config

router = APIRouter()
UPSTREAM = "https://apps.sarvam.ai/api/app-runtime/"


def agent_key() -> str:
    # Voice Agents may need its own key, separate from the model API key.
    return os.getenv("SARVAM_AGENT_API_KEY", "").strip() or config.api_key()


def ids():
    values = {n: os.getenv(f"SARVAM_AGENT_{n.upper()}", "").strip()
              for n in ("org_id", "workspace_id", "app_id")}
    if not all(values.values()) or not agent_key():
        raise HTTPException(503, "Add the SARVAM_AGENT_* IDs and API key to backend/.env.")
    return values


@router.get("/api/coach/config")
def coach_config():
    return ids()


@router.api_route("/api/sarvam/{path:path}", methods=["GET", "POST"])
async def proxy(path: str, request: Request):
    values = ids()
    # Forward only calls for this workspace, so visitors cannot use the key for anything else.
    if ".." in path or values["org_id"] not in path or values["workspace_id"] not in path:
        print("Voice coach proxy blocked path:", path)
        raise HTTPException(403, "Path not allowed.")
    headers = {"X-API-Key": agent_key()}
    if "content-type" in request.headers:
        headers["content-type"] = request.headers["content-type"]
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            r = await client.request(request.method, UPSTREAM + path, params=request.query_params,
                                     content=await request.body(), headers=headers)
    except httpx.HTTPError:
        raise HTTPException(502, "Could not reach Sarvam.")
    if r.is_error:
        print("Voice coach upstream:", r.status_code, path, r.text[:300])
    return Response(r.content, r.status_code, media_type=r.headers.get("content-type"))