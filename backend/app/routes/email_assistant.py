from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app import db
from app.routes.tasks import run
from app.schemas.goal import Language
from app.security import get_visitor_id
from app.services import sarvam

router = APIRouter(prefix="/api/email")


class EmailRequest(BaseModel):
    prompt: str = Field(min_length=5, max_length=3000)
    recipient_context: str = Field(default="", max_length=500)
    tone: Literal["Professional", "Warm", "Concise", "Follow-up", "Apologetic"] = "Professional"
    language: Language = "English"
    task_id: int | None = None


class EmailDraftPatch(BaseModel):
    subject: str | None = Field(default=None, min_length=1, max_length=300)
    body: str | None = Field(default=None, min_length=1, max_length=10000)
    status: Literal["Draft", "Approved"] | None = None


@router.get("/drafts")
def list_drafts(visitor_id: str = Depends(get_visitor_id)):
    rows, _ = run(
        "select * from email_drafts where visitor_id = ? order by id desc limit 30",
        (visitor_id,),
    )
    return rows


@router.post("/draft", status_code=201)
async def create_email_draft(payload: EmailRequest, visitor_id: str = Depends(get_visitor_id)):
    try:
        out = await sarvam.draft_email(
            payload.prompt,
            payload.recipient_context,
            payload.tone,
            payload.language,
        )
    except sarvam.SarvamError as e:
        raise HTTPException(e.status, str(e))

    now = db.utc_now()
    did = db.insert(
        """insert into email_drafts (visitor_id, task_id, prompt, recipient_context, tone, subject, body, language, status, created_at)
           values (?, ?, ?, ?, ?, ?, ?, ?, 'Draft', ?)""",
        (
            visitor_id,
            payload.task_id,
            payload.prompt,
            payload.recipient_context,
            payload.tone,
            out.subject,
            out.body,
            payload.language,
            now,
        ),
    )
    return {
        "id": did,
        "subject": out.subject,
        "body": out.body,
        "follow_up_tip": out.follow_up_tip,
        "status": "Draft",
        "language": payload.language,
        "created_at": now,
    }


@router.patch("/drafts/{draft_id}")
def update_draft(draft_id: int, payload: EmailDraftPatch, visitor_id: str = Depends(get_visitor_id)):
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(422, "Nothing valid to update.")
    cols = ", ".join(f"{k} = ?" for k in data)
    _, count = run(
        f"update email_drafts set {cols} where id = ? and visitor_id = ?",
        (*data.values(), draft_id, visitor_id),
    )
    if not count:
        raise HTTPException(404, "Draft not found.")
    return {"ok": True}


@router.delete("/drafts/{draft_id}")
def delete_draft(draft_id: int, visitor_id: str = Depends(get_visitor_id)):
    run("delete from email_drafts where id = ? and visitor_id = ?", (draft_id, visitor_id))
    return {"ok": True}
