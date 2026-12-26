from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.main import app
from app.routes import dub


class _FakeDubbing:
    def __init__(self, live_data, export_data):
        self._live = live_data
        self._export = export_data

    def get_live_status(self, job_id):
        return SimpleNamespace(data=self._live)

    def get_export_status(self, job_id, limit=100):
        return SimpleNamespace(data=self._export)


def _patch_dub(monkeypatch, live_data, export_data):
    monkeypatch.setattr(
        dub,
        "client",
        lambda: SimpleNamespace(dubbing=_FakeDubbing(live_data, export_data)),
    )


def test_dub_completed_without_url_stays_exporting(monkeypatch):
    _patch_dub(
        monkeypatch,
        SimpleNamespace(status="completed", progress=100, error_message=None, export=None, exports=None),
        SimpleNamespace(exports=[]),
    )
    client = TestClient(app)
    res = client.get("/api/dub/job_1")
    assert res.status_code == 200
    assert res.json()["status"] == "exporting"


def test_dub_returns_export_download_url(monkeypatch):
    _patch_dub(
        monkeypatch,
        SimpleNamespace(status="completed", progress=100, error_message=None, export=None, exports=None),
        SimpleNamespace(exports=[
            SimpleNamespace(status="completed", export_type="audio", download_url="https://cdn.test/dub.wav"),
        ]),
    )
    client = TestClient(app)
    res = client.get("/api/dub/job_2")
    assert res.status_code == 200
    assert res.json() == {"status": "completed", "url": "https://cdn.test/dub.wav", "export_type": "audio"}


def test_dub_falls_back_to_live_status_export_url(monkeypatch):
    _patch_dub(
        monkeypatch,
        SimpleNamespace(
            status="completed",
            progress=100,
            error_message=None,
            export=SimpleNamespace(status="completed", dubbed_video_url="https://cdn.test/dub.mp4"),
            exports=None,
        ),
        SimpleNamespace(exports=[]),
    )
    client = TestClient(app)
    res = client.get("/api/dub/job_3")
    assert res.status_code == 200
    assert res.json() == {"status": "completed", "url": "https://cdn.test/dub.mp4", "export_type": "video"}
