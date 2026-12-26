import asyncio
import io
import zipfile

import httpx

from app.routes import document


def test_digitise():
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("document.md", "Python developer")

    def handler(request):
        path = request.url.path
        if path.endswith("/digitise"):
            return httpx.Response(200, json={"job_id": "1"})
        if path.endswith("/status"):
            return httpx.Response(200, json={"status": "completed"})
        if path.endswith("/download-url"):
            return httpx.Response(200, json={"method": "GET", "url": "https://files.test/out.zip"})
        return httpx.Response(200, content=buffer.getvalue())

    text = asyncio.run(document.digitise("cv.pdf", b"x", "application/pdf", httpx.MockTransport(handler), 0))
    assert text == "Python developer"
