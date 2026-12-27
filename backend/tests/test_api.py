import asyncio
import os

import httpx
import pytest
from fastapi.testclient import TestClient

from app import config
from app.main import app
from app.services import sarvam

client = TestClient(app)


def run(handler):
    return asyncio.run(sarvam.analyze("apply for jobs", httpx.MockTransport(handler)))


def test_health():
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/api/health").json() == {"status": "ok"}
    preflight = client.options(
        "/api/tasks",
        headers={
            "Origin": "https://muduchidu.vercel.app",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization,x-visitor-id,content-type",
        },
    )
    assert preflight.status_code in (200, 204)
    assert preflight.headers.get("access-control-allow-origin") in ("*", "https://muduchidu.vercel.app")


def test_short_input_rejected():
    assert client.post("/api/goals/analyze", json={"goal": "  a "}).status_code == 422


def test_missing_key(monkeypatch):
    monkeypatch.setenv("SARVAM_API_KEY", "")
    assert client.post("/api/goals/analyze", json={"goal": "apply"}).status_code == 503


@pytest.mark.parametrize("response", [
    httpx.Response(401, text="bad key"),
    httpx.Response(200, json={"choices": [{"message": {"content": "not json"}}]}),
    httpx.Response(200, json={"choices": [{"message": {"content": None}}]}),
])
def test_bad_replies(monkeypatch, response):
    monkeypatch.setenv("SARVAM_API_KEY", "test")
    with pytest.raises(sarvam.SarvamError):
        run(lambda request: response)


def test_timeout(monkeypatch):
    monkeypatch.setenv("SARVAM_API_KEY", "test")

    def handler(request):
        raise httpx.ReadTimeout("slow")

    with pytest.raises(sarvam.SarvamError) as e:
        run(handler)
    assert e.value.status == 504


@pytest.mark.skipif(not os.getenv("RUN_LIVE") or not config.api_key(), reason="live test off")
def test_live_endpoint():
    r = client.post("/api/goals/analyze", json={"goal": "Naalaiku 3 AI jobs apply pannanum"})
    assert r.status_code == 200, r.text
    assert r.json()["required_actions"]
