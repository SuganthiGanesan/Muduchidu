"""Sarvam Document AI: turns an uploaded resume or document into text."""
import asyncio
import io
import zipfile

import httpx
from fastapi import APIRouter, HTTPException, UploadFile

from app import config

router = APIRouter(prefix="/api/document")
JOBS = "https://api.sarvam.ai/doc-ai/v1/job"
TYPES = {".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg"}


async def digitise(name: str, data: bytes, mime: str, transport=None, wait: float = 3) -> str:
    key = {"api-subscription-key": config.api_key()}
    async with httpx.AsyncClient(timeout=60, transport=transport) as client:
        r = await client.post(f"{JOBS}/digitise", headers=key,
                              files={"file": (name, data, mime)}, data={"output_format": "md"})
        r.raise_for_status()
        job = r.json()["job_id"]
        for _ in range(40):
            status = await client.get(f"{JOBS}/{job}/status", headers=key)
            status.raise_for_status()
            state = status.json()["status"].lower()
            if state in ("completed", "partially_completed"):
                break
            if state in ("failed", "rejected"):
                raise ValueError(f"Document AI job {state}.")
            await asyncio.sleep(wait)
        else:
            raise ValueError("Document AI took too long.")
        link = await client.get(f"{JOBS}/{job}/download-url", headers=key)
        link.raise_for_status()
        info = link.json()
        # The presigned link needs no API key.
        output = await client.request(info["method"], info["url"], headers=info.get("headers") or {})
        output.raise_for_status()
    with zipfile.ZipFile(io.BytesIO(output.content)) as archive:
        pages = [n for n in archive.namelist() if n.endswith(".md")]
        return "\n".join(archive.read(n).decode("utf-8", "replace") for n in pages).strip()


@router.post("/read")
async def read(file: UploadFile):
    mime = next((m for ext, m in TYPES.items() if (file.filename or "").lower().endswith(ext)), None)
    data = await file.read(5_000_001)
    if not mime or len(data) > 5_000_000:
        raise HTTPException(422, "Upload a PDF, PNG or JPG under 5 MB.")
    if not config.api_key():
        raise HTTPException(503, "SARVAM_API_KEY is missing.")
    try:
        text = await digitise(file.filename, data, mime)
    except (httpx.HTTPError, ValueError, KeyError, zipfile.BadZipFile) as e:
        raise HTTPException(502, f"Could not read the document: {str(e)[:200]}")
    if not text:
        raise HTTPException(502, "No text was found in the document.")
    return {"text": text[:8000]}
