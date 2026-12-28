from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator

from app import db
from app.routes.tasks import run
from app.routes.voice import DEFAULT_V4_SPEAKER, LEGACY_SPEAKER_MAP, V4_SPEAKERS, resolve_bulbul_speaker
from app.schemas.goal import Language
from app.security import get_visitor_id

router = APIRouter(prefix="/api/settings")
ALLOWED_SPEAKERS = set(V4_SPEAKERS) | set(LEGACY_SPEAKER_MAP)


class SettingsUpdate(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=80)
    preferred_language: Language | None = None
    voice_auto_speak: bool | None = None
    voice_speaker: str | None = None
    browser_notifications: bool | None = None
    memory_enabled: bool | None = None
    theme_variant: Literal["warm-ivory", "soft-sand", "linen-cream", "navy-amber", "midnight-slate", "deep-obsidian"] | None = None

    @field_validator("voice_speaker")
    @classmethod
    def validate_voice_speaker(cls, v: str | None) -> str | None:
        if v is None:
            return None
        clean = v.strip()
        if clean not in ALLOWED_SPEAKERS:
            raise ValueError(f"Unsupported speaker '{v}'.")
        return resolve_bulbul_speaker(clean)


def _get_or_create_settings(visitor_id: str) -> dict:
    rows, _ = run("select * from user_settings where visitor_id = ?", (visitor_id,))
    if not rows:
        now = db.utc_now()
        run(
            """insert into user_settings
               (visitor_id, display_name, preferred_language, voice_auto_speak, voice_speaker, browser_notifications, memory_enabled, theme_variant, updated_at)
               values (?, 'Explorer', 'English', 0, ?, 1, 1, 'warm-ivory', ?)""",
            (visitor_id, DEFAULT_V4_SPEAKER, now),
        )
        rows, _ = run("select * from user_settings where visitor_id = ?", (visitor_id,))
    row = rows[0]
    row["voice_speaker"] = resolve_bulbul_speaker(row.get("voice_speaker"))
    row["voice_auto_speak"] = bool(row["voice_auto_speak"])
    row["browser_notifications"] = bool(row["browser_notifications"])
    row["memory_enabled"] = bool(row["memory_enabled"])
    return row


@router.get("")
def get_settings(visitor_id: str = Depends(get_visitor_id)):
    return _get_or_create_settings(visitor_id)


@router.patch("")
def update_settings(payload: SettingsUpdate, visitor_id: str = Depends(get_visitor_id)):
    _get_or_create_settings(visitor_id)
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(422, "Nothing valid to update.")
    for bool_col in ("voice_auto_speak", "browser_notifications", "memory_enabled"):
        if bool_col in data:
            data[bool_col] = 1 if data[bool_col] else 0
    data["updated_at"] = db.utc_now()
    cols = ", ".join(f"{k} = ?" for k in data)
    run(
        f"update user_settings set {cols} where visitor_id = ?",
        (*data.values(), visitor_id),
    )
    return _get_or_create_settings(visitor_id)


@router.get("/export")
def export_data(visitor_id: str = Depends(get_visitor_id)):
    return {
        "visitor_id": visitor_id,
        "exported_at": db.utc_now(),
        "settings": _get_or_create_settings(visitor_id),
        "goals": run("select * from goals where visitor_id = ?", (visitor_id,))[0],
        "milestones": run("select * from milestones where visitor_id = ?", (visitor_id,))[0],
        "tasks": run("select * from tasks where visitor_id = ?", (visitor_id,))[0],
        "sessions": run("select * from sessions where visitor_id = ?", (visitor_id,))[0],
        "recovery_attempts": run("select * from recovery_attempts where visitor_id = ?", (visitor_id,))[0],
        "memory_items": run("select * from memory_items where visitor_id = ?", (visitor_id,))[0],
        "schedule_blocks": run("select * from schedule_blocks where visitor_id = ?", (visitor_id,))[0],
        "email_drafts": run("select * from email_drafts where visitor_id = ?", (visitor_id,))[0],
        "chat_messages": run("select * from chat_messages where visitor_id = ?", (visitor_id,))[0],
    }


@router.delete("/data")
def clear_data(
    scope: Literal["history", "memory", "all"] = Query(default="history"),
    visitor_id: str = Depends(get_visitor_id),
):
    if scope in ("history", "all"):
        run("delete from sessions where visitor_id = ?", (visitor_id,))
    if scope in ("memory", "all"):
        run("delete from memory_items where visitor_id = ?", (visitor_id,))
    if scope == "all":
        for table in ("milestones", "goals", "recovery_attempts", "schedule_blocks", "email_drafts", "chat_messages", "tasks"):
            run(f"delete from {table} where visitor_id = ?", (visitor_id,))
    return {"ok": True, "scope": scope}
