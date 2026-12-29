import re

from fastapi.testclient import TestClient

from app.main import app
from app.routes import auth as auth_route, tasks
from app.security import rate_limiter


def _client(tmp_path, monkeypatch):
    rate_limiter.reset()
    monkeypatch.setattr(tasks, "DB", tmp_path / "auth.db")
    return TestClient(app)


def test_register_login_profile_and_remembered_details(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)

    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Aishwarya",
            "email": "Aish@Example.com",
            "password": "secret123",
            "preferred_language": "Tamil",
        },
    )
    assert reg.status_code == 200
    body = reg.json()
    token1 = body["token"]
    assert body["user"]["email"] == "aish@example.com"
    assert body["user"]["name"] == "Aishwarya"
    assert body["user"]["preferred_language"] == "Tamil"
    assert "password_hash" not in body["user"]
    assert "salt" not in body["user"]

    # Duplicate email blocked
    dup = client.post(
        "/api/auth/register",
        json={
            "name": "Another",
            "email": "aish@example.com",
            "password": "secret123",
        },
    )
    assert dup.status_code == 409

    # /api/auth/me and /api/settings remember user details
    h1 = {"Authorization": f"Bearer {token1}"}
    me = client.get("/api/auth/me", headers=h1)
    assert me.status_code == 200
    assert me.json()["user"]["name"] == "Aishwarya"

    settings = client.get("/api/settings", headers=h1).json()
    assert settings["display_name"] == "Aishwarya"
    assert settings["preferred_language"] == "Tamil"

    # Create a task and update profile
    created = client.post("/api/tasks", json={"title": "Remembered task"}, headers=h1)
    assert created.status_code == 201
    patched = client.patch(
        "/api/auth/profile",
        json={"name": "Aishwarya K", "preferred_language": "Tanglish"},
        headers=h1,
    )
    assert patched.status_code == 200
    assert patched.json()["user"]["name"] == "Aishwarya K"

    # Wrong password fails
    bad = client.post("/api/auth/login", json={"email": "aish@example.com", "password": "wrong"})
    assert bad.status_code == 401

    # Fresh login restores remembered profile & tasks
    login = client.post("/api/auth/login", json={"email": "aish@example.com", "password": "secret123"})
    assert login.status_code == 200
    token2 = login.json()["token"]
    assert login.json()["user"]["name"] == "Aishwarya K"
    assert login.json()["user"]["preferred_language"] == "Tanglish"
    tasks_list = client.get("/api/tasks", headers={"Authorization": f"Bearer {token2}"}).json()
    assert [t["title"] for t in tasks_list] == ["Remembered task"]

    # Logout revokes token2
    out = client.post("/api/auth/logout", headers={"Authorization": f"Bearer {token2}"})
    assert out.status_code == 200
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token2}"}).status_code == 401


def test_bearer_isolation_and_guest_claim(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)

    # Guest bootstraps a cryptographically signed guest session and creates a task
    guest_boot = client.post("/api/auth/guest")
    assert guest_boot.status_code == 200
    guest_data = guest_boot.json()
    guest_vid = guest_data["visitor_id"]
    guest_tok = guest_data["guest_token"]
    guest_headers = {"X-Visitor-Id": guest_vid, "X-Guest-Token": guest_tok}
    assert client.post("/api/tasks", json={"title": "Guest task"}, headers=guest_headers).status_code == 201

    # Separate attacker client attempting to steal guest_vid WITHOUT signed guest_token/cookie gets no migration
    attacker_client = TestClient(app)
    reg_b = attacker_client.post(
        "/api/auth/register",
        json={
            "name": "User B",
            "email": "userb@example.com",
            "password": "password2",
            "guest_visitor_id": guest_vid,
            "claim_guest": True,
        },
    ).json()
    assert reg_b["migrated_from_guest"] is False

    # Real guest client WITH signed guest_token/cookie claims the guest task cleanly
    reg_a = client.post(
        "/api/auth/register",
        json={
            "name": "User A",
            "email": "usera@example.com",
            "password": "password1",
            "guest_visitor_id": guest_vid,
            "guest_token": guest_tok,
            "claim_guest": True,
        },
    ).json()
    assert reg_a["migrated_from_guest"] is True

    ha = {"Authorization": f"Bearer {reg_a['token']}", "X-Visitor-Id": guest_vid, "X-Guest-Token": guest_tok}
    hb = {"Authorization": f"Bearer {reg_b['token']}", "X-Visitor-Id": guest_vid, "X-Guest-Token": guest_tok}

    tasks_a = client.get("/api/tasks", headers=ha).json()
    tasks_b = attacker_client.get("/api/tasks", headers=hb).json()
    assert [t["title"] for t in tasks_a] == ["Guest task"]
    assert tasks_b == []


def test_email_verification_and_forgot_password_reset(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)

    # Without SMTP or RESEND_API_KEY, email-status reports unconfigured and fails safely (503)
    monkeypatch.delenv("RESEND_API_KEY", raising=False)
    monkeypatch.delenv("SMTP_HOST", raising=False)
    monkeypatch.delenv("SMTP_USER", raising=False)
    monkeypatch.delenv("SMTP_PASS", raising=False)
    assert client.get("/api/auth/email-status").json()["email_configured"] is False
    assert client.post("/api/auth/forgot-password", json={"email": "nobody@example.com"}).status_code == 503

    # Configure mock email delivery
    sent_mails = []
    monkeypatch.setenv("RESEND_API_KEY", "re_test_key")

    def fake_send(to_email: str, subject: str, text_body: str):
        sent_mails.append((to_email, subject, text_body))
        return "resend"

    monkeypatch.setattr(auth_route, "send_email", fake_send)
    assert client.get("/api/auth/email-status").json() == {"email_configured": True, "provider": "resend"}

    # Registration automatically sends a 6-digit email verification code when configured
    reg = client.post(
        "/api/auth/register",
        json={"name": "Suganthi", "email": "suganthi@example.com", "password": "oldpassword"},
    ).json()
    old_tok = reg["token"]
    assert reg["verification_sent"] is True
    assert reg["user"]["email_verified"] is False
    assert len(sent_mails) == 1
    verify_code = re.search(r"\b(\d{6})\b", sent_mails[-1][2]).group(1)

    # Wrong code is rejected; valid code verifies the email
    auth_h = {"Authorization": f"Bearer {old_tok}"}
    assert client.post("/api/auth/verify-email", json={"code": "000000"}, headers=auth_h).status_code == 400
    v_ok = client.post("/api/auth/verify-email", json={"code": verify_code}, headers=auth_h)
    assert v_ok.status_code == 200
    assert v_ok.json()["user"]["email_verified"] is True

    # Unknown email returns generic 200 without revealing account existence or sending mail
    before_count = len(sent_mails)
    fg_unknown = client.post("/api/auth/forgot-password", json={"email": "missing@example.com"})
    assert fg_unknown.status_code == 200
    assert len(sent_mails) == before_count

    # Known email sends 6-digit reset code
    fg_ok = client.post("/api/auth/forgot-password", json={"email": "suganthi@example.com"})
    assert fg_ok.status_code == 200
    assert len(sent_mails) == before_count + 1
    reset_code = re.search(r"\b(\d{6})\b", sent_mails[-1][2]).group(1)

    # Resetting password revokes prior session token and lets user sign in with new password
    rst = client.post(
        "/api/auth/reset-password",
        json={"email": "suganthi@example.com", "code": reset_code, "new_password": "newpassword99"},
    )
    assert rst.status_code == 200
    new_tok = rst.json()["token"]
    assert client.get("/api/auth/me", headers=auth_h).status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {new_tok}"}).status_code == 200
    assert client.post("/api/auth/login", json={"email": "suganthi@example.com", "password": "oldpassword"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "suganthi@example.com", "password": "newpassword99"}).status_code == 200

