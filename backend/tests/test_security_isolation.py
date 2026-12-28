from datetime import datetime, timedelta, timezone
import importlib

from fastapi.testclient import TestClient

from app import main as app_main
from app.db import run
from app.main import app
from app.routes import tasks
from app.schemas.goal import ChatAction, ChatReplyOut
from app.security import hash_session_token, rate_limiter, sign_guest_id
from app.services import sarvam


def _client(tmp_path, monkeypatch):
    rate_limiter.reset()
    monkeypatch.setattr(tasks, "DB", tmp_path / "sec.db")
    return TestClient(app)


def test_production_requires_dedicated_guest_secret_not_sarvam_key(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)
    monkeypatch.setenv("RENDER", "true")
    monkeypatch.setenv("SARVAM_API_KEY", "sarvam_key_must_never_be_used_for_hmac")
    monkeypatch.delenv("MUDICHIDU_GUEST_SECRET", raising=False)
    monkeypatch.delenv("SESSION_SECRET", raising=False)

    res = client.post("/api/auth/guest")
    assert res.status_code == 500
    assert "MUDICHIDU_GUEST_SECRET" in res.json()["detail"]

    # Too-short secret in production is also rejected
    monkeypatch.setenv("MUDICHIDU_GUEST_SECRET", "short")
    assert client.post("/api/auth/guest").status_code == 500

    # Dedicated strong secret succeeds
    monkeypatch.setenv("MUDICHIDU_GUEST_SECRET", "strong-production-guest-signing-secret-32c")
    ok = client.post("/api/auth/guest")
    assert ok.status_code == 200
    assert ok.json()["visitor_id"].startswith("g_")


def test_missing_ids_assign_unique_isolated_workspaces_across_all_resources(tmp_path, monkeypatch):
    monkeypatch.setattr(tasks, "DB", tmp_path / "iso.db")
    rate_limiter.reset()

    client_a = TestClient(app)
    client_b = TestClient(app)

    async def fake_chat(context_text, user_message, language="English"):
        return ChatReplyOut(reply="Saved.", actions=[ChatAction(type="create_task", title="Chat private task")])

    monkeypatch.setattr(sarvam, "chat_assistant", fake_chat)

    # Guest A creates data across tasks (with reminder), goals, memory, schedule, chat, settings
    r_task = client_a.post(
        "/api/tasks",
        json={"title": "A secret task", "remind_at": "2026-12-30T10:00:00+05:30"},
    )
    assert r_task.status_code == 201
    aid = r_task.headers.get("X-Visitor-Id")
    atok = r_task.headers.get("X-Guest-Token")
    assert aid and aid.startswith("g_") and atok and "." in atok

    assert client_a.post("/api/goals-manage", json={"title": "A private goal"}).status_code == 201
    assert client_a.post("/api/memory", json={"kind": "note", "title": "A rule", "content": "Only A"}).status_code == 201
    assert client_a.post(
        "/api/schedule",
        json={"title": "A block", "block_date": "2026-12-29", "start_time": "09:00", "end_time": "10:00"},
    ).status_code == 201
    assert client_a.patch("/api/settings", json={"display_name": "Guest Alice"}).status_code == 200
    assert client_a.post("/api/chat", json={"message": "Add private chat task"}).status_code == 200

    # Guest B (separate browser without cookies/headers) creates or reads -> completely different g_* ID
    rb_tasks = client_b.get("/api/tasks")
    assert rb_tasks.status_code == 200
    bid = rb_tasks.headers.get("X-Visitor-Id")
    assert bid and bid.startswith("g_") and bid != aid

    assert rb_tasks.json() == []
    assert client_b.get("/api/goals-manage").json() == []
    assert client_b.get("/api/memory").json()["items"] == []
    assert client_b.get("/api/schedule").json()["blocks"] == []
    assert client_b.get("/api/chat").json() == []
    assert client_b.get("/api/settings").json()["display_name"] == "Explorer"


def test_guest_impersonation_via_known_v_or_g_id_is_blocked(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)

    # Victim A works under a signed v_ or g_ guest workspace
    victim_v = "v_victim_known_999"
    victim_v_tok = sign_guest_id(victim_v)
    assert client.post(
        "/api/tasks",
        json={"title": "Victim V Secret"},
        headers={"X-Visitor-Id": victim_v, "X-Guest-Token": victim_v_tok},
    ).status_code == 201

    victim_g_boot = client.post("/api/auth/guest").json()
    victim_g = victim_g_boot["visitor_id"]
    victim_g_tok = victim_g_boot["guest_token"]
    assert client.post(
        "/api/tasks",
        json={"title": "Victim G Secret"},
        headers={"X-Visitor-Id": victim_g, "X-Guest-Token": victim_g_tok},
    ).status_code == 201

    # Attacker tries bare X-Visitor-Id (known v_... or g_...) without signed X-Guest-Token -> 403
    attacker = TestClient(app)
    assert attacker.get("/api/tasks", headers={"X-Visitor-Id": victim_v}).status_code == 403
    assert attacker.get("/api/tasks", headers={"X-Visitor-Id": victim_g}).status_code == 403

    # Attacker tries bare cookie mudichidu_visitor=victim_g -> 403
    attacker.cookies.set("mudichidu_visitor", victim_g)
    assert attacker.get("/api/tasks").status_code == 403
    attacker.cookies.clear()

    # Attacker tries forged HMAC signature -> 403
    assert attacker.get(
        "/api/tasks",
        headers={"X-Visitor-Id": victim_g, "X-Guest-Token": f"{victim_g}.{'0' * 64}"},
    ).status_code == 403

    # Attacker tries valid token for Guest C paired with Victim's X-Visitor-Id -> 403
    c_tok = sign_guest_id("g_attacker_own")
    assert attacker.get(
        "/api/tasks",
        headers={"X-Visitor-Id": victim_v, "X-Guest-Token": c_tok},
    ).status_code == 403

    # Invalid / reserved identifiers -> 400 / 403, never 'default'
    assert attacker.get("/api/tasks", headers={"X-Visitor-Id": "a"}).status_code == 400
    assert attacker.get("/api/tasks", headers={"X-Visitor-Id": "bad id!"}).status_code == 400
    assert attacker.get("/api/tasks", headers={"X-Visitor-Id": "default"}).status_code == 400
    assert attacker.get("/api/tasks", headers={"X-Visitor-Id": "u_0123456789abcdef"}).status_code == 403


def test_invalid_or_expired_bearer_never_falls_back_to_guest(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)

    guest = client.post("/api/auth/guest").json()
    guest_headers = {"X-Visitor-Id": guest["visitor_id"], "X-Guest-Token": guest["guest_token"]}
    client.post("/api/tasks", json={"title": "Guest visible task"}, headers=guest_headers)

    # Register real user
    reg = client.post(
        "/api/auth/register",
        json={"name": "Owner", "email": "owner@example.com", "password": "password123"},
    ).json()
    real_tok = reg["token"]

    # Invalid/malformed Authorization alongside VALID guest headers must 401 and never set guest cookies
    for bad_auth in ["Bearer invalid_token", "Basic abc123", "Bearer ", "   "]:
        r = client.get("/api/tasks", headers={"Authorization": bad_auth, **guest_headers})
        assert r.status_code == 401
        assert "X-Guest-Token" not in r.headers

    # Force expiry of real_tok in DB -> must 401, never fall back to guest
    past = (datetime.now(timezone.utc) - timedelta(minutes=5)).isoformat()
    run("update auth_sessions set expires_at=? where token_hash=?", (past, hash_session_token(real_tok)))
    r_exp = client.get("/api/tasks", headers={"Authorization": f"Bearer {real_tok}", **guest_headers})
    assert r_exp.status_code == 401
    assert "X-Guest-Token" not in r_exp.headers

    # Corrupted expires_at also fails closed (401)
    login2 = client.post("/api/auth/login", json={"email": "owner@example.com", "password": "password123"}).json()
    tok2 = login2["token"]
    run("update auth_sessions set expires_at='not-a-date' where token_hash=?", (hash_session_token(tok2),))
    assert client.get("/api/tasks", headers={"Authorization": f"Bearer {tok2}"}).status_code == 401


def test_authenticated_user_ignores_guest_headers_and_cookies(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)

    guest = client.post("/api/auth/guest").json()
    guest_headers = {"X-Visitor-Id": guest["visitor_id"], "X-Guest-Token": guest["guest_token"]}
    client.post("/api/tasks", json={"title": "Only for guest"}, headers=guest_headers)

    reg = client.post(
        "/api/auth/register",
        json={
            "name": "RealUser",
            "email": "real@example.com",
            "password": "password123",
            "claim_guest": False,
        },
    ).json()
    auth_tok = reg["token"]

    # Send BOTH authenticated Bearer token AND guest headers/cookie -> strictly resolves to authenticated workspace
    mixed_client = TestClient(app)
    mixed_client.cookies.set("mudichidu_visitor", guest["guest_token"])
    mixed_headers = {
        "Authorization": f"Bearer {auth_tok}",
        "X-Visitor-Id": guest["visitor_id"],
        "X-Guest-Token": guest["guest_token"],
    }
    assert mixed_client.get("/api/tasks", headers=mixed_headers).json() == []
    assert mixed_client.post("/api/tasks", json={"title": "Only for RealUser"}, headers=mixed_headers).status_code == 201
    assert [t["title"] for t in mixed_client.get("/api/tasks", headers={"Authorization": f"Bearer {auth_tok}"}).json()] == ["Only for RealUser"]
    assert [t["title"] for t in mixed_client.get("/api/tasks", headers=guest_headers).json()] == ["Only for guest"]


def test_guest_bootstrap_rate_limit_reuse_and_login_claim_proof(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)

    # First call mints; second call with returned token/cookie reuses without burning quota
    b1 = client.post("/api/auth/guest")
    assert b1.status_code == 200 and b1.json()["reused"] is False
    b2 = client.post("/api/auth/guest")
    assert b2.status_code == 200 and b2.json()["reused"] is True
    assert b2.json()["visitor_id"] == b1.json()["visitor_id"]

    # Fresh clients without cookies/tokens hitting /api/auth/guest from same IP hit 429 limit (20)
    rate_limiter.reset()
    for _ in range(20):
        c = TestClient(app)
        assert c.post("/api/auth/guest").status_code == 200
    c_over = TestClient(app)
    r_over = c_over.post("/api/auth/guest")
    assert r_over.status_code == 429
    assert "Retry-After" in r_over.headers

    # Login merge_guest also requires valid signed guest_token proof
    rate_limiter.reset()
    g_src = TestClient(app)
    gb = g_src.post("/api/auth/guest").json()
    g_hdr = {"X-Visitor-Id": gb["visitor_id"], "X-Guest-Token": gb["guest_token"]}
    g_src.post("/api/tasks", json={"title": "Guest signed task"}, headers=g_hdr)

    TestClient(app).post(
        "/api/auth/register",
        json={"name": "Existing", "email": "existing@example.com", "password": "password123"},
    )
    # Login claiming guest_visitor_id without guest_token fails to migrate
    l_no_proof = TestClient(app).post(
        "/api/auth/login",
        json={"email": "existing@example.com", "password": "password123", "guest_visitor_id": gb["visitor_id"], "merge_guest": True},
    )
    assert l_no_proof.status_code == 200 and l_no_proof.json()["migrated_from_guest"] is False

    # Login with tampered guest_token fails cleanly (403)
    l_bad_tok = TestClient(app).post(
        "/api/auth/login",
        json={"email": "existing@example.com", "password": "password123", "guest_token": f"{gb['visitor_id']}.{'a'*64}", "merge_guest": True},
    )
    assert l_bad_tok.status_code == 403


def test_proxy_https_cookie_attributes_and_vercel_cors(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)

    # Behind Render HTTPS proxy -> Secure + HttpOnly + SameSite=None
    r_https = client.post("/api/auth/guest", headers={"X-Forwarded-Proto": "https"})
    assert r_https.status_code == 200
    cookie_hdr = r_https.headers.get("set-cookie", "").lower()
    assert "httponly" in cookie_hdr
    assert "secure" in cookie_hdr
    assert "samesite=none" in cookie_hdr

    # Local HTTP -> HttpOnly + SameSite=Lax, no Secure
    r_http = TestClient(app).post("/api/auth/guest")
    cookie_http = r_http.headers.get("set-cookie", "").lower()
    assert "httponly" in cookie_http
    assert "samesite=lax" in cookie_http
    assert "secure" not in cookie_http

    # CORS exposes X-Guest-Token & allows credentials for explicit Vercel origin
    monkeypatch.setenv("ALLOWED_ORIGINS", "https://muduchidu.vercel.app")
    reloaded = importlib.reload(app_main)
    try:
        cors_client = TestClient(reloaded.app)
        preflight = cors_client.options(
            "/api/tasks",
            headers={
                "Origin": "https://muduchidu.vercel.app",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "authorization,x-guest-token,x-visitor-id,content-type",
            },
        )
        assert preflight.status_code in (200, 204)
        assert preflight.headers.get("access-control-allow-origin") == "https://muduchidu.vercel.app"
        assert preflight.headers.get("access-control-allow-credentials") == "true"
        r_cors = cors_client.post(
            "/api/auth/guest",
            headers={"Origin": "https://muduchidu.vercel.app", "X-Forwarded-Proto": "https"},
        )
        assert "X-Guest-Token" in r_cors.headers.get("access-control-expose-headers", "")
    finally:
        monkeypatch.delenv("ALLOWED_ORIGINS", raising=False)
        importlib.reload(app_main)
