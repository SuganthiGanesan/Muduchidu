import asyncio

import httpx

from app.services import prism


def run(response):
    return asyncio.run(prism.classify("no resume", httpx.MockTransport(lambda r: response)))


def test_prism():
    answer = {"choice": "resource", "probabilities": {"resource": 0.8}}
    assert run(httpx.Response(200, json={"answers": {"blocker": answer}})) == ("resource", 0.8)
    assert run(httpx.Response(500)) is None
