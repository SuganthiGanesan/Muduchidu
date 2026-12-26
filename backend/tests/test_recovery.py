from fastapi.testclient import TestClient

from app.main import app
from app.routes import tasks
from app.services import sarvam


def test_recovery_loop(monkeypatch, tmp_path):
    monkeypatch.setattr(tasks, "DB", tmp_path / "t.db")

    async def fake(system, user, model, **kwargs):
        if "question" in model.model_fields:
            return model(question="What stopped you?")
        return model(blocker="no time", same_blocker=False, action="Open one job site",
                     why_easier="One step.")

    monkeypatch.setattr(sarvam, "ask", fake)
    client = TestClient(app)
    client.post("/api/tasks", json={"title": "Apply", "context": "not finding jobs"})
    assert client.post("/api/tasks/1/stuck").json()["question"]
    body = {"question": "What stopped you?", "answer": "no time"}
    assert client.post("/api/tasks/1/recover", json=body).status_code == 200
    rows = client.get("/api/tasks").json()
    assert rows[0]["title"] == "Open one job site" and len(rows) == 2
    assert client.post("/api/tasks/99/stuck").status_code == 404
