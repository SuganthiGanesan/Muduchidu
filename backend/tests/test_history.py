from app.routes import history, tasks


def test_memory(monkeypatch, tmp_path):
    monkeypatch.setattr(tasks, "DB", tmp_path / "t.db")
    assert history.recall("apply for jobs daily") == ""
    history.save("apply for jobs daily", "resource", "No list of roles.")
    assert "resource" in history.recall("I must apply for more jobs daily")
    assert history.recall("pay the electricity bill") == ""
    history.clear()
    assert history.history() == []
