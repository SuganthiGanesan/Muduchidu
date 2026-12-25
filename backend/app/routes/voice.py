import base64

import httpx
from fastapi import APIRouter, HTTPException, Response, UploadFile
from pydantic import BaseModel, Field

from app import config
from app.schemas.goal import Language

router = APIRouter(prefix="/api/voice")
CODES = {"English": "en-IN", "Tamil": "ta-IN", "Tanglish": "ta-IN", "Hindi": "hi-IN",
         "Telugu": "te-IN", "Kannada": "kn-IN", "Malayalam": "ml-IN"}


class SpeakRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2500)
    language: Language = "English"


async def call(path: str, **kwargs):
    if not config.api_key():
        raise HTTPException(503, "SARVAM_API_KEY is missing.")
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            r = await client.post("https://api.sarvam.ai" + path,
                                  headers={"api-subscription-key": config.api_key()}, **kwargs)
    except httpx.HTTPError:
        raise HTTPException(502, "Could not reach Sarvam. Try again.")
    if r.is_error:
        raise HTTPException(502, f"Sarvam returned {r.status_code}: {r.text[:200]}")
    return r.json()


@router.post("/transcribe")
async def transcribe(file: UploadFile):
    audio = await file.read()
    data = await call("/speech-to-text", files={"file": ("speech.wav", audio, "audio/wav")},
                      data={"model": "saaras:v4", "mode": "codemix"})
    return {"text": data.get("transcript", "")}


@router.post("/speak")
async def speak(payload: SpeakRequest):
    data = await call("/text-to-speech", json={
        "text": payload.text, "model": "bulbul:v3", "speaker": "shubh",
        "target_language_code": CODES[payload.language]})
    return Response(base64.b64decode(data["audios"][0]), media_type="audio/wav")
