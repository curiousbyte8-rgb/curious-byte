"""FastAPI entrypoint for Curious Byte API, SSE stream, and Production Desk UI."""

from __future__ import annotations

import asyncio
import json
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Dict

from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from sse_starlette.sse import EventSourceResponse

from app.config import BASE_DIR, NICHES, settings
from app.database import Database
from app.engine.orchestrator import FactoryOrchestrator
from app.engine.scheduler import FactoryScheduler
from app.events import event_bus
from app.models import (
    ClientSecretUploadRequest,
    FactoryActionResponse,
    GenerateVideoRequest,
    SettingsUpdateRequest,
)
from app.security import redact_secrets
from app.services.ollama_client import ollama_client
from app.services.youtube_service import youtube_service


db = Database()
orchestrator = FactoryOrchestrator(db)
scheduler = FactoryScheduler(db, orchestrator)


@asynccontextmanager
async def lifespan(_: FastAPI):
    orchestrator.start_worker_loop()
    scheduler.start()
    db.add_log("Curious Byte Production Desk booted.", level="INFO", agent_id="ceo_director")
    try:
        yield
    finally:
        await scheduler.stop()
        await orchestrator.stop_worker_loop()


app = FastAPI(title="Curious Byte", version="1.0.0", lifespan=lifespan)

STATIC_DIR = BASE_DIR / "static"
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/", response_class=HTMLResponse)
async def serve_dashboard() -> FileResponse:
    return FileResponse(str(STATIC_DIR / "index.html"))


@app.get("/manifest.webmanifest")
async def serve_manifest() -> FileResponse:
    return FileResponse(str(STATIC_DIR / "manifest.webmanifest"), media_type="application/manifest+json")


@app.get("/sw.js")
async def serve_service_worker() -> FileResponse:
    return FileResponse(str(STATIC_DIR / "sw.js"), media_type="application/javascript")


@app.get("/CuriousByte.apk")
async def download_android_apk() -> FileResponse:
    apk_path = BASE_DIR / "CuriousByte.apk"
    if not apk_path.exists():
        raise HTTPException(status_code=404, detail="CuriousByte.apk has not been built yet.")
    return FileResponse(
        str(apk_path),
        media_type="application/vnd.android.package-archive",
        filename="CuriousByte.apk",
    )


@app.get("/api/health")
async def health_check() -> Dict[str, Any]:
    ollama_status = await ollama_client.is_available()
    return {
        "status": "ok",
        "factory_state": orchestrator.get_factory_state(),
        "ollama": ollama_status,
        "youtube_authenticated": youtube_service.is_authenticated(),
        "has_client_secrets": youtube_service.has_client_secrets(),
    }


@app.get("/api/dashboard")
async def get_dashboard_snapshot() -> Dict[str, Any]:
    all_settings = db.get_all_settings()
    metrics = db.get_dashboard_metrics()
    agents = db.get_agents()
    jobs = db.list_jobs(limit=40)
    logs = db.get_recent_logs(limit=80)
    schedule = scheduler.get_schedule_overview()
    ollama_status = await ollama_client.is_available()

    # Never expose secret paths or tokens
    safe_settings = {k: v for k, v in all_settings.items() if "token" not in k.lower() and "secret" not in k.lower()}

    return {
        "factory_state": orchestrator.get_factory_state(),
        "metrics": metrics,
        "agents": agents,
        "jobs": jobs,
        "logs": logs,
        "schedule": schedule,
        "settings": safe_settings,
        "niches": NICHES,
        "ollama": ollama_status,
        "youtube_auth": {
            "authenticated": youtube_service.is_authenticated(),
            "has_client_secrets": youtube_service.has_client_secrets(),
            "autonomous_publishing_enabled": safe_settings.get("autonomous_publishing_enabled") == "true",
        },
    }


@app.get("/api/events")
async def sse_events(request: Request) -> EventSourceResponse:
    async def generator():
        async for payload in event_bus.subscribe():
            if await request.is_disconnected():
                break
            yield {"event": "message", "data": payload}

    return EventSourceResponse(generator())


# --- Factory Controls ---
@app.post("/api/factory/start", response_model=FactoryActionResponse)
async def start_factory() -> FactoryActionResponse:
    state = orchestrator.set_state("RUNNING", "Started by operator via Control Center")
    return FactoryActionResponse(ok=True, factory_state=state, message="Factory is now RUNNING 24/7.")


@app.post("/api/factory/pause", response_model=FactoryActionResponse)
async def pause_factory() -> FactoryActionResponse:
    state = orchestrator.set_state("PAUSED", "Paused by operator via Control Center")
    return FactoryActionResponse(ok=True, factory_state=state, message="Factory is PAUSED.")


@app.post("/api/factory/resume", response_model=FactoryActionResponse)
async def resume_factory() -> FactoryActionResponse:
    state = orchestrator.set_state("RUNNING", "Resumed production by operator")
    return FactoryActionResponse(ok=True, factory_state=state, message="Production RESUMED.")


@app.post("/api/factory/stop", response_model=FactoryActionResponse)
async def stop_factory() -> FactoryActionResponse:
    state = orchestrator.set_state("STOPPED", "Stopped by operator via Control Center")
    return FactoryActionResponse(ok=True, factory_state=state, message="Factory STOPPED.")


@app.post("/api/factory/generate", response_model=FactoryActionResponse)
async def generate_video(req: GenerateVideoRequest) -> FactoryActionResponse:
    niche = req.niche if req.niche in NICHES else None
    auto_upload = True if req.auto_upload is None else req.auto_upload
    job_id = db.create_job(niche=niche, topic=req.topic_hint, auto_upload=auto_upload)
    orchestrator.ceo.record_executive_decision(
        job_id,
        f"Manual production queued: Job #{job_id} (niche={niche or 'auto'})",
    )
    event_bus.publish("job_update", {"job_id": job_id, "status": "QUEUED"})

    # If factory scheduler is STOPPED, run this single requested job in background safely via job lock
    if orchestrator.get_factory_state() != "RUNNING":
        asyncio.create_task(orchestrator.process_job(job_id, force_run=True))

    return FactoryActionResponse(
        ok=True,
        factory_state=orchestrator.get_factory_state(),
        message=f"Job #{job_id} queued for autonomous production.",
        extra={"job_id": job_id},
    )


@app.post("/api/factory/upload-queue")
async def trigger_upload_queue() -> Dict[str, Any]:
    res = await orchestrator.process_upload_queue(force_manual=True)
    return {"ok": True, **res}


@app.post("/api/jobs/{job_id}/retry")
async def retry_job(job_id: int) -> Dict[str, Any]:
    job = db.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job["status"] == "UPLOAD_FAILED" and job.get("video_path") and Path(job["video_path"]).exists():
        res = await orchestrator.publisher_agent.run(job_id, force_manual_trigger=True)
        return {"ok": True, "mode": "upload_retry", **res}
    db.update_job(job_id, status="QUEUED", error_message=None)
    if orchestrator.get_factory_state() != "RUNNING":
        asyncio.create_task(orchestrator.process_job(job_id, force_run=True))
    return {"ok": True, "mode": "full_retry", "job_id": job_id}


@app.api_route("/api/jobs/{job_id}/video", methods=["GET", "HEAD"])
async def stream_job_video(job_id: int, request: Request) -> Response:
    job = db.get_job(job_id)
    if not job or not job.get("video_path"):
        raise HTTPException(status_code=404, detail="Rendered video not available")
    path = Path(job["video_path"])
    if not path.exists():
        raise HTTPException(status_code=404, detail="Video file missing on disk")

    file_size = path.stat().st_size
    common_headers = {
        "Accept-Ranges": "bytes",
        "Content-Disposition": f'inline; filename="{path.name}"',
        "Cache-Control": "no-store",
    }

    if request.method == "HEAD":
        return Response(
            status_code=200,
            media_type="video/mp4",
            headers={**common_headers, "Content-Length": str(file_size)},
        )

    range_header = request.headers.get("range")
    start = 0
    end = file_size - 1
    status_code = 200

    if range_header and range_header.startswith("bytes="):
        try:
            byte_range = range_header.replace("bytes=", "").split(",")[0].strip()
            parts = byte_range.split("-")
            if parts[0]:
                start = int(parts[0])
            if len(parts) > 1 and parts[1]:
                end = min(int(parts[1]), file_size - 1)
            if start > end or start >= file_size:
                raise HTTPException(
                    status_code=416,
                    detail="Requested range not satisfiable",
                    headers={"Content-Range": f"bytes */{file_size}"},
                )
            status_code = 206
            common_headers["Content-Range"] = f"bytes {start}-{end}/{file_size}"
        except ValueError:
            start = 0
            end = file_size - 1
            status_code = 200

    content_length = end - start + 1

    def iter_file():
        chunk_size = 65536
        with path.open("rb") as f:
            f.seek(start)
            remaining = content_length
            while remaining > 0:
                chunk = f.read(min(chunk_size, remaining))
                if not chunk:
                    break
                remaining -= len(chunk)
                yield chunk

    return StreamingResponse(
        iter_file(),
        status_code=status_code,
        media_type="video/mp4",
        headers={**common_headers, "Content-Length": str(content_length)},
    )


# --- Reports ---
@app.get("/api/reports")
async def list_reports() -> Dict[str, Any]:
    reports = db.get_daily_reports(limit=30)
    return {"reports": reports}


@app.post("/api/reports/generate")
async def generate_report_now() -> Dict[str, Any]:
    rep = orchestrator.ceo.generate_daily_report()
    return {"ok": True, "report": rep}


# --- Settings ---
@app.put("/api/settings")
async def update_settings(req: SettingsUpdateRequest) -> Dict[str, Any]:
    updates = req.model_dump(exclude_none=True)
    if "autonomous_publishing_enabled" in updates:
        if updates["autonomous_publishing_enabled"] and not youtube_service.is_authenticated():
            raise HTTPException(
                status_code=400,
                detail="Cannot enable autonomous publishing before completing YouTube OAuth 2.0 authentication.",
            )
        db.set_setting(
            "autonomous_publishing_enabled",
            "true" if updates.pop("autonomous_publishing_enabled") else "false",
        )
    if "keep_intermediate_files" in updates:
        db.set_setting(
            "keep_intermediate_files",
            "true" if updates.pop("keep_intermediate_files") else "false",
        )
    for key, val in updates.items():
        db.set_setting(key, str(val))
    db.add_log("Factory settings updated by operator.", level="INFO", agent_id="ceo_director")
    return {"ok": True, "settings": db.get_all_settings()}


# --- YouTube OAuth 2.0 (Zero Token Exposure) ---
@app.post("/api/youtube/client-secret")
async def upload_client_secret(req: ClientSecretUploadRequest) -> Dict[str, Any]:
    try:
        youtube_service.save_client_secrets_raw(req.client_secret_json)
        db.add_log("YouTube OAuth client_secret.json saved securely.", level="SUCCESS", agent_id="youtube_publisher")
        return {"ok": True, "has_client_secrets": True}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=redact_secrets(str(exc))) from exc


def _resolve_oauth_redirect_uri(request: Request) -> str:
    env_override = os.environ.get("YOUTUBE_REDIRECT_URI", "").strip()
    if env_override:
        return env_override
    proto = request.headers.get("x-forwarded-proto", request.url.scheme).split(",")[0].strip()
    host = request.headers.get("x-forwarded-host", request.headers.get("host", "")).split(",")[0].strip()
    if host and not host.startswith(("127.0.0.1", "localhost")):
        return f"{proto}://{host}/api/youtube/oauth/callback"
    return settings.youtube_redirect_uri


@app.get("/api/youtube/oauth/start")
async def youtube_oauth_start(request: Request) -> Dict[str, str]:
    try:
        redirect_uri = _resolve_oauth_redirect_uri(request)
        url = youtube_service.create_auth_url(redirect_uri=redirect_uri)
        return {"auth_url": url}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=redact_secrets(str(exc))) from exc


@app.get("/api/youtube/oauth/callback")
async def youtube_oauth_callback(request: Request, state: str = "", error: str = "") -> RedirectResponse:
    if error:
        db.add_log(f"YouTube OAuth cancelled/error: {error}", level="WARNING", agent_id="youtube_publisher")
        return RedirectResponse(url="/?oauth=error")
    try:
        stats = youtube_service.handle_oauth_callback(state=state, authorization_response_url=str(request.url))
        db.update_youtube_stats_cache(stats)
        db.add_log(
            f"YouTube OAuth connected to channel: {stats.get('channel_title', 'Authorized')}",
            level="SUCCESS",
            agent_id="youtube_publisher",
        )
        return RedirectResponse(url="/?oauth=connected")
    except Exception as exc:
        db.add_log(redact_secrets(f"YouTube OAuth callback failed: {exc}"), level="ERROR", agent_id="youtube_publisher")
        return RedirectResponse(url="/?oauth=error")


@app.post("/api/youtube/disconnect")
async def youtube_disconnect() -> Dict[str, Any]:
    youtube_service.disconnect()
    db.set_setting("autonomous_publishing_enabled", "false")
    db.update_youtube_stats_cache({"connected": False})
    db.add_log("YouTube OAuth disconnected and autonomous publishing disabled.", level="INFO", agent_id="youtube_publisher")
    return {"ok": True}


@app.post("/api/youtube/sync-stats")
async def sync_youtube_stats() -> Dict[str, Any]:
    if not youtube_service.is_authenticated():
        raise HTTPException(status_code=400, detail="YouTube is not connected.")
    stats = await asyncio.to_thread(youtube_service.fetch_channel_stats)
    db.update_youtube_stats_cache(stats)
    return {"ok": True, "stats": stats}
