"""24/7 Autonomous Scheduler: manages daily video quotas, upload windows, retries, and CEO reports."""

from __future__ import annotations

import asyncio
import json
from datetime import datetime, timedelta
from typing import Optional

from app.config import settings
from app.database import Database, local_today_str
from app.engine.orchestrator import FactoryOrchestrator
from app.events import event_bus
from app.services.youtube_service import youtube_service


class FactoryScheduler:
    """Lightweight asyncio 24/7 scheduler checking every 30s without heavy thread pools."""

    def __init__(self, db: Database, orchestrator: FactoryOrchestrator) -> None:
        self.db = db
        self.orchestrator = orchestrator
        self._task: Optional[asyncio.Task] = None
        self._shutdown = False
        self._last_report_date: Optional[str] = None
        self._last_stats_sync: Optional[datetime] = None

    def start(self) -> None:
        if self._task is None or self._task.done():
            self._shutdown = False
            self._task = asyncio.create_task(self._loop())

    async def stop(self) -> None:
        self._shutdown = True
        if self._task and not self._task.done():
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass

    def _parse_upload_hours(self) -> list[str]:
        raw = self.db.get_setting("upload_hours", settings.default_upload_hours)
        hours = [h.strip() for h in raw.split(",") if ":" in h]
        return sorted(hours) or ["09:00", "15:00", "21:00"]

    def get_schedule_overview(self) -> dict:
        now = datetime.now()
        hours = self._parse_upload_hours()
        upcoming = []
        for hm in hours:
            try:
                hh, mm = map(int, hm.split(":"))
                dt = now.replace(hour=hh, minute=mm, second=0, microsecond=0)
                if dt < now:
                    dt += timedelta(days=1)
                upcoming.append({"slot": hm, "next_run": dt.isoformat()})
            except ValueError:
                continue
        upcoming.sort(key=lambda x: x["next_run"])
        return {
            "videos_per_day": int(self.db.get_setting("videos_per_day", str(settings.default_videos_per_day))),
            "daily_upload_limit": int(self.db.get_setting("daily_upload_limit", str(settings.default_daily_upload_limit))),
            "upload_hours": hours,
            "daily_report_hour": self.db.get_setting("daily_report_hour", "23:30"),
            "upcoming_slots": upcoming,
        }

    async def _loop(self) -> None:
        while not self._shutdown:
            try:
                await self._tick()
            except asyncio.CancelledError:
                break
            except Exception as exc:
                self.db.add_log(f"Scheduler tick warning: {exc}", level="WARNING", agent_id="ceo_director")
            await asyncio.sleep(30.0)

    async def _tick(self) -> None:
        state = self.orchestrator.get_factory_state()
        now = datetime.now()
        today = local_today_str()

        # Sync YouTube channel & per-video performance stats every 15 minutes when authenticated
        if youtube_service.is_authenticated():
            if not self._last_stats_sync or (now - self._last_stats_sync) >= timedelta(minutes=15):
                try:
                    stats = await asyncio.to_thread(youtube_service.fetch_channel_stats)
                    self.db.update_youtube_stats_cache(stats)
                    uploaded_jobs = self.db.get_uploaded_jobs_for_sync(limit=25)
                    vid_ids = [j["youtube_video_id"] for j in uploaded_jobs if j.get("youtube_video_id")]
                    if vid_ids:
                        per_vid = await asyncio.to_thread(youtube_service.fetch_videos_statistics, vid_ids)
                        for uj in uploaded_jobs:
                            metrics = per_vid.get(uj.get("youtube_video_id") or "")
                            if not metrics:
                                continue
                            hook_style = "mystery"
                            try:
                                hook_style = json.loads(uj.get("script_json") or "{}").get("hook_style", "mystery")
                            except Exception:
                                pass
                            self.db.record_video_performance(
                                job_id=int(uj["id"]),
                                niche=uj.get("niche") or "Science",
                                hook_style=hook_style,
                                duration_seconds=float(uj.get("duration_seconds") or 35.0),
                                qc_attempts=int(uj.get("qc_attempts") or 1),
                                views=metrics["views"],
                                likes=metrics["likes"],
                                comments=metrics["comments"],
                                lessons_learned="Synced from YouTube Data API v3",
                            )
                    self._last_stats_sync = now
                    event_bus.publish("stats_update", stats)
                except Exception:
                    pass

        if state != "RUNNING":
            return

        # 1. Auto-schedule daily production jobs up to videos_per_day
        videos_per_day = int(self.db.get_setting("videos_per_day", str(settings.default_videos_per_day)))
        jobs_today = self.db.count_jobs_today()
        pending_jobs = [
            j for j in self.db.list_jobs(limit=30)
            if j["status"] in ("QUEUED", "IN_PROGRESS", "RETRY_WAIT")
        ]

        if jobs_today < videos_per_day and len(pending_jobs) == 0:
            hours = self._parse_upload_hours()
            # Trigger production when current time reaches or passes slot index, or stagger cleanly
            slot_idx = min(jobs_today, len(hours) - 1)
            slot_hm = hours[slot_idx]
            try:
                hh, mm = map(int, slot_hm.split(":"))
                # Start producing 20 minutes before the target upload slot so render & QC finish on time
                target_start = now.replace(hour=hh, minute=mm, second=0, microsecond=0) - timedelta(minutes=20)
                if now >= target_start or jobs_today == 0:
                    job_id = self.db.create_job(auto_upload=True)
                    self.orchestrator.ceo.record_executive_decision(
                        job_id,
                        f"Scheduler auto-queued Job #{job_id} ({jobs_today + 1}/{videos_per_day} for {today})",
                    )
                    event_bus.publish("job_update", {"job_id": job_id, "status": "QUEUED"})
            except ValueError:
                pass

        # 2. Retry eligible upload queue items when autonomous publishing is authorized
        if (
            self.db.get_setting("autonomous_publishing_enabled", "false") == "true"
            and youtube_service.is_authenticated()
        ):
            upload_candidates = [
                j for j in self.db.get_upload_queue_jobs()
                if int(j.get("upload_attempts", 0)) < settings.max_upload_retries
            ]
            if upload_candidates:
                daily_limit = int(self.db.get_setting("daily_upload_limit", str(settings.default_daily_upload_limit)))
                if self.db.count_uploads_today() < daily_limit:
                    await self.orchestrator.process_upload_queue(force_manual=False)

        # 3. Daily CEO Report at configured hour
        report_hm = self.db.get_setting("daily_report_hour", "23:30")
        if self._last_report_date != today and now.strftime("%H:%M") >= report_hm:
            self.orchestrator.ceo.generate_daily_report(today)
            self._last_report_date = today
