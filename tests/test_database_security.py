"""Tests for SQLite database, Fernet encryption, and secret redaction."""

from pathlib import Path

from app.database import Database, normalize_topic_hash
from app.security import SecretVault, redact_secrets


def test_secret_redaction_and_vault(tmp_path: Path) -> None:
    vault = SecretVault(tmp_path / "secrets")
    secret_file = tmp_path / "secrets" / "token.enc"
    payload = {"access_token": "ya29.supersecret123", "refresh_token": "1//refreshABC"}
    vault.save_encrypted_json(secret_file, payload)

    raw_bytes = secret_file.read_bytes()
    assert b"ya29.supersecret123" not in raw_bytes
    assert vault.load_encrypted_json(secret_file) == payload

    scrubbed = redact_secrets('Auth failed: Bearer ya29.abcXYZ "refresh_token": "1//secret999"')
    assert "ya29.abcXYZ" not in scrubbed
    assert "1//secret999" not in scrubbed
    assert "[REDACTED]" in scrubbed


def test_database_schema_dedup_and_recovery(tmp_path: Path) -> None:
    db = Database(db_path=tmp_path / "test.db")
    assert db.get_setting("factory_state") == "STOPPED"
    assert db.get_setting("autonomous_publishing_enabled") == "false"
    assert len(db.get_agents()) == 11

    job_id = db.create_job(niche="Science", topic="Neutron Stars")
    db.update_job(job_id, status="IN_PROGRESS")
    assert db.recover_interrupted_jobs() == 1
    assert db.get_job(job_id)["status"] == "QUEUED"

    db.mark_topic_used("Neutron   Stars", "Science", "https://en.wikipedia.org/wiki/Neutron_star")
    assert db.is_topic_used("neutron stars") is True
    assert normalize_topic_hash("Neutron Stars") == normalize_topic_hash("  neutron   stars ")
