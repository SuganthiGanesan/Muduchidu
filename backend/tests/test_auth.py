from fastapi.testclient import TestClient

from app.main import app
from app.routes import tasks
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

