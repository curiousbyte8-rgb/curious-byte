"""Pydantic models for API requests and dashboard responses."""

from __future__ import annotations

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class SettingsUpdateRequest(BaseModel):
    videos_per_day: Optional[int] = Field(default=None, ge=1, le=12)
    upload_hours: Optional[str] = None
    daily_upload_limit: Optional[int] = Field(default=None, ge=1, le=12)
    autonomous_publishing_enabled: Optional[bool] = None
    privacy_status: Optional[str] = Field(default=None, pattern="^(public|unlisted|private)$")
    tts_voice: Optional[str] = None
    tts_rate: Optional[str] = None
    ollama_model: Optional[str] = None
    daily_report_hour: Optional[str] = None
    keep_intermediate_files: Optional[bool] = None


class GenerateVideoRequest(BaseModel):
    niche: Optional[str] = None
    topic_hint: Optional[str] = None
    auto_upload: Optional[bool] = None


class ClientSecretUploadRequest(BaseModel):
    client_secret_json: str


class FactoryActionResponse(BaseModel):
    ok: bool
    factory_state: str
    message: str
    extra: Dict[str, Any] = Field(default_factory=dict)
