"""SQLite database layer with WAL mode and durable production state."""

from __future__ import annotations

import hashlib
import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

from app.config import AGENT_DEFINITIONS, settings
from app.security import redact_secrets


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def local_today_str() -> str:
    return datetime.now().strftime("%Y-%m-%d")


def normalize_topic_hash(topic: str) -> str:
    normalized = " ".join(topic.lower().strip().split())
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()[:24]


class Database:
    """Thread-safe SQLite wrapper optimized for lightweight 24/7 operation."""

    def __init__(self, db_path: Optional[Path] = None) -> None:
        self.db_path = db_path or settings.db_path
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self.init_schema()

    @contextmanager
    def connect(self) -> Iterator[sqlite3.Connection]:
        conn = sqlite3.connect(str(self.db_path), timeout=15.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        conn.execute("PRAGMA busy_timeout=5000;")
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def init_schema(self) -> None:
        with self.connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS factory_settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS jobs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    status TEXT NOT NULL,
                    current_stage TEXT NOT NULL,
                    niche TEXT,
                    topic TEXT,
                    topic_hash TEXT,
                    source_url TEXT,
                    source_summary TEXT,
                    script_json TEXT,
                    fact_check_json TEXT,
                    audio_path TEXT,
                    subtitle_path TEXT,
                    visuals_json TEXT,
                    video_path TEXT,
                    video_sha256 TEXT,
                    duration_seconds REAL,
                    qc_report_json TEXT,
                    qc_attempts INTEGER NOT NULL DEFAULT 0,
                    seo_json TEXT,
                    youtube_video_id TEXT,
                    youtube_url TEXT,
                    upload_status TEXT NOT NULL DEFAULT 'pending',
                    scheduled_publish_at TEXT,
                    upload_attempts INTEGER NOT NULL DEFAULT 0,
                    auto_upload INTEGER NOT NULL DEFAULT 1,
                    error_message TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    completed_at TEXT
                );

                CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
                CREATE INDEX IF NOT EXISTS idx_jobs_topic_hash ON jobs(topic_hash);

                CREATE TABLE IF NOT EXISTS used_topics (
                    topic_hash TEXT PRIMARY KEY,
                    normalized_title TEXT NOT NULL,
                    niche TEXT,
                    source_url TEXT,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS agent_states (
                    agent_id TEXT PRIMARY KEY,
                    display_name TEXT NOT NULL,
                    role TEXT NOT NULL,
                    status TEXT NOT NULL,
                    current_job_id INTEGER,
                    last_message TEXT,
                    last_run_at TEXT,
                    runs_count INTEGER NOT NULL DEFAULT 0,
                    failures_count INTEGER NOT NULL DEFAULT 0
                );

                CREATE TABLE IF NOT EXISTS activity_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    job_id INTEGER,
                    agent_id TEXT,
                    level TEXT NOT NULL,
                    stage TEXT,
                    message TEXT NOT NULL,
                    details_json TEXT,
                    created_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_logs_created ON activity_logs(id DESC);

                CREATE TABLE IF NOT EXISTS daily_reports (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    report_date TEXT UNIQUE NOT NULL,
                    produced_count INTEGER NOT NULL DEFAULT 0,
                    uploaded_count INTEGER NOT NULL DEFAULT 0,
                    failed_count INTEGER NOT NULL DEFAULT 0,
                    qc_rejected_count INTEGER NOT NULL DEFAULT 0,
                    summary_markdown TEXT NOT NULL,
                    metrics_json TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS youtube_stats_cache (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    connected INTEGER NOT NULL DEFAULT 0,
                    channel_id TEXT,
                    channel_title TEXT,
                    subscribers INTEGER DEFAULT 0,
                    total_views INTEGER DEFAULT 0,
                    total_likes INTEGER DEFAULT 0,
                    video_count INTEGER DEFAULT 0,
                    fetched_at TEXT
                );

                CREATE TABLE IF NOT EXISTS video_performance (
                    job_id INTEGER PRIMARY KEY,
                    niche TEXT,
                    hook_style TEXT,
                    duration_seconds REAL,
                    qc_attempts INTEGER DEFAULT 1,
                    views INTEGER DEFAULT 0,
                    likes INTEGER DEFAULT 0,
                    comments INTEGER DEFAULT 0,
                    engagement_score REAL DEFAULT 0.0,
                    lessons_learned TEXT,
                    updated_at TEXT NOT NULL
                );
                """
            )

            defaults = {
                "factory_state": "STOPPED",
                "videos_per_day": str(settings.default_videos_per_day),
                "upload_hours": settings.default_upload_hours,
                "daily_upload_limit": str(settings.default_daily_upload_limit),
                "autonomous_publishing_enabled": "false",
                "privacy_status": "public",
                "tts_voice": settings.tts_voice,
                "tts_rate": settings.tts_rate,
                "ollama_model": settings.ollama_model,
                "daily_report_hour": "23:30",
                "keep_intermediate_files": "true" if settings.keep_intermediate_files else "false",
            }
            now = utc_now_iso()
            for key, val in defaults.items():
                conn.execute(
                    "INSERT OR IGNORE INTO factory_settings(key, value, updated_at) VALUES (?, ?, ?)",
                    (key, val, now),
                )

            for agent_id, display_name, role in AGENT_DEFINITIONS:
                conn.execute(
                    """
                    INSERT OR IGNORE INTO agent_states(
                        agent_id, display_name, role, status, last_message
                    ) VALUES (?, ?, ?, 'IDLE', 'Ready for assignment')
                    """,
                    (agent_id, display_name, role),
                )

            conn.execute(
                "INSERT OR IGNORE INTO youtube_stats_cache(id, connected) VALUES (1, 0)"
            )

    # --- Settings ---
    def get_all_settings(self) -> Dict[str, str]:
        with self.connect() as conn:
            rows = conn.execute("SELECT key, value FROM factory_settings").fetchall()
            return {r["key"]: r["value"] for r in rows}

    def get_setting(self, key: str, default: str = "") -> str:
        with self.connect() as conn:
            row = conn.execute("SELECT value FROM factory_settings WHERE key = ?", (key,)).fetchone()
            return row["value"] if row else default

    def set_setting(self, key: str, value: str) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO factory_settings(key, value, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
                """,
                (key, str(value), utc_now_iso()),
            )

    # --- Agents ---
    def set_agent_state(
        self,
        agent_id: str,
        status: str,
        message: str,
        job_id: Optional[int] = None,
        increment_run: bool = False,
        increment_failure: bool = False,
    ) -> None:
        safe_msg = redact_secrets(message)[:500]
        now = utc_now_iso()
        with self.connect() as conn:
            conn.execute(
                """
                UPDATE agent_states
                SET status = ?,
                    current_job_id = ?,
                    last_message = ?,
                    last_run_at = ?,
                    runs_count = runs_count + ?,
                    failures_count = failures_count + ?
                WHERE agent_id = ?
                """,
                (
                    status,
                    job_id,
                    safe_msg,
                    now,
                    1 if increment_run else 0,
                    1 if increment_failure else 0,
                    agent_id,
                ),
            )

    def get_agents(self) -> List[Dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute("SELECT * FROM agent_states ORDER BY rowid ASC").fetchall()
            return [dict(r) for r in rows]

    # --- Logs ---
    def add_log(
        self,
        message: str,
        level: str = "INFO",
        agent_id: Optional[str] = None,
        job_id: Optional[int] = None,
        stage: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
    ) -> int:
        safe_msg = redact_secrets(message)
        details_str = redact_secrets(json.dumps(details)) if details else None
        with self.connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO activity_logs(job_id, agent_id, level, stage, message, details_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (job_id, agent_id, level, stage, safe_msg, details_str, utc_now_iso()),
            )
            return int(cur.lastrowid)

    def get_recent_logs(self, limit: int = 80) -> List[Dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute(
                "SELECT * FROM activity_logs ORDER BY id DESC LIMIT ?", (limit,)
            ).fetchall()
            return [dict(r) for r in rows]

    # --- Jobs ---
    def create_job(
        self,
        niche: Optional[str] = None,
        topic: Optional[str] = None,
        auto_upload: bool = True,
        scheduled_publish_at: Optional[str] = None,
    ) -> int:
        now = utc_now_iso()
        topic_hash = normalize_topic_hash(topic) if topic else None
        with self.connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO jobs(
                    status, current_stage, niche, topic, topic_hash,
                    auto_upload, scheduled_publish_at, created_at, updated_at
                )
                VALUES ('QUEUED', 'research', ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    niche,
                    topic,
                    topic_hash,
                    1 if auto_upload else 0,
                    scheduled_publish_at,
                    now,
                    now,
                ),
            )
            return int(cur.lastrowid)

    def update_job(self, job_id: int, **fields: Any) -> None:
        if not fields:
            return
        fields["updated_at"] = utc_now_iso()
        cols = ", ".join(f"{k} = ?" for k in fields.keys())
        vals = []
        for k, v in fields.items():
            if k == "error_message" and isinstance(v, str):
                vals.append(redact_secrets(v))
            else:
                vals.append(v)
        vals.append(job_id)
        with self.connect() as conn:
            conn.execute(f"UPDATE jobs SET {cols} WHERE id = ?", vals)

    def get_job(self, job_id: int) -> Optional[Dict[str, Any]]:
        with self.connect() as conn:
            row = conn.execute("SELECT * FROM jobs WHERE id = ?", (job_id,)).fetchone()
            return dict(row) if row else None

    def get_next_queued_job(self) -> Optional[Dict[str, Any]]:
        with self.connect() as conn:
            row = conn.execute(
                """
                SELECT * FROM jobs
                WHERE status IN ('QUEUED', 'RETRY_WAIT')
                ORDER BY id ASC
                LIMIT 1
                """
            ).fetchone()
            return dict(row) if row else None

    def get_upload_queue_jobs(self) -> List[Dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute(
                """
                SELECT * FROM jobs
                WHERE status IN ('READY_FOR_UPLOAD', 'UPLOAD_FAILED')
                  AND youtube_video_id IS NULL
                ORDER BY id ASC
                """
            ).fetchall()
            return [dict(r) for r in rows]

    def list_jobs(self, limit: int = 50) -> List[Dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute(
                "SELECT * FROM jobs ORDER BY id DESC LIMIT ?", (limit,)
            ).fetchall()
            return [dict(r) for r in rows]

    def recover_interrupted_jobs(self) -> int:
        """Reset any job left IN_PROGRESS after an unexpected crash back to QUEUED."""
        now = utc_now_iso()
        with self.connect() as conn:
            cur = conn.execute(
                """
                UPDATE jobs
                SET status = 'QUEUED', updated_at = ?
                WHERE status = 'IN_PROGRESS'
                """,
                (now,),
            )
            conn.execute(
                """
                UPDATE agent_states
                SET status = 'IDLE',
                    current_job_id = NULL,
                    last_message = 'Recovered after server restart'
                WHERE status = 'WORKING'
                """
            )
            return cur.rowcount

    # --- Deduplication ---
    def is_topic_used(self, topic: str) -> bool:
        th = normalize_topic_hash(topic)
        with self.connect() as conn:
            row = conn.execute(
                "SELECT 1 FROM used_topics WHERE topic_hash = ?", (th,)
            ).fetchone()
            return row is not None

    def is_video_hash_uploaded(self, sha256_hex: str) -> bool:
        if not sha256_hex:
            return False
        with self.connect() as conn:
            row = conn.execute(
                "SELECT 1 FROM jobs WHERE video_sha256 = ? AND youtube_video_id IS NOT NULL",
                (sha256_hex,),
            ).fetchone()
            return row is not None

    def mark_topic_used(self, topic: str, niche: str, source_url: str = "") -> None:
        th = normalize_topic_hash(topic)
        norm = " ".join(topic.lower().strip().split())
        with self.connect() as conn:
            conn.execute(
                """
                INSERT OR IGNORE INTO used_topics(topic_hash, normalized_title, niche, source_url, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (th, norm, niche, source_url, utc_now_iso()),
            )

    def get_recent_used_topics(self, limit: int = 30) -> List[str]:
        with self.connect() as conn:
            rows = conn.execute(
                "SELECT normalized_title FROM used_topics ORDER BY created_at DESC LIMIT ?",
                (limit,),
            ).fetchall()
            return [r["normalized_title"] for r in rows]

    # --- Counts & Stats ---
    def count_jobs_today(self) -> int:
        prefix = local_today_str()
        with self.connect() as conn:
            row = conn.execute(
                "SELECT COUNT(*) AS c FROM jobs WHERE created_at LIKE ? AND status != 'CANCELLED'",
                (f"{prefix}%",),
            ).fetchone()
            return int(row["c"]) if row else 0

    def count_uploads_today(self) -> int:
        prefix = local_today_str()
        with self.connect() as conn:
            row = conn.execute(
                """
                SELECT COUNT(*) AS c FROM jobs
                WHERE youtube_video_id IS NOT NULL AND updated_at LIKE ?
                """,
                (f"{prefix}%",),
            ).fetchone()
            return int(row["c"]) if row else 0

    def get_dashboard_metrics(self) -> Dict[str, Any]:
        with self.connect() as conn:
            produced = conn.execute(
                "SELECT COUNT(*) AS c FROM jobs WHERE video_path IS NOT NULL AND status IN ('COMPLETED', 'READY_FOR_UPLOAD', 'UPLOADED', 'UPLOAD_FAILED')"
            ).fetchone()["c"]
            uploaded = conn.execute(
                "SELECT COUNT(*) AS c FROM jobs WHERE youtube_video_id IS NOT NULL"
            ).fetchone()["c"]
            failed = conn.execute(
                "SELECT COUNT(*) AS c FROM jobs WHERE status IN ('FAILED', 'QC_REJECTED', 'UPLOAD_FAILED')"
            ).fetchone()["c"]
            queued = conn.execute(
                "SELECT COUNT(*) AS c FROM jobs WHERE status IN ('QUEUED', 'IN_PROGRESS', 'RETRY_WAIT', 'READY_FOR_UPLOAD')"
            ).fetchone()["c"]
            qc_passed = conn.execute(
                "SELECT COUNT(*) AS c FROM jobs WHERE qc_report_json LIKE '%\"passed\": true%'"
            ).fetchone()["c"]
            avg_duration_row = conn.execute(
                "SELECT AVG(duration_seconds) AS avg_d FROM jobs WHERE duration_seconds IS NOT NULL"
            ).fetchone()
            yt = conn.execute("SELECT * FROM youtube_stats_cache WHERE id = 1").fetchone()

        return {
            "total_produced": int(produced),
            "total_uploaded": int(uploaded),
            "total_failed": int(failed),
            "in_queue": int(queued),
            "qc_passed": int(qc_passed),
            "avg_duration": round(float(avg_duration_row["avg_d"] or 0.0), 1),
            "uploads_today": self.count_uploads_today(),
            "jobs_today": self.count_jobs_today(),
            "youtube": dict(yt) if yt else {"connected": 0},
        }

    def get_uploaded_jobs_for_sync(self, limit: int = 25) -> List[Dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute(
                """
                SELECT id, niche, duration_seconds, qc_attempts, script_json, youtube_video_id
                FROM jobs
                WHERE youtube_video_id IS NOT NULL
                ORDER BY id DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
            return [dict(r) for r in rows]

    def update_youtube_stats_cache(self, data: Dict[str, Any]) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                UPDATE youtube_stats_cache
                SET connected = ?,
                    channel_id = ?,
                    channel_title = ?,
                    subscribers = ?,
                    total_views = ?,
                    total_likes = ?,
                    video_count = ?,
                    fetched_at = ?
                WHERE id = 1
                """,
                (
                    1 if data.get("connected") else 0,
                    data.get("channel_id"),
                    data.get("channel_title"),
                    int(data.get("subscribers", 0)),
                    int(data.get("total_views", 0)),
                    int(data.get("total_likes", 0)),
                    int(data.get("video_count", 0)),
                    utc_now_iso(),
                ),
            )

    # --- Daily Reports ---
    def save_daily_report(
        self,
        report_date: str,
        produced_count: int,
        uploaded_count: int,
        failed_count: int,
        qc_rejected_count: int,
        summary_markdown: str,
        metrics: Dict[str, Any],
    ) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO daily_reports(
                    report_date, produced_count, uploaded_count, failed_count,
                    qc_rejected_count, summary_markdown, metrics_json, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(report_date) DO UPDATE SET
                    produced_count=excluded.produced_count,
                    uploaded_count=excluded.uploaded_count,
                    failed_count=excluded.failed_count,
                    qc_rejected_count=excluded.qc_rejected_count,
                    summary_markdown=excluded.summary_markdown,
                    metrics_json=excluded.metrics_json,
                    created_at=excluded.created_at
                """,
                (
                    report_date,
                    produced_count,
                    uploaded_count,
                    failed_count,
                    qc_rejected_count,
                    summary_markdown,
                    json.dumps(metrics),
                    utc_now_iso(),
                ),
            )

    def get_daily_reports(self, limit: int = 30) -> List[Dict[str, Any]]:
        with self.connect() as conn:
            rows = conn.execute(
                "SELECT * FROM daily_reports ORDER BY report_date DESC LIMIT ?", (limit,)
            ).fetchall()
            return [dict(r) for r in rows]

    # --- Autonomous Improvement & Performance Learning ---
    def record_video_performance(
        self,
        job_id: int,
        niche: str,
        hook_style: str,
        duration_seconds: float,
        qc_attempts: int = 1,
        views: int = 0,
        likes: int = 0,
        comments: int = 0,
        lessons_learned: str = "",
    ) -> None:
        engagement = round((likes * 3 + comments * 5 + views * 0.05), 2)
        with self.connect() as conn:
            conn.execute(
                """
                INSERT INTO video_performance(
                    job_id, niche, hook_style, duration_seconds, qc_attempts,
                    views, likes, comments, engagement_score, lessons_learned, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(job_id) DO UPDATE SET
                    views=excluded.views,
                    likes=excluded.likes,
                    comments=excluded.comments,
                    engagement_score=excluded.engagement_score,
                    lessons_learned=excluded.lessons_learned,
                    updated_at=excluded.updated_at
                """,
                (
                    job_id,
                    niche,
                    hook_style,
                    duration_seconds,
                    qc_attempts,
                    views,
                    likes,
                    comments,
                    engagement,
                    lessons_learned,
                    utc_now_iso(),
                ),
            )

    def get_learning_insights(self) -> Dict[str, Any]:
        """Summarize past performance, hook styles, and QC lessons for autonomous improvement."""
        with self.connect() as conn:
            perf_rows = conn.execute(
                "SELECT * FROM video_performance ORDER BY engagement_score DESC, job_id DESC LIMIT 20"
            ).fetchall()
            recent_niches = [
                r["niche"]
                for r in conn.execute(
                    "SELECT niche FROM jobs WHERE niche IS NOT NULL ORDER BY id DESC LIMIT 6"
                ).fetchall()
            ]
            qc_fails = [
                r["error_message"]
                for r in conn.execute(
                    "SELECT error_message FROM jobs WHERE status = 'QC_REJECTED' AND error_message IS NOT NULL ORDER BY id DESC LIMIT 5"
                ).fetchall()
            ]

        best_hook = "mystery"
        if perf_rows:
            top = dict(perf_rows[0])
            if top.get("hook_style"):
                best_hook = top["hook_style"]

        return {
            "recent_niches": recent_niches,
            "best_hook_style": best_hook,
            "recent_qc_lessons": qc_fails,
            "tracked_videos": len(perf_rows),
        }
