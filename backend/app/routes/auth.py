"""User authentication, persistent session tokens, and profile endpoints."""
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import re
import secrets

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from app.db import insert, run
from app.security import (
    GUEST_COOKIE_NAME,
    VISITOR_RE,
    client_ip,
    extract_verified_guest,
    hash_session_token,
    mint_guest_session,
    rate_limiter,
    resolve_authenticated_user,
    verify_guest_token,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
SESSION_TTL_DAYS = 30

USER_SCOPED_TABLES = (
    "tasks",
    "sessions",
    "goals",
    "milestones",
    "recovery_attempts",
    "memory_items",
    "schedule_blocks",
    "email_drafts",
    "chat_messages",
)


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _hash_password(password: str, salt_hex: str) -> str:
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=bytes.fromhex(salt_hex),
        n=16384,
        r=8,
        p=1,
    )
    return derived.hex()


def _verify_password(password: str, salt_hex: str, expected_hash: str) -> bool:
    actual_hash = _hash_password(password, salt_hex)
    return hmac.compare_digest(actual_hash, expected_hash)


def _public_user(row: dict) -> dict:
    return {
        "id": row["id"],
        "email": row["email"],
        "name": row["name"],
        "visitor_id": row["visitor_id"],
        "preferred_language": row.get("preferred_language") or "English",
        "created_at": row.get("created_at") or "",
        "last_login_at": row.get("last_login_at") or "",
    }


def _create_session(user_id: int) -> tuple[str, str]:
    now = _now_utc()
    token = secrets.token_urlsafe(32)
    token_hash = hash_session_token(token)
    expires_at = (now + timedelta(days=SESSION_TTL_DAYS)).isoformat()
    run(
        "insert into auth_sessions (token_hash, user_id, expires_at, created_at) values (?, ?, ?, ?)",
        (token_hash, user_id, expires_at, now.isoformat()),
    )
    return token, expires_at


def _migrate_guest_workspace(guest_visitor_id: str | None, target_visitor_id: str) -> bool:
    """Move non-default, unowned guest data into the signed-in user's workspace."""
    if not guest_visitor_id:
        return False
    guest_id = guest_visitor_id.strip()
    if (
        not guest_id
        or guest_id == "default"
        or guest_id == target_visitor_id
        or guest_id.startswith("u_")
        or not VISITOR_RE.match(guest_id)
    ):
        return False
    existing_user, _ = run("select id from users where visitor_id=?", (guest_id,))
    if existing_user:
        return False

    moved = False
    for table in USER_SCOPED_TABLES:
        existing, _ = run(f"select count(*) as c from {table} where visitor_id=?", (guest_id,))
        if existing and existing[0]["c"] > 0:
            run(
                f"update {table} set visitor_id=? where visitor_id=?",
                (target_visitor_id, guest_id),
            )
            moved = True
    return moved


def _ensure_user_settings(visitor_id: str, name: str, preferred_language: str) -> None:
    now = _now_utc().isoformat()
    existing, _ = run("select visitor_id from user_settings where visitor_id=?", (visitor_id,))
    if existing:
        run(
            "update user_settings set display_name=?, preferred_language=?, updated_at=? where visitor_id=?",
            (name, preferred_language, now, visitor_id),
        )
    else:
        run(
            """insert into user_settings
               (visitor_id, display_name, preferred_language, updated_at)
               values (?, ?, ?, ?)""",
            (visitor_id, name, preferred_language, now),
        )


class RegisterIn(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=6, max_length=128)
    preferred_language: str = Field(default="English", max_length=40)
    guest_visitor_id: str | None = Field(default=None, max_length=64)
    guest_token: str | None = Field(default=None, max_length=256)
    claim_guest: bool = True


class LoginIn(BaseModel):
    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=1, max_length=128)
    guest_visitor_id: str | None = Field(default=None, max_length=64)
    guest_token: str | None = Field(default=None, max_length=256)
    merge_guest: bool = False


class ProfileUpdateIn(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    preferred_language: str | None = Field(default=None, min_length=1, max_length=40)


def _verified_guest_id_for_migration(
    request: Request,
    body_guest_token: str | None,
    body_guest_visitor_id: str | None,
) -> str | None:
    """Verify signed guest token ownership before migrating any guest workspace data."""
    candidate = (
        (body_guest_token or "").strip()
        or (request.headers.get("x-guest-token") or "").strip()
        or (request.cookies.get(GUEST_COOKIE_NAME) or "").strip()
    )
    if not candidate:
        return None
    verified_id = verify_guest_token(candidate)
    if not verified_id:
        raise HTTPException(403, "Invalid guest session token for workspace migration.")
    claimed_id = (body_guest_visitor_id or "").strip()
    if claimed_id and claimed_id != verified_id:
        raise HTTPException(403, "Guest visitor identifier does not match signed guest token.")
    return verified_id


@router.post("/guest")
def bootstrap_guest(request: Request):
    """Issue or reuse a server-signed guest workspace identity & cookie."""
    if "authorization" in request.headers:
        resolve_authenticated_user(request, required=True)
        raise HTTPException(400, "Authenticated users do not require a guest workspace.")

    existing_vid, existing_tok = extract_verified_guest(request, enforce_on_invalid=True)
    if existing_vid and existing_tok:
        request.state.issued_guest_id = existing_vid
        request.state.issued_guest_token = existing_tok
        return {"visitor_id": existing_vid, "guest_token": existing_tok, "reused": True}

    allowed, retry_after = rate_limiter.check_guest_bootstrap(client_ip(request))
    if not allowed:
        raise HTTPException(
            429,
            f"Too many new guest sessions created. Try again in {retry_after}s.",
            headers={"Retry-After": str(retry_after)},
        )

    vid, token = mint_guest_session()
    request.state.issued_guest_id = vid
    request.state.issued_guest_token = token
    return {"visitor_id": vid, "guest_token": token, "reused": False}


@router.post("/register")
def register(body: RegisterIn, request: Request):
    name = body.name.strip()
    if not name:
        raise HTTPException(400, "Name cannot be empty.")
    email = body.email.strip().lower()
    if not EMAIL_RE.match(email):
        raise HTTPException(400, "Please enter a valid email address.")
    if len(body.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters.")
    existing_email, _ = run("select id from users where email=?", (email,))
    if existing_email:
        raise HTTPException(409, "An account with this email already exists. Please sign in.")

    preferred_language = (body.preferred_language or "English").strip() or "English"
    salt = secrets.token_hex(16)
    password_hash = _hash_password(body.password, salt)
    visitor_id = f"u_{secrets.token_hex(10)}"
    now = _now_utc().isoformat()

    user_id = insert(
        """insert into users
           (email, name, password_hash, salt, visitor_id, preferred_language, created_at, last_login_at)
           values (?, ?, ?, ?, ?, ?, ?, ?)""",
        (email, name, password_hash, salt, visitor_id, preferred_language, now, now),
    )

    guest_id = _verified_guest_id_for_migration(request, body.guest_token, body.guest_visitor_id)
    migrated = _migrate_guest_workspace(guest_id, visitor_id) if (body.claim_guest and guest_id) else False
    _ensure_user_settings(visitor_id, name, preferred_language)

    token, expires_at = _create_session(user_id)
    user_rows, _ = run("select * from users where id=?", (user_id,))
    return {
        "token": token,
        "expires_at": expires_at,
        "migrated_from_guest": migrated,
        "user": _public_user(user_rows[0]),
    }


@router.post("/login")
def login(body: LoginIn, request: Request):
    email = body.email.strip().lower()
    rows, _ = run("select * from users where email=?", (email,))
    if not rows:
        raise HTTPException(401, "Invalid email or password.")
    user = rows[0]
    if not _verify_password(body.password, user["salt"], user["password_hash"]):
        raise HTTPException(401, "Invalid email or password.")

    now = _now_utc().isoformat()
    run("update users set last_login_at=? where id=?", (now, user["id"]))

    migrated = False
    if body.merge_guest:
        guest_id = _verified_guest_id_for_migration(request, body.guest_token, body.guest_visitor_id)
        if guest_id:
            migrated = _migrate_guest_workspace(guest_id, user["visitor_id"])

    token, expires_at = _create_session(user["id"])
    refreshed, _ = run("select * from users where id=?", (user["id"],))
    return {
        "token": token,
        "expires_at": expires_at,
        "migrated_from_guest": migrated,
        "user": _public_user(refreshed[0]),
    }


@router.get("/me")
def get_me(request: Request):
    user = resolve_authenticated_user(request, required=True)
    return {"authenticated": True, "user": _public_user(user)}


@router.post("/logout")
def logout(request: Request):
    user = resolve_authenticated_user(request, required=False)
    if user and user.get("token_hash"):
        run("delete from auth_sessions where token_hash=?", (user["token_hash"],))
    return {"ok": True}


@router.patch("/profile")
def update_profile(body: ProfileUpdateIn, request: Request):
    user = resolve_authenticated_user(request, required=True)
    name = body.name.strip() if body.name is not None else user["name"]
    if not name:
        raise HTTPException(400, "Name cannot be empty.")
    lang = (
        body.preferred_language.strip()
        if body.preferred_language is not None
        else user["preferred_language"]
    )
    if not lang:
        lang = "English"

    run(
        "update users set name=?, preferred_language=? where id=?",
        (name, lang, user["id"]),
    )
    _ensure_user_settings(user["visitor_id"], name, lang)
    refreshed, _ = run("select * from users where id=?", (user["id"],))
    return {"user": _public_user(refreshed[0])}
