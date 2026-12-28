import base64
import sqlite3

from fastapi.testclient import TestClient

from app.main import app
from app.routes import tasks, voice
from app.security import rate_limiter, sign_guest_id


def _guest_headers(vid: str) -> dict[str, str]:
    return {"X-Visitor-Id": vid, "X-Guest-Token": sign_guest_id(vid)}


def _client(tmp_path, monkeypatch):
    rate_limiter.reset()
    monkeypatch.setattr(tasks, "DB", tmp_path / "tts.db")
    return TestClient(app)


def test_bulbul_v4_flash_payload_and_audio_response(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)
    h = _guest_headers("v_tts_1")
    captured = []
    fake_wav = b"RIFF\x24\x00\x00\x00WAVEfmt "

    async def fake_call(path: str, **kwargs):
        captured.append((path, kwargs))
        return {"audios": [base64.b64encode(fake_wav).decode("ascii")]}

    monkeypatch.setattr(voice, "call", fake_call)

    res = client.post(
        "/api/voice/speak",
        json={"text": "Open your editor now.", "language": "English", "speaker": "simran_en_recovery"},
        headers=h,
    )
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("audio/wav")
    assert res.content == fake_wav

    assert len(captured) == 1
    path, kw = captured[0]
    assert path == "/text-to-speech"
    payload = kw["json"]
    assert payload["model"] == "bulbul:v4-flash"
    assert payload["speaker"] == "simran_en_recovery"
    assert payload["language_code"] == "en-IN"
    assert payload["enable_preprocessing"] is True
    assert "target_language_code" not in payload


def test_all_12_languages_and_speaker_mapping(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)
    h = _guest_headers("v_tts_langs")
    seen = []
    fake_wav = b"RIFF\x00\x00\x00\x00WAVE"

    async def fake_call(path: str, **kwargs):
        seen.append(kwargs["json"])
        return {"audios": [base64.b64encode(fake_wav).decode("ascii")]}

    monkeypatch.setattr(voice, "call", fake_call)

    for lang, expected_code in voice.CODES.items():
        r = client.post(
            "/api/voice/speak",
            json={"text": "Hello", "language": lang, "speaker": "shubh_en_recovery"},
            headers=h,
        )
        assert r.status_code == 200, lang
        assert seen[-1]["language_code"] == expected_code

    assert len(seen) == 12

    # Legacy v3 speakers map cleanly to valid v4-flash personas
    for legacy, expected_v4 in voice.LEGACY_SPEAKER_MAP.items():
        r = client.post(
            "/api/voice/speak",
            json={"text": "Step one", "language": "English", "speaker": legacy},
            headers=h,
        )
        assert r.status_code == 200
        assert seen[-1]["speaker"] == expected_v4

    # Unknown speaker safely falls back to DEFAULT_V4_SPEAKER
    r_unk = client.post(
        "/api/voice/speak",
        json={"text": "Step one", "language": "English", "speaker": "unknown_voice"},
        headers=h,
    )
    assert r_unk.status_code == 200
    assert seen[-1]["speaker"] == voice.DEFAULT_V4_SPEAKER


def test_settings_voice_persistence_and_legacy_migration(tmp_path, monkeypatch):
    db_file = tmp_path / "settings_tts.db"
    client = TestClient(app)
    monkeypatch.setattr(tasks, "DB", db_file)
    rate_limiter.reset()

    h = _guest_headers("v_tts_prefs")

    # New workspace defaults to bulbul:v4-flash default speaker
    s0 = client.get("/api/settings", headers=h).json()
    assert s0["voice_speaker"] == "shubh_en_recovery"

    # Saving a v4-flash persona persists cleanly
    upd = client.patch(
        "/api/settings",
        json={"voice_speaker": "simran_en_recovery", "preferred_language": "Tamil"},
        headers=h,
    )
    assert upd.status_code == 200
    assert upd.json()["voice_speaker"] == "simran_en_recovery"
    assert upd.json()["preferred_language"] == "Tamil"
    assert client.get("/api/settings", headers=h).json()["voice_speaker"] == "simran_en_recovery"

    # Saving a legacy v3 name normalizes cleanly, while unsupported names return 422
    leg_upd = client.patch("/api/settings", json={"voice_speaker": "priya"}, headers=h)
    assert leg_upd.status_code == 200
    assert leg_upd.json()["voice_speaker"] == "priya_hi_recovery"
    assert client.patch("/api/settings", json={"voice_speaker": "bad_speaker"}, headers=h).status_code == 422

    # Pre-existing legacy row stored as 'ritu' in SQLite resolves seamlessly on GET
    with sqlite3.connect(db_file) as con:
        con.execute("update user_settings set voice_speaker = 'ritu' where visitor_id = ?", ("v_tts_prefs",))
    assert client.get("/api/settings", headers=h).json()["voice_speaker"] == "ritu_en_edtech"


def test_capabilities_reports_bulbul_v4_flash(tmp_path, monkeypatch):
    client = _client(tmp_path, monkeypatch)
    monkeypatch.setenv("SARVAM_API_KEY", "test_key")
    caps = client.get("/api/system/capabilities").json()
    names = [p["name"] for p in caps["products"]]
    assert "Bulbul v4 Flash" in names
    assert "Bulbul v3" not in names
