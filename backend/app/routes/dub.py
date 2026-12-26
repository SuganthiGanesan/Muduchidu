"""Sarvam Content Studio: dubs a short voice or video message into another language."""
import io
from typing import Literal

from fastapi import APIRouter, Form, HTTPException, UploadFile
from pydantic import ValidationError
from sarvamai import SarvamAI

from app import config

router = APIRouter(prefix="/api/dub")
Code = Literal["en-IN", "ta-IN", "hi-IN", "te-IN", "kn-IN", "ml-IN", "bn-IN", "mr-IN"]


def client():
    if not config.api_key():
        raise HTTPException(503, "SARVAM_API_KEY is missing.")
    return SarvamAI(api_subscription_key=config.api_key())


@router.post("")
def start(file: UploadFile, source: Code = Form(), target: Code = Form()):
    data = file.file.read(5_000_001)
    filename = (file.filename or "").lower()
    if not filename.endswith((".wav", ".mp3", ".m4a", ".mp4")) or len(data) > 5_000_000:
        raise HTTPException(422, "Upload a short WAV, MP3, M4A or MP4 under 5 MB.")
    if source == target:
        raise HTTPException(422, "Choose two different languages.")
    media = io.BytesIO(data)
    media.name = file.filename
    sarvam = client()
    export_opts = ["video", "audio"] if filename.endswith(".mp4") else ["audio"]
    try:
        job = sarvam.dubbing.create(
            source_language_code=source,
            target_language_codes=[target],
            export_options=export_opts,
            voice_cloning=True,
            num_speakers=1,
            job_name=file.filename,
        )
        sarvam.dubbing.upload(job.data.upload_url, media)
        try:
            sarvam.dubbing.start(job_id=job.data.job_id)
        except ValidationError as e:
            # The API can accept the job yet reply without the job_id the SDK expects.
            if "'task_submitted': True" not in str(e):
                raise
    except Exception as e:  # the SDK raises several error types
        raise HTTPException(502, f"Dubbing could not start: {str(e)[:200]}")
    return {"job_id": job.data.job_id}


@router.get("/{job_id}")
def status(job_id: str):
    sarvam = client()
    try:
        job = sarvam.dubbing.get_live_status(job_id=job_id).data
        if job.status in ("failed", "deleted"):
            return {"status": "failed", "detail": job.error_message or f"Dubbing {job.status}."}
        exports = sarvam.dubbing.get_export_status(job_id=job_id, limit=100).data.exports or []
    except Exception as e:
        raise HTTPException(502, f"Could not check the dub: {str(e)[:200]}")

    for item in exports:
        if item.status == "completed" and item.export_type not in ("srt", "vtt") and item.download_url:
            return {"status": "completed", "url": item.download_url, "export_type": item.export_type}

    # Check live-status export metadata if export_status hasn't caught up yet.
    live_exports = []
    if getattr(job, "export", None):
        live_exports.append(job.export)
    if getattr(job, "exports", None):
        live_exports.extend(job.exports)
    for exp in live_exports:
        url = getattr(exp, "dubbed_video_url", None)
        if getattr(exp, "status", None) == "completed" and url:
            return {"status": "completed", "url": url, "export_type": "video"}

    media_exports = [e for e in exports if e.export_type not in ("srt", "vtt")]
    if media_exports and all(e.status == "failed" for e in media_exports):
        return {"status": "failed", "detail": "Dubbing export failed."}

    # Never report completed without a playable URL; keep polling while export finishes.
    if job.status in ("completed", "partial_failure"):
        return {"status": "exporting", "progress": job.progress or 95}

    return {"status": job.status, "progress": job.progress}
