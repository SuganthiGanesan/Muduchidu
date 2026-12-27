"""Visitor isolation and API rate limiting helpers."""
from collections import defaultdict, deque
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


def get_visitor_id(request: Request) -> str:
    """Resolve and validate the caller's visitor identifier for data isolation."""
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
    path = request.url.path
    if path.startswith("/api/"):
        visitor = (request.headers.get("x-visitor-id") or "").strip()
        client_host = request.client.host if request.client else "local"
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
