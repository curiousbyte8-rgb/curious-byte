"""AI YouTube Publisher: enforces OAuth 2.0 + owner permission gates and uploads safely."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Any, Dict, Optional

from app.agents.base import BaseAgent
from app.config import settings
from app.services.youtube_service import youtube_service


class YouTubePublisherAgent(BaseAgent):
    agent_id = "youtube_publisher"

    async def run(self, job_id: int, force_manual_trigger: bool = False) -> Dict[str, Any]:
        job = self.db.get_job(job_id)
        if not job:
            raise ValueError(f"Job {job_id} not found")

        self.start(job_id, "Checking YouTube authorization, upload quota, and duplicate guards...")

        # 1. Owner Authorization Gate
        autonomous_enabled = self.db.get_setting("autonomous_publishing_enabled", "false") == "true"
        if not youtube_service.is_authenticated():
            msg = "Upload paused: Channel owner must complete YouTube OAuth 2.0 authentication first."
            self.db.update_job(job_id, status="READY_FOR_UPLOAD", upload_status="awaiting_oauth")
            self.complete(job_id, msg)
            return {"uploaded": False, "reason": msg, "status": "READY_FOR_UPLOAD"}

        if not autonomous_enabled and not force_manual_trigger:
            msg = "Upload held in queue: Autonomous publishing permission not yet granted by owner."
            self.db.update_job(job_id, status="READY_FOR_UPLOAD", upload_status="awaiting_permission")
            self.complete(job_id, msg)
            return {"uploaded": False, "reason": msg, "status": "READY_FOR_UPLOAD"}

        # 2. Daily Upload Limit Gate (anti-spam)
        daily_limit = int(self.db.get_setting("daily_upload_limit", str(settings.default_daily_upload_limit)))
        uploads_today = self.db.count_uploads_today()
        if uploads_today >= daily_limit:
            msg = f"Daily upload limit reached ({uploads_today}/{daily_limit}); keeping video queued for tomorrow."
            self.db.update_job(job_id, status="READY_FOR_UPLOAD", upload_status="daily_limit_reached")
            self.complete(job_id, msg)
            return {"uploaded": False, "reason": msg, "status": "READY_FOR_UPLOAD"}

        # 3. Duplicate Video Hash Gate
        video_sha = job.get("video_sha256") or ""
        if job.get("youtube_video_id") or self.db.is_video_hash_uploaded(video_sha):
            msg = "Duplicate upload blocked: this video was already published."
            self.complete(job_id, msg)
            return {"uploaded": False, "reason": msg, "status": "UPLOADED"}

        seo = json.loads(job["seo_json"]) if job.get("seo_json") else {}
        video_path = Path(job["video_path"])
        privacy = self.db.get_setting("privacy_status", "public")
        publish_at: Optional[str] = job.get("scheduled_publish_at")

        try:
            self.start(job_id, f"Uploading '{seo.get('title', job['topic'])}' to YouTube...")
            res = await asyncio.to_thread(
                youtube_service.upload_video,
                video_path=video_path,
                title=seo.get("title", f"{job['topic']} #Shorts"),
                description=seo.get("description", ""),
                tags=seo.get("tags", []),
                privacy_status=privacy,
                publish_at_iso=publish_at,
                max_retries=settings.max_upload_retries,
            )
            self.db.update_job(
                job_id,
                status="UPLOADED",
                upload_status="uploaded",
                youtube_video_id=res["youtube_video_id"],
                youtube_url=res["youtube_url"],
                upload_attempts=int(job.get("upload_attempts", 0)) + 1,
                error_message=None,
            )
            self.complete(
                job_id,
                f"Published to YouTube: {res['youtube_url']}",
                details=res,
            )
            return {"uploaded": True, **res}
        except Exception as exc:
            attempts = int(job.get("upload_attempts", 0)) + 1
            err_msg = str(exc)
            self.db.update_job(
                job_id,
                status="UPLOAD_FAILED",
                upload_status="failed",
                upload_attempts=attempts,
                error_message=err_msg,
            )
            self.fail(job_id, f"YouTube upload attempt {attempts} failed: {err_msg}")
            return {"uploaded": False, "reason": err_msg, "status": "UPLOAD_FAILED"}
