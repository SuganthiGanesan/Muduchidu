import asyncio

import httpx

from app.routes import review


def test_review(monkeypatch, tmp_path):
    monkeypatch.setattr(review, "SAVED", tmp_path / "agent")
    monkeypatch.delenv("SARVAM_COWORK_AGENT_ID", raising=False)

    def handler(request):
        if request.url.path == "/v1/responses":
            return httpx.Response(200, text='data: {"type":"text-delta","delta":"Well done"}\n\ndata: [DONE]\n')
        return httpx.Response(200, json={"id": "a1"})

    assert asyncio.run(review.ask_agent("tasks", httpx.MockTransport(handler))) == "Well done"
    assert (tmp_path / "agent").read_text() == "a1"
