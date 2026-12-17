"""Security utilities: encrypted credential storage and secret redaction."""

from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any, Dict, Optional

from cryptography.fernet import Fernet, InvalidToken


_SECRET_PATTERNS = [
    re.compile(r"(ya29\.[A-Za-z0-9\-_]+)"),
    re.compile(r"(1//[A-Za-z0-9\-_]+)"),
    re.compile(r"(Bearer\s+[A-Za-z0-9\-_\.]+)", re.IGNORECASE),
    re.compile(r'("?(?:access_token|refresh_token|client_secret|token|id_token)"?\s*[:=]\s*"?)([^"\s,}]+)', re.IGNORECASE),
]


def redact_secrets(text: str) -> str:
    """Scrub OAuth tokens and client secrets from logs or API responses."""
    if not text:
        return text
    cleaned = text
    for idx, pattern in enumerate(_SECRET_PATTERNS):
        if idx == 3:
            cleaned = pattern.sub(r"\1[REDACTED]", cleaned)
        else:
            cleaned = pattern.sub("[REDACTED]", cleaned)
    return cleaned


class SecretVault:
    """Fernet-backed encrypted storage for sensitive OAuth credentials."""

    def __init__(self, secrets_dir: Path) -> None:
        self.secrets_dir = secrets_dir
        self.secrets_dir.mkdir(parents=True, exist_ok=True)
        self.key_path = self.secrets_dir / ".factory.key"

    def _get_or_create_key(self) -> bytes:
        if self.key_path.exists():
            return self.key_path.read_bytes().strip()
        key = Fernet.generate_key()
        self.key_path.write_bytes(key)
        try:
            os.chmod(self.key_path, 0o600)
        except OSError:
            pass
        return key

    def _cipher(self) -> Fernet:
        return Fernet(self._get_or_create_key())

    def save_encrypted_json(self, target_path: Path, payload: Dict[str, Any]) -> None:
        target_path.parent.mkdir(parents=True, exist_ok=True)
        raw = json.dumps(payload).encode("utf-8")
        encrypted = self._cipher().encrypt(raw)
        target_path.write_bytes(encrypted)
        try:
            os.chmod(target_path, 0o600)
        except OSError:
            pass

    def load_encrypted_json(self, target_path: Path) -> Optional[Dict[str, Any]]:
        if not target_path.exists():
            return None
        try:
            encrypted = target_path.read_bytes()
            decrypted = self._cipher().decrypt(encrypted)
            return json.loads(decrypted.decode("utf-8"))
        except (InvalidToken, json.JSONDecodeError, OSError):
            return None

    def delete_secret(self, target_path: Path) -> None:
        if target_path.exists():
            target_path.unlink()
