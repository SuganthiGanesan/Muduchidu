"""Visitor isolation, cryptographic guest sessions, auth resolution, and rate limiting."""
from collections import defaultdict, deque
from datetime import datetime, timezone
import hashlib
import hmac
import os
import re
import secrets
import time

from fastapi import HTTPException, Request
from fastapi.responses import JSONResponse

VISITOR_RE = re.compile(r"^[a-zA-Z0-9_-]{3,64}$")
GUEST_COOKIE_NAME = "mudichidu_visitor"
GUEST_COOKIE_MAX_AGE = 30 * 24 * 3600

# Process-local random signing key used ONLY outside production when no env secret is set.
_DEV_EPHEMERAL_SECRET = secrets.token_bytes(32)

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


def is_production_env() -> bool:
    """Return True when running in a deployed production environment such as Render."""
    return bool(
        os.getenv("RENDER")
        or os.getenv("RENDER_EXTERNAL_URL")
        or os.getenv("MUDICHIDU_ENV", "").strip().lower() == "production"
        or os.getenv("ENVIRONMENT", "").strip().lower() == "production"
    )


def _guest_signing_key() -> bytes:
    """Resolve the HMAC signing key exclusively from MUDICHIDU_GUEST_SECRET or SESSION_SECRET."""
    raw = (os.getenv("MUDICHIDU_GUEST_SECRET") or os.getenv("SESSION_SECRET") or "").strip()
    if raw:
        if is_production_env() and len(raw) < 16:
            raise HTTPException(500, "Server guest signing secret is too weak.")
        return hashlib.sha256(raw.encode("utf-8")).digest()
    if is_production_env():
        raise HTTPException(
            500,
            "Server guest signing secret is not configured (set MUDICHIDU_GUEST_SECRET or SESSION_SECRET).",
        )
    return _DEV_EPHEMERAL_SECRET


def is_reserved_guest_id(visitor_id: str) -> bool:
    """Reject shared 'default' and authenticated 'u_*' namespaces for guest workspaces."""
    low = visitor_id.lower()
    return low == "default" or low.startswith("u_")


def sign_guest_id(visitor_id: str) -> str:
    """Create an HMAC-SHA256 signed guest session token for a valid guest visitor ID."""
    clean = (visitor_id or "").strip()
    if not VISITOR_RE.match(clean) or is_reserved_guest_id(clean):
        raise ValueError("Cannot sign reserved or invalid guest identifier.")
    sig = hmac.new(_guest_signing_key(), clean.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{clean}.{sig}"


def verify_guest_token(token: str) -> str | None:
    """Verify an HMAC-signed guest token and return its guest visitor ID, or None."""
    clean = (token or "").strip()
    visitor_id, dot, sig = clean.partition(".")
    if dot != "." or len(sig) != 64:
        return None
    if not VISITOR_RE.match(visitor_id) or is_reserved_guest_id(visitor_id):
        return None
    try:
        key = _guest_signing_key()
    except HTTPException:
        raise
    expected = hmac.new(key, visitor_id.encode("utf-8"), hashlib.sha256).hexdigest()
    if hmac.compare_digest(sig.lower(), expected):
        return visitor_id
    return None


def mint_guest_session() -> tuple[str, str]:
    """Generate a unique unguessable guest workspace ID and its signed token."""
    vid = f"g_{secrets.token_hex(12)}"
    return vid, sign_guest_id(vid)


def is_https_request(request: Request) -> bool:
    """Detect HTTPS accurately both directly and behind TLS-terminating proxies like Render."""
    forwarded = (request.headers.get("x-forwarded-proto") or "").split(",")[0].strip().lower()
    if forwarded:
        return forwarded == "https"
    return (request.url.scheme or "").lower() == "https"


def client_ip(request: Request) -> str:
    """Resolve client IP honouring reverse-proxy forwarding headers."""
    forwarded = (request.headers.get("x-forwarded-for") or "").split(",")[0].strip()
    return forwarded or (request.client.host if request.client else "local")


def hash_session_token(token: str) -> str:
    """Return the SHA-256 hex digest of a session bearer token."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def resolve_authenticated_user(request: Request, required: bool = False) -> dict | None:
    """Resolve an authenticated user from the Authorization Bearer token (fail-closed)."""
    has_auth = "authorization" in request.headers
    auth_header = (request.headers.get("authorization") or "").strip()
    if not has_auth or not auth_header:
        if has_auth or required:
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
                  u.email_verified, u.created_at, u.last_login_at, s.expires_at
           from auth_sessions s
           join users u on u.id = s.user_id
           where s.token_hash = ?""",
        (token_hash,),
    )
    if not rows:
        raise HTTPException(401, "Session expired or invalid. Please sign in again.")

    row = dict(rows[0])
    expires_raw = (row.pop("expires_at", "") or "").strip()
    if not expires_raw:
        run("delete from auth_sessions where token_hash=?", (token_hash,))
        raise HTTPException(401, "Session invalid. Please sign in again.")
    try:
        expires_dt = datetime.fromisoformat(expires_raw)
        if expires_dt.tzinfo is None:
            expires_dt = expires_dt.replace(tzinfo=timezone.utc)
    except ValueError:
        run("delete from auth_sessions where token_hash=?", (token_hash,))
        raise HTTPException(401, "Session invalid. Please sign in again.")

    if expires_dt <= datetime.now(timezone.utc):
        run("delete from auth_sessions where token_hash=?", (token_hash,))
        raise HTTPException(401, "Session expired. Please sign in again.")

    row["token_hash"] = token_hash
    return row


def extract_verified_guest(request: Request, enforce_on_invalid: bool = True) -> tuple[str | None, str | None]:
    """Extract and verify guest (visitor_id, token) from X-Guest-Token or mudichidu_visitor cookie."""
    header_vid = (request.headers.get("x-visitor-id") or "").strip()
    header_token = (request.headers.get("x-guest-token") or "").strip()
    cookie_token = (request.cookies.get(GUEST_COOKIE_NAME) or "").strip()

    if header_vid:
        if not VISITOR_RE.match(header_vid) or header_vid.lower() == "default":
            if enforce_on_invalid:
                raise HTTPException(400, "Invalid visitor identifier.")
            return None, None
        if header_vid.lower().startswith("u_"):
            if enforce_on_invalid:
                raise HTTPException(403, "Authenticated user workspace requires valid Bearer authentication.")
            return None, None

    for candidate in (header_token, cookie_token):
        if not candidate:
            continue
        vid = verify_guest_token(candidate)
        if not vid:
            if enforce_on_invalid:
                raise HTTPException(403, "Invalid or tampered guest session token.")
            return None, None
        if header_vid and header_vid != vid:
            if enforce_on_invalid:
                raise HTTPException(403, "Visitor identifier does not match guest session token.")
            return None, None
        return vid, candidate

    if header_vid:
        if enforce_on_invalid:
            raise HTTPException(403, "Signed guest session token required.")
        return None, None

    return None, None


def get_visitor_id(request: Request) -> str:
    """Resolve and strictly isolate the caller's workspace identifier."""
    cached = getattr(request.state, "resolved_visitor_id", None)
    if cached:
        return cached

    # Authenticated requests ALWAYS resolve from Bearer token; never fall back to guest headers/cookies.
    if "authorization" in request.headers:
        user = resolve_authenticated_user(request, required=True)
        request.state.resolved_visitor_id = user["visitor_id"]
        return user["visitor_id"]

    vid, _ = extract_verified_guest(request, enforce_on_invalid=True)
    if vid:
        request.state.resolved_visitor_id = vid
        return vid

    # Headerless & cookieless first request: enforce guest bootstrap quota before minting a new workspace.
    ip = client_ip(request)
    allowed, retry_after = rate_limiter.check_guest_bootstrap(ip)
    if not allowed:
        raise HTTPException(
            429,
            f"Too many new guest sessions created. Try again in {retry_after}s.",
            headers={"Retry-After": str(retry_after)},
        )

    vid, token = mint_guest_session()
    request.state.resolved_visitor_id = vid
    request.state.issued_guest_id = vid
    request.state.issued_guest_token = token
    return vid


class SlidingWindowLimiter:
    """In-memory per-visitor/IP sliding-window rate limiter."""

    def __init__(
        self,
        ai_limit: int = 45,
        general_limit: int = 240,
        guest_limit: int = 20,
        window_seconds: int = 60,
    ):
        self.ai_limit = ai_limit
        self.general_limit = general_limit
        self.guest_limit = guest_limit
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

    def _consume(self, bucket: str, limit: int) -> tuple[bool, int]:
        now = time.monotonic()
        q = self._hits[bucket]
        cutoff = now - self.window_seconds
        while q and q[0] < cutoff:
            q.popleft()
        if len(q) >= limit:
            retry_after = max(1, int(self.window_seconds - (now - q[0])))
            return False, retry_after
        q.append(now)
        return True, 0

    def check_guest_bootstrap(self, ip: str) -> tuple[bool, int]:
        return self._consume(f"guest_boot:{ip}", self.guest_limit)

    def check_email_otp_action(self, scope_key: str) -> tuple[bool, int]:
        return self._consume(f"email_otp:{scope_key}", 10)

    def check(self, key: str, path: str) -> tuple[bool, int]:
        is_ai = self._is_ai_path(path)
        limit = self.ai_limit if is_ai else self.general_limit
        return self._consume(f"{key}:{'ai' if is_ai else 'gen'}", limit)


rate_limiter = SlidingWindowLimiter()


def attach_guest_session_headers(request: Request, response, guest_id: str, guest_token: str) -> None:
    """Attach X-Guest-Token header and proxy-aware HttpOnly guest cookie onto response."""
    secure = is_https_request(request)
    response.headers["X-Guest-Token"] = guest_token
    response.headers["X-Visitor-Id"] = guest_id
    response.set_cookie(
        key=GUEST_COOKIE_NAME,
        value=guest_token,
        max_age=GUEST_COOKIE_MAX_AGE,
        path="/",
        httponly=True,
        secure=secure,
        samesite="none" if secure else "lax",
    )


async def rate_limit_middleware(request: Request, call_next):
    """Apply rate limiting to /api/* endpoints and attach newly minted guest cookies/tokens."""
    if request.method == "OPTIONS":
        return await call_next(request)

    path = request.url.path
    if path.startswith("/api/"):
        ip = client_ip(request)
        key = ip
        auth_hdr = (request.headers.get("authorization") or "").strip()
        if auth_hdr.lower().startswith("bearer ") and auth_hdr[7:].strip():
            key = f"tok:{hash_session_token(auth_hdr[7:].strip())[:16]}"
        else:
            verified_vid, _ = extract_verified_guest(request, enforce_on_invalid=False)
            if verified_vid:
                key = verified_vid

        allowed, retry_after = rate_limiter.check(key, path)
        if allowed and rate_limiter._is_ai_path(path) and key != ip:
            allowed, retry_after = rate_limiter.check(f"ip:{ip}", path)
        if not allowed:
            return JSONResponse(
                status_code=429,
                content={"detail": f"Rate limit reached. Try again in {retry_after}s."},
                headers={"Retry-After": str(retry_after)},
            )

    response = await call_next(request)

    issued_token = getattr(request.state, "issued_guest_token", None)
    issued_id = getattr(request.state, "issued_guest_id", None)
    if issued_token and issued_id and "authorization" not in request.headers and response.status_code < 500:
        attach_guest_session_headers(request, response, issued_id, issued_token)

    return response
