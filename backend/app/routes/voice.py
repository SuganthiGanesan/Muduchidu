import base64

import httpx
from fastapi import APIRouter, HTTPException, Response, UploadFile
from pydantic import BaseModel, Field

from app import config
from app.schemas.goal import Language

router = APIRouter(prefix="/api/voice")
CODES = {
    "English": "en-IN", "Tamil": "ta-IN", "Tanglish": "ta-IN", "Hindi": "hi-IN",
    "Telugu": "te-IN", "Kannada": "kn-IN", "Malayalam": "ml-IN",
    "Bengali": "bn-IN", "Marathi": "mr-IN", "Gujarati": "gu-IN", "Punjabi": "pa-IN", "Odia": "od-IN",
}

DEFAULT_V4_SPEAKER = "shubh_en_recovery"

LEGACY_SPEAKER_MAP = {
    "shubh": "shubh_en_recovery",
    "ritu": "ritu_en_edtech",
    "priya": "priya_hi_recovery",
    "neha": "neha_en_customer",
    "rahul": "rahul_hi_conversational",
    "pooja": "pooja_te_conversation",
    "simran": "simran_en_recovery",
    "kavya": "kavya_hi_conversational",
}

V4_SPEAKERS = (
    "shubh_en_recovery",
    "simran_en_recovery",
    "ritu_en_edtech",
    "neha_en_customer",
    "sanchita_en_recovery",
    "dev_en_recovery",
    "rohan_en_recovery",
    "shubh_enhi_companion",
    "simran_enhi_companion",
    "priya_hi_recovery",
    "rahul_hi_conversational",
    "kavya_hi_conversational",
    "pooja_te_conversation",
    "gokul_ta_narration",
    "vijay_ta_narration",
)


def resolve_bulbul_speaker(speaker: str | None) -> str:
    """Resolve both curated bulbul:v4-flash persona IDs and legacy v3 names cleanly."""
    clean = (speaker or "").strip()
    if clean in LEGACY_SPEAKER_MAP:
        return LEGACY_SPEAKER_MAP[clean]
    if clean in V4_SPEAKERS:
        return clean
    return DEFAULT_V4_SPEAKER


class SpeakRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2500)
    language: Language = "English"
    speaker: str = DEFAULT_V4_SPEAKER
    pace: float = Field(default=1.0, ge=0.5, le=2.0)


async def call(path: str, **kwargs):
    if not config.api_key():
        raise HTTPException(503, "SARVAM_API_KEY is missing.")
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            r = await client.post(
                "https://api.sarvam.ai" + path,
                headers={"api-subscription-key": config.api_key()},
                **kwargs,
            )
    except httpx.HTTPError:
        raise HTTPException(502, "Could not reach Sarvam. Try again.")
    if r.is_error:
        raise HTTPException(502, f"Sarvam returned {r.status_code}: {r.text[:200]}")
    return r.json()


@router.post("/transcribe")
async def transcribe(file: UploadFile):
    audio = await file.read()
    data = await call(
        "/speech-to-text",
        files={"file": ("speech.wav", audio, "audio/wav")},
        data={"model": "saaras:v4", "mode": "codemix"},
    )
    return {"text": data.get("transcript", "")}


@router.post("/dictate")
async def dictate(file: UploadFile):
    """Sarvam Dictate: returns the text the speaker meant to type, without fillers."""
    audio = await file.read()
    data = await call(
        "/v2/dictate",
        files={"file": ("note.wav", audio, "audio/wav")},
        data={"language_code": "auto"},
    )
    return {"text": data.get("text") or ""}


@router.post("/speak")
async def speak(payload: SpeakRequest):
    data = await call(
        "/text-to-speech",
        json={
            "text": payload.text,
            "model": "bulbul:v4-flash",
            "speaker": resolve_bulbul_speaker(payload.speaker),
            "language_code": CODES[payload.language],
            "pace": payload.pace,
            "enable_preprocessing": True,
        },
    )
    return Response(base64.b64decode(data["audios"][0]), media_type="audio/wav")


class TranslateRequest(BaseModel):
    text: str = Field(min_length=1, max_length=8000)
    language: Language


def chunks(text: str, size: int = 900):
    """Split on line breaks or spaces to stay within Mayura's input limit."""
    while len(text) > size:
        cut = max(text.rfind("\n", 0, size), text.rfind(" ", 0, size))
        cut = cut if cut > 0 else size
        yield text[:cut]
        text = text[cut:].lstrip()
    yield text


@router.post("/translate")
async def translate(payload: TranslateRequest):
    parts = []
    for part in chunks(payload.text):
        data = await call(
            "/translate",
            json={
                "input": part,
                "model": "mayura:v1",
                "source_language_code": "auto",
                "target_language_code": CODES[payload.language],
            },
        )
        parts.append(data["translated_text"])
    return {"text": "\n".join(parts)}
