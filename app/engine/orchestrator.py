"""Sequential single-worker production orchestrator with QC feedback routing."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Any, Dict, Optional

from app.agents.ceo_agent import CEODirectorAgent
from app.agents.editor_agent import VideoEditorAgent
from app.agents.fact_checker import FactCheckerAgent
from app.agents.publisher_agent import YouTubePublisherAgent
from app.agents.qc_agent import QualityControlAgent
from app.agents.researcher import ResearcherAgent
from app.agents.scriptwriter import ScriptwriterAgent
from app.agents.seo_agent import SEOSpecialistAgent
from app.agents.strategist import ContentStrategistAgent
from app.agents.visual_agent import VisualDesignerAgent
from app.agents.voice_agent import VoiceGeneratorAgent
from app.config import settings
from app.database import Database, normalize_topic_hash, utc_now_iso
from app.events import event_bus
from app.services.storage_service import cleanup_job_intermediates, enforce_render_storage_budget


class FactoryOrchestrator:
    """Processes production jobs strictly one at a time for low-RAM/CPU safety."""

    def __init__(self, db: Database) -> None:
        self.db = db
        self._job_lock = asyncio.Lock()
        self._pause_event = asyncio.Event()
        self._pause_event.set()
        self._worker_task: Optional[asyncio.Task] = None
        self._shutdown = False

        self.ceo = CEODirectorAgent(db)
        self.researcher = ResearcherAgent(db)
        self.strategist = ContentStrategistAgent(db)
        self.scriptwriter = ScriptwriterAgent(db)
        self.fact_checker = FactCheckerAgent(db)
        self.voice_agent = VoiceGeneratorAgent(db)
        self.visual_agent = VisualDesignerAgent(db)
        self.editor_agent = VideoEditorAgent(db)
        self.qc_agent = QualityControlAgent(db)
        self.seo_agent = SEOSpecialistAgent(db)
        self.publisher_agent = YouTubePublisherAgent(db)

    def get_factory_state(self) -> str:
        return self.db.get_setting("factory_state", "STOPPED")

    def start_worker_loop(self) -> None:
        self.db.recover_interrupted_jobs()
        if self.get_factory_state() == "PAUSED":
            self._pause_event.clear()
        else:
            self._pause_event.set()
        if self._worker_task is None or self._worker_task.done():
            self._shutdown = False
            self._worker_task = asyncio.create_task(self._worker_loop())

    async def stop_worker_loop(self) -> None:
        self._shutdown = True
        self._pause_event.set()
        if self._worker_task and not self._worker_task.done():
            self._worker_task.cancel()
            try:
                await self._worker_task
            except asyncio.CancelledError:
                pass

    def set_state(self, new_state: str, reason: str) -> str:
        self.db.set_setting("factory_state", new_state)
        if new_state == "PAUSED":
            self._pause_event.clear()
        else:
            self._pause_event.set()
        self.ceo.record_executive_decision(None, f"Factory state -> {new_state}: {reason}")
        event_bus.publish("factory_state", {"state": new_state, "reason": reason})
        return new_state

    async def _wait_if_paused(self) -> bool:
        """Pause between stages without killing active FFmpeg/TTS mid-write."""
        while self.get_factory_state() == "PAUSED" and not self._shutdown:
            await asyncio.sleep(1.0)
        return not self._shutdown and self.get_factory_state() != "STOPPED"

    async def _worker_loop(self) -> None:
        while not self._shutdown:
            try:
                state = self.get_factory_state()
                if state == "PAUSED":
                    await asyncio.sleep(1.5)
                    continue

                job = self.db.get_next_queued_job()
                if job and (state == "RUNNING" or job.get("current_stage") == "manual_trigger" or state == "STOPPED"):
                    # Note: if state is STOPPED, only process jobs explicitly queued via Generate Video?
                    # Actually, let's process QUEUED jobs only if RUNNING or explicitly triggered!
                    # When user clicks "Stop Factory", queued jobs wait until Start/Resume, unless Generate Video sets RUNNING or runs directly.
                    if state == "RUNNING":
                        await self.process_job(int(job["id"]))
                    else:
                        await asyncio.sleep(2.0)
                else:
                    await asyncio.sleep(2.0)
            except asyncio.CancelledError:
                break
            except Exception as exc:
                self.db.add_log(f"Worker loop recovered from error: {exc}", level="ERROR", agent_id="ceo_director")
                await asyncio.sleep(4.0)

    def _emit_job_update(self, job_id: int) -> None:
        job = self.db.get_job(job_id)
        if job:
            event_bus.publish(
                "job_update",
                {
                    "job_id": job_id,
                    "status": job["status"],
                    "stage": job["current_stage"],
                    "topic": job["topic"],
                    "youtube_url": job["youtube_url"],
                },
            )

    async def process_job(self, job_id: int, force_run: bool = False) -> Dict[str, Any]:
        """Run the full 13-step production pipeline sequentially for a single job."""
        async with self._job_lock:
            job = self.db.get_job(job_id)
            if not job:
                raise ValueError(f"Job {job_id} not found")

            self.db.update_job(job_id, status="IN_PROGRESS", current_stage="research", error_message=None)
            self._emit_job_update(job_id)

            try:
                # 1-2. Research & Strategy
                candidates = await self.researcher.run(
                    job_id,
                    preferred_niche=job.get("niche"),
                    topic_hint=job.get("topic") if job.get("topic") else None,
                )
                strategy = await self.strategist.run(job_id, candidates)

                self.db.update_job(
                    job_id,
                    niche=strategy["niche"],
                    topic=strategy["topic"],
                    topic_hash=normalize_topic_hash(strategy["topic"]),
                    source_url=strategy["source_url"],
                    source_summary=strategy["source_summary"],
                    current_stage="scriptwriting",
                )
                self._emit_job_update(job_id)

                if not force_run and not await self._wait_if_paused():
                    self.db.update_job(job_id, status="QUEUED")
                    return {"status": "PAUSED_OR_STOPPED"}

                # 3-9. Script -> Fact Check -> Voice -> Visuals -> Edit -> QC (with Feedback Loop!)
                revision_feedback = ""
                route_target = "scriptwriter"
                script: Dict[str, Any] = {}
                fact_check: Dict[str, Any] = {}
                voice_data: Dict[str, Any] = {}
                visuals: list[Dict[str, Any]] = []
                editor_res: Dict[str, Any] = {}
                qc_report: Dict[str, Any] = {}

                max_attempts = 1 + settings.max_qc_retries
                for attempt in range(1, max_attempts + 1):
                    if route_target == "researcher":
                        candidates = await self.researcher.run(job_id, preferred_niche=job.get("niche"))
                        strategy = await self.strategist.run(job_id, candidates)
                        self.db.update_job(
                            job_id,
                            niche=strategy["niche"],
                            topic=strategy["topic"],
                            topic_hash=normalize_topic_hash(strategy["topic"]),
                            source_url=strategy["source_url"],
                            source_summary=strategy["source_summary"],
                        )
                        route_target = "scriptwriter"

                    if route_target in ("scriptwriter", "all") or not script:
                        self.db.update_job(job_id, current_stage="scriptwriting")
                        self._emit_job_update(job_id)
                        script = await self.scriptwriter.run(job_id, strategy, revision_feedback=revision_feedback)
                        self.db.update_job(job_id, script_json=json.dumps(script), current_stage="fact_checking")
                        self._emit_job_update(job_id)

                        fact_check = await self.fact_checker.run(job_id, strategy, script)
                        self.db.update_job(job_id, fact_check_json=json.dumps(fact_check))
                        if not fact_check.get("passed"):
                            revision_feedback = fact_check.get("reason", "Fix factual accuracy")
                            route_target = fact_check.get("route_to") or "scriptwriter"
                            self.ceo.record_executive_decision(
                                job_id,
                                f"Attempt {attempt}: Fact Checker returned job to {route_target}",
                            )
                            continue

                    if route_target in ("scriptwriter", "voice_generator", "all") or not voice_data:
                        self.db.update_job(job_id, current_stage="voice_generation")
                        self._emit_job_update(job_id)
                        voice_data = await self.voice_agent.run(
                            job_id,
                            script,
                            target_emotion=strategy.get("target_emotion", "curiosity"),
                        )
                        self.db.update_job(
                            job_id,
                            audio_path=voice_data["audio_path"],
                            subtitle_path=voice_data["ass_path"],
                            duration_seconds=voice_data["duration_seconds"],
                        )

                    if route_target in ("scriptwriter", "visual_designer", "all") or not visuals:
                        self.db.update_job(job_id, current_stage="visual_design")
                        self._emit_job_update(job_id)
                        visuals = await self.visual_agent.run(job_id, strategy["niche"], strategy["topic"], script)
                        self.db.update_job(job_id, visuals_json=json.dumps(visuals))

                    self.db.update_job(job_id, current_stage="video_rendering")
                    self._emit_job_update(job_id)
                    editor_res = await self.editor_agent.run(
                        job_id,
                        voice_data,
                        visuals,
                        mood=strategy.get("target_emotion", "curiosity"),
                    )
                    self.db.update_job(job_id, video_path=editor_res["video_path"], current_stage="quality_control")
                    self._emit_job_update(job_id)

                    qc_report = await self.qc_agent.run(
                        job_id,
                        video_path=Path(editor_res["video_path"]),
                        ass_path=Path(voice_data["ass_path"]),
                        fact_check=fact_check,
                        script=script,
                        visuals=visuals,
                    )
                    insp = qc_report.get("inspection") or {}
                    self.db.update_job(
                        job_id,
                        qc_report_json=json.dumps(qc_report),
                        qc_attempts=attempt,
                        duration_seconds=insp.get("duration_seconds") or voice_data["duration_seconds"],
                        video_sha256=insp.get("sha256"),
                    )

                    if qc_report.get("passed"):
                        break

                    route_target = qc_report.get("route_to") or "video_editor"
                    revision_feedback = "; ".join(qc_report.get("reasons") or [])
                    self.ceo.record_executive_decision(
                        job_id,
                        f"QC rejected attempt {attempt}; returning to '{route_target}' ({revision_feedback})",
                    )

                if not qc_report.get("passed"):
                    self.db.update_job(
                        job_id,
                        status="QC_REJECTED",
                        current_stage="qc_rejected",
                        error_message="; ".join(qc_report.get("reasons") or ["Failed QC"]),
                    )
                    self._emit_job_update(job_id)
                    return {"status": "QC_REJECTED", "qc_report": qc_report}

                # Mark topic used so no duplicates ever happen
                self.db.mark_topic_used(strategy["topic"], strategy["niche"], strategy["source_url"])

                # 10. SEO Metadata
                self.db.update_job(job_id, current_stage="seo_optimization")
                self._emit_job_update(job_id)
                seo = await self.seo_agent.run(
                    job_id,
                    niche=strategy["niche"],
                    topic=strategy["topic"],
                    source_url=strategy["source_url"],
                    script=script,
                )
                self.db.update_job(job_id, seo_json=json.dumps(seo), current_stage="publishing")
                self._emit_job_update(job_id)

                # 11. YouTube Publish (if auto_upload enabled & authorized)
                job_latest = self.db.get_job(job_id) or {}
                if int(job_latest.get("auto_upload", 1)) == 1:
                    pub_res = await self.publisher_agent.run(job_id, force_manual_trigger=False)
                    if not pub_res.get("uploaded"):
                        if pub_res.get("status") != "UPLOAD_FAILED":
                            self.db.update_job(job_id, status="READY_FOR_UPLOAD", completed_at=utc_now_iso())
                    else:
                        self.db.update_job(job_id, status="UPLOADED", completed_at=utc_now_iso())
                else:
                    self.db.update_job(
                        job_id,
                        status="COMPLETED",
                        upload_status="local_only",
                        completed_at=utc_now_iso(),
                    )

                # 12. Record performance baseline for Autonomous Improvement + storage cleanup
                self.db.record_video_performance(
                    job_id=job_id,
                    niche=strategy["niche"],
                    hook_style=strategy.get("hook_style", "mystery"),
                    duration_seconds=float(insp.get("duration_seconds") or voice_data["duration_seconds"]),
                    qc_attempts=int(qc_report.get("inspection", {}).get("qc_attempts") or (self.db.get_job(job_id) or {}).get("qc_attempts", 1)),
                    lessons_learned="Passed 9-point QC cleanly",
                )
                if self.db.get_setting("keep_intermediate_files", "false") != "true":
                    cleanup_job_intermediates(job_id)
                enforce_render_storage_budget()

                final_job = self.db.get_job(job_id) or {}
                self._emit_job_update(job_id)

                # 13. CEO logs division summary
                self.ceo.record_executive_decision(
                    job_id,
                    f"Job #{job_id} finished with status={final_job.get('status')} | topic='{strategy['topic']}'",
                )
                return final_job

            except Exception as exc:
                self.db.update_job(
                    job_id,
                    status="FAILED",
                    error_message=str(exc),
                )
                self.ceo.fail(job_id, f"Job #{job_id} failed: {exc}")
                self._emit_job_update(job_id)
                return {"status": "FAILED", "error": str(exc)}

    async def process_upload_queue(self, force_manual: bool = True) -> Dict[str, Any]:
        """Attempt uploading all READY_FOR_UPLOAD / UPLOAD_FAILED videos."""
        async with self._job_lock:
            queued = self.db.get_upload_queue_jobs()
            results = []
            for j in queued:
                res = await self.publisher_agent.run(int(j["id"]), force_manual_trigger=force_manual)
                results.append({"job_id": j["id"], **res})
                if res.get("status") == "READY_FOR_UPLOAD" and "limit" in (res.get("reason") or "").lower():
                    break
            return {"processed": len(results), "results": results}
