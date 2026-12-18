"""
AgriSentinel Configuration & Environment Loader
===============================================
Loads environment variables safely from .env if present without hardcoding
credentials in source code or committing secrets to version control.
"""

import os
from typing import Optional

def load_env_file(filepath: str = ".env"):
    """Lightweight, zero-dependency .env parser and environment populator."""
    if not os.path.exists(filepath):
        # Also check parent directory if run from subfolder
        parent_env = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
        if os.path.exists(parent_env):
            filepath = parent_env
        else:
            return

    try:
        with open(filepath, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    k = k.strip()
                    v = v.strip().strip('"').strip("'")
                    if k:
                        os.environ[k] = v
    except Exception:
        pass

# Automatically load on import
load_env_file()

_PLACEHOLDER_PREFIXES = ("mock", "your_", "ac_your_", "gsk_your_")
_PLACEHOLDER_MARKERS = ("your_", "_here", "placeholder", "changeme", "example")

def is_configured_secret(value: Optional[str], min_len: int = 10) -> bool:
    """Returns True only when an env var holds a real credential rather than a template placeholder."""
    if not value:
        return False
    cleaned = value.strip()
    if len(cleaned) < min_len:
        return False
    lowered = cleaned.lower()
    if lowered.startswith(_PLACEHOLDER_PREFIXES):
        return False
    if any(marker in lowered for marker in _PLACEHOLDER_MARKERS):
        return False
    return True

def get_config_summary() -> dict:
    """Returns a non-sensitive configuration audit status."""
    sid = os.getenv("TWILIO_ACCOUNT_SID")
    token = os.getenv("TWILIO_AUTH_TOKEN")
    api_key_sid = os.getenv("TWILIO_API_KEY_SID")
    api_key_secret = os.getenv("TWILIO_API_KEY_SECRET")
    phone = os.getenv("TWILIO_PHONE_NUMBER")
    has_auth_token = is_configured_secret(sid) and is_configured_secret(token)
    has_api_key = is_configured_secret(sid) and is_configured_secret(api_key_sid) and is_configured_secret(api_key_secret)
    return {
        "twilio_configured": bool((has_auth_token or has_api_key) and is_configured_secret(phone, min_len=6)),
        "groq_configured": is_configured_secret(os.getenv("GROQ_API_KEY"), min_len=20),
        "weather_api_configured": is_configured_secret(os.getenv("OPENWEATHER_API_KEY"), min_len=11),
        "farmer_test_phone": os.getenv("FARMER_TEST_PHONE", "+919363849952")
    }
