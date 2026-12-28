import sqlite3
from fastapi.testclient import TestClient

from app.main import app
from app.routes import tasks
from app.security import rate_limiter, sign_guest_id
from app.services import sarvam


def _guest_headers(vid: str) -> dict[str, str]:
    tok = sign_guest_id(vid)
    return {"X-Visitor-Id": vid, "X-Guest-Token": tok}


def _client(tmp_path, monkeypatch):
    rate_limiter.reset()
    monkeypatch.setattr(tasks, "DB", tmp_path / "platform.db")
    return TestClient(app)


def test_visitor_isolation(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)
    h1 = _guest_headers("visitor_alpha_1")
    h2 = _guest_headers("visitor_beta_2")

    assert client.post("/api/tasks", json={"title": "Alpha task"}, headers=h1).status_code == 201
    assert client.post("/api/goals-manage", json={"title": "Alpha goal"}, headers=h1).status_code == 201
    assert client.post("/api/memory", json={"kind": "note", "title": "Alpha rule", "content": "Work mornings"}, headers=h1).status_code == 201

    assert len(client.get("/api/tasks", headers=h1).json()) == 1
    assert len(client.get("/api/tasks", headers=h2).json()) == 0
    assert len(client.get("/api/goals-manage", headers=h1).json()) == 1
    assert len(client.get("/api/goals-manage", headers=h2).json()) == 0
    assert len(client.get("/api/memory", headers=h2).json()["items"]) == 0

    tid = client.get("/api/tasks", headers=h1).json()[0]["id"]
    assert client.patch(f"/api/tasks/{tid}", json={"status": "Completed"}, headers=h2).status_code == 404


def test_legacy_db_migration_preserves_data(tmp_path, monkeypatch):
    db_file = tmp_path / "legacy.db"
    with sqlite3.connect(db_file) as con:
        con.execute("create table tasks (id integer primary key, title text not null, notes text not null default '', status text not null default 'Pending', remind_at text)")
        con.execute("insert into tasks (title, status) values ('Legacy preserved task', 'Pending')")
        con.execute("create table sessions (id integer primary key, goal text not null, blocker text not null, reason text not null, created text not null default current_timestamp)")
        con.execute("insert into sessions (goal, blocker, reason) values ('Legacy goal', 'complexity', 'Too large')")

    monkeypatch.setattr(tasks, "DB", db_file)
    rate_limiter.reset()
    client = TestClient(app)

    # Unauthenticated request without visitor token must NOT access legacy 'default' rows
    assert client.get("/api/tasks").json() == []
    assert client.get("/api/history").json() == []

    # Legacy rows are still safely preserved in SQLite under 'default'
    with sqlite3.connect(db_file) as con:
        con.row_factory = sqlite3.Row
        t_rows = con.execute("select title, visitor_id from tasks").fetchall()
        h_rows = con.execute("select goal, visitor_id from sessions").fetchall()
    assert len(t_rows) == 1 and t_rows[0]["title"] == "Legacy preserved task" and t_rows[0]["visitor_id"] == "default"
    assert len(h_rows) == 1 and h_rows[0]["goal"] == "Legacy goal" and h_rows[0]["visitor_id"] == "default"


def test_goals_milestones_and_dashboard(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)
    h = _guest_headers("visitor_goals")

    r = client.post("/api/goals-manage", json={
        "title": "Launch hackathon demo",
        "priority": "High",
        "milestones": ["Polish UI", "Record demo"],
    }, headers=h)
    assert r.status_code == 201
    gid = r.json()["id"]

    goals = client.get("/api/goals-manage", headers=h).json()
    assert len(goals) == 1 and goals[0]["progress"] == 0
    mid = goals[0]["milestones"][0]["id"]

    assert client.patch(f"/api/goals-manage/{gid}/milestones/{mid}", json={"completed": True}, headers=h).status_code == 200
    assert client.get("/api/goals-manage", headers=h).json()[0]["progress"] == 50

    assert client.post(f"/api/goals-manage/{gid}/milestones/{mid}/to-task", headers=h).status_code == 201
    dash = client.get("/api/dashboard", headers=h).json()
    assert dash["summary"]["active_goals"] == 1
    assert dash["summary"]["total_tasks"] == 1


def test_schedule_conflict_detection(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)
    h = _guest_headers("visitor_sched")

    r1 = client.post("/api/schedule", json={
        "title": "Deep work", "block_date": "2026-12-27", "start_time": "09:00", "end_time": "10:30"
    }, headers=h)
    assert r1.status_code == 201

    r_overlap = client.post("/api/schedule", json={
        "title": "Conflicting call", "block_date": "2026-12-27", "start_time": "10:00", "end_time": "11:00"
    }, headers=h)
    assert r_overlap.status_code == 409

    r_ok = client.post("/api/schedule", json={
        "title": "Afterwards", "block_date": "2026-12-27", "start_time": "10:30", "end_time": "11:30"
    }, headers=h)
    assert r_ok.status_code == 201


def test_recovery_outcome_and_insights_gating(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)
    h = _guest_headers("visitor_rec")

    # Insufficient data initially
    ins = client.get("/api/insights", headers=h).json()
    assert ins["insufficient_data"] is True
    assert ins["patterns"] == []

    async def fake_ask(system, user, model, **kwargs):
        if "question" in model.model_fields:
            return model(question="What stopped you?")
        return model(
            blocker="complexity",
            same_blocker=False,
            different_approach="Start with one blank file instead of the full course.",
            smaller_steps=["Open editor", "Run hello world"],
            action="Open editor and run hello.py",
            why_easier="Takes under 5 minutes.",
        )

    monkeypatch.setattr(sarvam, "ask", fake_ask)
    tid = client.post("/api/tasks", json={"title": "Learn Python", "priority": "High"}, headers=h).json()["id"]
    rec = client.post(f"/api/tasks/{tid}/recover", json={"question": "Why?", "answer": "Too big"}, headers=h).json()
    assert rec["attempt_id"] is not None

    out = client.post(f"/api/recovery/attempts/{rec['attempt_id']}/outcome", json={"outcome": "completed", "duration_seconds": 300}, headers=h)
    assert out.status_code == 200
    mem = client.get("/api/memory", headers=h).json()
    assert len(mem["worked_strategies"]) >= 1


def test_rescue_email_and_settings(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)
    h = _guest_headers("visitor_tools")

    async def fake_ask(system, user, model, **kwargs):
        if "feasible" in model.model_fields:
            return model(
                feasible=False,
                feasibility_note="2 hours is not enough for the entire scope; focus on core demo.",
                critical_steps=["Fix API bug", "Record 2-min video"],
                postpone_or_drop=["Custom theme polish"],
                immediate_action="Run backend tests right now.",
                time_budget_note="Allocate 90m to core fix, 30m to video.",
            )
        return model(subject="Quick update on [Project]", body="Hi [Name],\nHere is the update.", follow_up_tip="Review recipient before sending.")

    monkeypatch.setattr(sarvam, "ask", fake_ask)
    res = client.post("/api/rescue/analyze", json={
        "goal_or_task": "Submit hackathon project",
        "deadline": "2026-12-26T18:00",
        "remaining_work": "Finish UI, tests, video",
        "available_hours": 2,
    }, headers=h)
    assert res.status_code == 200 and res.json()["feasible"] is False

    em = client.post("/api/email/draft", json={"prompt": "Send status update to mentor", "tone": "Professional"}, headers=h)
    assert em.status_code == 201 and "subject" in em.json()

    st = client.patch("/api/settings", json={"display_name": "Suganthi", "preferred_language": "Tanglish"}, headers=h)
    assert st.status_code == 200 and st.json()["display_name"] == "Suganthi"
    assert client.get("/api/settings/export", headers=h).status_code == 200

    caps = client.get("/api/system/capabilities")
    assert caps.status_code == 200 and len(caps.json()["products"]) == 11
