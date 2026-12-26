import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

SARVAM_URL = "https://api.sarvam.ai/v2/chat/completions"
MODEL = "sarvam-105b"
RESTART_MODEL = "gemma4"  # open-weight model on Token Factory


def api_key() -> str:
    return os.getenv("SARVAM_API_KEY", "").strip()
