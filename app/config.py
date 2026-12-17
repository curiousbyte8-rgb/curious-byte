"""Application configuration and constants for AI Shorts Factory."""

from __future__ import annotations

from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent

NICHES: List[str] = [
    "Interesting Facts",
    "Science",
    "Technology",
    "History",
    "Psychology",
    "Amazing Knowledge",
]

AGENT_DEFINITIONS = [
    ("ceo_director", "AI CEO / Factory Director", "Executive Supervision & Daily Reports"),
    ("researcher", "AI Researcher", "Verified Fact Discovery & Source Gathering"),
    ("content_strategist", "AI Content Strategist", "Niche Selection, Trend & Hook Strategy"),
    ("scriptwriter", "AI Scriptwriter", "30-60s English Script & 3s Hook"),
    ("fact_checker", "AI Fact Checker", "Claim Verification & Anti-Misinformation"),
    ("voice_generator", "AI Voice Generator", "Natural English Neural Voice-Over"),
    ("visual_designer", "AI Visual Designer", "Copyright-Safe Visuals & Motion Cards"),
    ("video_editor", "AI Video Editor", "1080x1920 MP4 Rendering & Subtitles"),
    ("quality_control", "AI Quality Control", "Automated Video, Audio & Policy Inspection"),
    ("seo_specialist", "AI YouTube SEO Specialist", "English Title, Description & Hashtags"),
    ("youtube_publisher", "AI YouTube Publisher", "OAuth 2.0 Upload & Retry Manager"),
]


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables or .env."""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_host: str = "127.0.0.1"
    app_port: int = 8088

    # Ollama (Lightweight Single-Model Sequential Execution)
    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_model: str = "qwen2.5:0.5b"
    ollama_keep_alive: str = "60s"
    ollama_timeout_seconds: int = 25

    # Production & Schedule Defaults
    default_videos_per_day: int = 3
    default_upload_hours: str = "09:00,15:00,21:00"
    default_daily_upload_limit: int = 3
    max_qc_retries: int = 2
    max_upload_retries: int = 3

    # Video & Audio Specs (YouTube Shorts 9:16)
    target_width: int = 1080
    target_height: int = 1920
    target_fps: int = 30
    min_duration_seconds: float = 30.0
    max_duration_seconds: float = 60.0
    ffmpeg_threads: int = 2
    ffmpeg_preset: str = "ultrafast"
    tts_voice: str = "en-US-AndrewNeural"
    tts_rate: str = "+4%"

    # Storage Safety for Windows 11
    keep_intermediate_files: bool = False
    max_render_history_gb: float = 5.0

    # YouTube OAuth 2.0
    youtube_client_secrets_file: str = "data/secrets/client_secret.json"
    youtube_redirect_uri: str = "http://127.0.0.1:8088/api/youtube/oauth/callback"

    # Paths
    data_dir: Path = BASE_DIR / "data"

    @property
    def db_path(self) -> Path:
        return self.data_dir / "factory.db"

    @property
    def secrets_dir(self) -> Path:
        return self.data_dir / "secrets"

    @property
    def media_dir(self) -> Path:
        return self.data_dir / "media"

    @property
    def renders_dir(self) -> Path:
        return self.data_dir / "renders"

    @property
    def reports_dir(self) -> Path:
        return self.data_dir / "reports"

    @property
    def logs_dir(self) -> Path:
        return self.data_dir / "logs"

    @property
    def client_secrets_path(self) -> Path:
        p = Path(self.youtube_client_secrets_file)
        return p if p.is_absolute() else (BASE_DIR / p)

    @property
    def encrypted_token_path(self) -> Path:
        return self.secrets_dir / "youtube_token.enc"

    def ensure_directories(self) -> None:
        for path in (
            self.data_dir,
            self.secrets_dir,
            self.media_dir,
            self.renders_dir,
            self.reports_dir,
            self.logs_dir,
        ):
            path.mkdir(parents=True, exist_ok=True)


settings = Settings()
settings.ensure_directories()
