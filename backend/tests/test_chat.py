from fastapi.testclient import TestClient

from app.main import app
from app.routes import tasks
from app.schemas.goal import ChatAction, ChatReplyOut
from app.security import rate_limiter, sign_guest_id
from app.services import sarvam


def _guest_headers(vid: str) -> dict[str, str]:
    return {"X-Visitor-Id": vid, "X-Guest-Token": sign_guest_id(vid)}


def _client(tmp_path, monkeypatch):
    rate_limiter.reset()
    monkeypatch.setattr(tasks, "DB", tmp_path / "chat.db")
    return TestClient(app)


def test_chat_executes_actions_and_persists_history(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)
    headers = _guest_headers("v_chat_1")

    async def fake_chat(context_text, user_message, language="English"):
        return ChatReplyOut(
            reply="Done! I added your task, created your goal, and scheduled your focus block.",
            actions=[
                ChatAction(type="create_task", title="Polish resume summary", priority="High"),
                ChatAction(
                    type="create_goal",
                    title="Ship AI portfolio",
                    target_date="2026-12-31",
                    priority="High",
                    milestones=["Pick 2 projects", "Write README"],
                ),
                ChatAction(
                    type="schedule_block",
                    title="Resume focus",
                    block_date="2026-12-28",
                    start_time="10:00",
                    end_time="11:00",
                ),
                ChatAction(
                    type="save_memory",
                    kind="preference",
                    title="Morning deep work",
                    content="Prefer 10am focus blocks",
                ),
            ],
            suggested_followups=["What else is pending?"],
            navigate_to="tasks",
        )

    monkeypatch.setattr(sarvam, "chat_assistant", fake_chat)

    res = client.post("/api/chat", json={"message": "Add resume task, goal, and schedule 10-11am"}, headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert len(body["actions"]) == 4
    assert all(a["ok"] for a in body["actions"])

    assert len(client.get("/api/tasks", headers=headers).json()) == 1
    assert len(client.get("/api/goals-manage", headers=headers).json()) == 1
    assert len(client.get("/api/schedule", headers=headers).json()["blocks"]) == 1
    assert len(client.get("/api/memory", headers=headers).json()["items"]) == 1

    history = client.get("/api/chat", headers=headers).json()
    assert len(history) == 2
    assert history[0]["role"] == "user"
    assert history[1]["role"] == "assistant"


def test_chat_reports_schedule_conflict_safely(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)
    headers = _guest_headers("v_chat_conflict")

    assert client.post("/api/schedule", json={
        "title": "Existing meeting",
        "block_date": "2026-12-28",
        "start_time": "10:00",
        "end_time": "11:00",
    }, headers=headers).status_code == 201

    async def fake_chat(context_text, user_message, language="English"):
        return ChatReplyOut(
            reply="Checked your calendar.",
            actions=[
                ChatAction(
                    type="schedule_block",
                    title="Overlapping work",
                    block_date="2026-12-28",
                    start_time="10:30",
                    end_time="11:30",
                ),
            ],
        )

    monkeypatch.setattr(sarvam, "chat_assistant", fake_chat)
    res = client.post("/api/chat", json={"message": "Schedule 10:30-11:30"}, headers=headers)
    assert res.status_code == 200
    act = res.json()["actions"][0]
    assert act["ok"] is False
    assert "conflict" in act["label"].lower()


def test_chat_complete_task_and_visitor_isolation(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)
    h1 = _guest_headers("v_chat_a")
    h2 = _guest_headers("v_chat_b")

    tid = client.post("/api/tasks", json={"title": "Submit hackathon form"}, headers=h1).json()["id"]

    async def fake_complete(context_text, user_message, language="English"):
        return ChatReplyOut(
            reply="Marked complete.",
            actions=[ChatAction(type="complete_task", title="Submit hackathon form")],
        )

    monkeypatch.setattr(sarvam, "chat_assistant", fake_complete)

    # Visitor B cannot complete Visitor A's task or see Visitor A's chat
    r_b = client.post("/api/chat", json={"message": "Complete Submit hackathon form"}, headers=h2)
    assert r_b.status_code == 200
    assert r_b.json()["actions"][0]["ok"] is False
    assert client.get("/api/tasks", headers=h1).json()[0]["status"] == "Pending"

    r_a = client.post("/api/chat", json={"message": "Complete Submit hackathon form"}, headers=h1)
    assert r_a.status_code == 200
    assert r_a.json()["actions"][0]["ok"] is True
    assert client.get("/api/tasks", headers=h1).json()[0]["status"] == "Completed"
    assert client.get("/api/tasks", headers=h1).json()[0]["id"] == tid

    assert len(client.get("/api/chat", headers=h1).json()) == 2
    assert len(client.get("/api/chat", headers=h2).json()) == 2

    assert client.delete("/api/chat", headers=h1).status_code == 200
    assert client.get("/api/chat", headers=h1).json() == []
