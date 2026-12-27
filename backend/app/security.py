"""Visitor isolation, authentication resolution, and API rate limiting helpers."""
from collections import defaultdict, deque
from datetime import datetime, timezone
import hashlib
import re
import time

from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse

VISITOR_RE = re.compile(r"^[a-zA-Z0-9_-]{3,64}$")

AI_PREFIXES = (
    "/api/goals/analyze",
    "/api/goals/resolve",
    "/api/voice/",
    "/api/rescue/",
    "/api/email/draft",
    "/api/dashboard/recommendation",
    "/api/schedule/recommend",
    "/api/review",
    "/api/dub",
    "/api/document/",
    "/api/sarvam/",
    "/api/chat",
)


def hash_session_token(token: str) -> str:
    """Return the SHA-256 hex digest of a session bearer token."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def resolve_authenticated_user(request: Request, required: bool = False) -> dict | None:
    """Resolve an authenticated user from the Authorization Bearer token."""
    auth_header = (request.headers.get("authorization") or "").strip()
    if not auth_header:
        if required:
            raise HTTPException(401, "Authentication required.")
        return None
    if not auth_header.lower().startswith("bearer "):
        raise HTTPException(401, "Invalid authorization header.")
    token = auth_header[7:].strip()
    if not token:
        raise HTTPException(401, "Missing bearer token.")

    from app.db import run

    token_hash = hash_session_token(token)
    rows, _ = run(
        """select u.id, u.email, u.name, u.visitor_id, u.preferred_language,
                  u.created_at, u.last_login_at, s.expires_at
           from auth_sessions s
           join users u on u.id = s.user_id
           where s.token_hash = ?""",
        (token_hash,),
    )
    if not rows:
        raise HTTPException(401, "Session expired or invalid. Please sign in again.")

    row = dict(rows[0])
    expires_raw = row.pop("expires_at", "")
    if expires_raw:
        try:
            expires_dt = datetime.fromisoformat(expires_raw)
            if expires_dt.tzinfo is None:
                expires_dt = expires_dt.replace(tzinfo=timezone.utc)
            if expires_dt <= datetime.now(timezone.utc):
                run("delete from auth_sessions where token_hash=?", (token_hash,))
                raise HTTPException(401, "Session expired. Please sign in again.")
        except ValueError:
            pass
    row["token_hash"] = token_hash
    return row


def get_visitor_id(request: Request) -> str:
    """Resolve and validate the caller's visitor identifier for data isolation."""
    if request.headers.get("authorization"):
        user = resolve_authenticated_user(request, required=True)
        return user["visitor_id"]
    raw = (request.headers.get("x-visitor-id") or request.cookies.get("mudichidu_visitor") or "").strip()
    if not raw:
        return "default"
    if not VISITOR_RE.match(raw):
        raise HTTPException(400, "Invalid visitor identifier.")
    return raw


class SlidingWindowLimiter:
    """In-memory per-visitor/IP sliding-window rate limiter."""

    def __init__(self, ai_limit: int = 45, general_limit: int = 240, window_seconds: int = 60):
        self.ai_limit = ai_limit
        self.general_limit = general_limit
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def reset(self) -> None:
        self._hits.clear()

    def _is_ai_path(self, path: str) -> bool:
        if path.startswith(AI_PREFIXES):
            return True
        return (
            path.startswith("/api/tasks/") and (path.endswith("/stuck") or path.endswith("/recover"))
        ) or (
            path.startswith("/api/goals-manage/") and path.endswith("/generate-plan")
        )

    def check(self, key: str, path: str) -> tuple[bool, int]:
        now = time.monotonic()
        is_ai = self._is_ai_path(path)
        limit = self.ai_limit if is_ai else self.general_limit
        bucket = f"{key}:{'ai' if is_ai else 'gen'}"
        q = self._hits[bucket]
        cutoff = now - self.window_seconds
        while q and q[0] < cutoff:
            q.popleft()
        if len(q) >= limit:
            retry_after = max(1, int(self.window_seconds - (now - q[0])))
            return False, retry_after
        q.append(now)
        return True, 0


rate_limiter = SlidingWindowLimiter()


async def rate_limit_middleware(request: Request, call_next):
    """Apply rate limiting to /api/* endpoints."""
    if request.method == "OPTIONS":
        return await call_next(request)
    path = request.url.path
    if path.startswith("/api/"):
        visitor = (request.headers.get("x-visitor-id") or "").strip()
        forwarded = (request.headers.get("x-forwarded-for") or "").split(",")[0].strip()
        client_host = forwarded or (request.client.host if request.client else "local")
        key = visitor if visitor and VISITOR_RE.match(visitor) else client_host
        allowed, retry_after = rate_limiter.check(key, path)
        # A visitor ID can be faked, so AI calls are also capped per network address.
        if allowed and rate_limiter._is_ai_path(path) and key != client_host:
            allowed, retry_after = rate_limiter.check(f"ip:{client_host}", path)
        if not allowed:
            return JSONResponse(
                status_code=429,
                content={"detail": f"Rate limit reached. Try again in {retry_after}s."},
                headers={"Retry-After": str(retry_after)},
            )
    return await call_next(request)
