"""Storage cleanup utility for limited-disk Windows 11 environments."""

from __future__ import annotations

import shutil
from pathlib import Path

from app.config import settings


def cleanup_job_intermediates(job_id: int) -> int:
    """Remove temporary scene images, raw audio, and BGM for a finished job."""
    job_media_dir = settings.media_dir / f"job_{job_id}"
    freed = 0
    if job_media_dir.exists():
        for p in job_media_dir.rglob("*"):
            if p.is_file():
                freed += p.stat().st_size
        shutil.rmtree(job_media_dir, ignore_errors=True)
    return freed


def enforce_render_storage_budget(max_gb: float = settings.max_render_history_gb) -> int:
    """Prune oldest rendered MP4s if total render storage exceeds budget."""
    max_bytes = int(max_gb * 1024 * 1024 * 1024)
    if not settings.renders_dir.exists():
        return 0
    files = [p for p in settings.renders_dir.glob("*.mp4") if p.is_file()]
    files.sort(key=lambda p: p.stat().st_mtime)  # oldest first
    total = sum(p.stat().st_size for p in files)
    removed = 0
    while total > max_bytes and len(files) > 3:
        oldest = files.pop(0)
        size = oldest.stat().st_size
        try:
            oldest.unlink()
            total -= size
            removed += 1
        except OSError:
            break
    return removed
