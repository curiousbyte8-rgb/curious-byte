"""AI Quality Control: verifies resolution, duration, audio, subtitles, and duplicate safety."""

from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Any, Dict, List

from app.agents.base import BaseAgent
from app.config import settings
from app.services.video_service import inspect_video


class QualityControlAgent(BaseAgent):
    agent_id = "quality_control"

    async def run(
        self,
        job_id: int,
        video_path: Path,
        ass_path: Path,
        fact_check: Dict[str, Any],
        script: Dict[str, Any] | None = None,
        visuals: List[Dict[str, Any]] | None = None,
    ) -> Dict[str, Any]:
        self.start(job_id, f"Inspecting {video_path.name} against 9-point Quality Control standards...")

        info = await asyncio.to_thread(inspect_video, video_path)
        reasons: List[str] = []
        route_to = None

        if not info.get("exists"):
            reasons.append("Rendered video file does not exist")
            route_to = "video_editor"
        else:
            if info.get("width") != settings.target_width or info.get("height") != settings.target_height:
                reasons.append(
                    f"Invalid resolution {info.get('width')}x{info.get('height')} (expected 1080x1920)"
                )
                route_to = "video_editor"

            fps = float(info.get("fps", 0.0))
            if fps < 29.0:
                reasons.append(f"Frame rate {fps} FPS below 30 FPS standard")
                route_to = route_to or "video_editor"

            dur = float(info.get("duration_seconds", 0.0))
            if dur < settings.min_duration_seconds or dur > settings.max_duration_seconds:
                reasons.append(
                    f"Duration {dur:.1f}s outside 30-60s Shorts window"
                )
                route_to = route_to or "scriptwriter"

            if "h264" not in info.get("vcodec", ""):
                reasons.append(f"Unexpected video codec: {info.get('vcodec')}")
                route_to = route_to or "video_editor"

            if "aac" not in info.get("acodec", ""):
                reasons.append(f"Missing/invalid AAC audio stream: {info.get('acodec')}")
                route_to = route_to or "video_editor"

            if float(info.get("mean_volume_db", -99.0)) < -48.0:
                reasons.append(f"Audio track is silent or too quiet ({info.get('mean_volume_db')} dB)")
                route_to = route_to or "voice_generator"

            if int(info.get("size_bytes", 0)) < 150_000:
                reasons.append("Rendered MP4 file size suspiciously small (<150KB)")
                route_to = route_to or "video_editor"

            if self.db.is_video_hash_uploaded(info.get("sha256", "")):
                reasons.append("Duplicate video hash already uploaded previously")
                route_to = route_to or "researcher"

        # Subtitle accuracy & presence check
        if not ass_path.exists():
            reasons.append("Subtitle file missing")
            route_to = route_to or "voice_generator"
        else:
            dialogue_lines = [
                ln for ln in ass_path.read_text(encoding="utf-8", errors="ignore").splitlines()
                if ln.startswith("Dialogue:")
            ]
            if len(dialogue_lines) < 5:
                reasons.append(f"Insufficient subtitle cues ({len(dialogue_lines)})")
                route_to = route_to or "voice_generator"

        # Hook, storytelling, and ending value checks
        if script:
            hook = (script.get("hook") or "").strip()
            narration = (script.get("narration") or "").strip()
            if len(hook.split()) < 4 or len(hook.split()) > 24:
                reasons.append("0-3s hook is weak or too long")
                route_to = route_to or "scriptwriter"
            if len(narration.split()) < 65:
                reasons.append("Narration too short to deliver viewer value")
                route_to = route_to or "scriptwriter"

        # Visual variety & real-photo ratio check (avoid procedural-only slideshows)
        real_photos_count = None
        if visuals is not None:
            if len(visuals) < 4:
                reasons.append(f"Insufficient visual variety ({len(visuals)} scenes)")
                route_to = route_to or "visual_designer"
            real_photos_count = sum(1 for v in visuals if v.get("license") != "CC0-PROCEDURAL")
            min_real = max(2, len(visuals) // 2)
            if real_photos_count < min_real:
                reasons.append(
                    f"Low verified real-photo coverage ({real_photos_count}/{len(visuals)} < {min_real})"
                )
                route_to = route_to or "researcher"

        if not fact_check.get("passed"):
            reasons.append("Fact check was not passed")
            route_to = route_to or "scriptwriter"

        passed = len(reasons) == 0
        report = {
            "passed": passed,
            "reasons": reasons,
            "route_to": route_to,
            "inspection": info,
            "real_photos_count": real_photos_count,
            "checklist": {
                "hook_ok": bool(not script or 4 <= len((script.get("hook") or "").split()) <= 24),
                "facts_verified": bool(fact_check.get("passed")),
                "visuals_varied": bool(visuals is None or len(visuals) >= 4),
                "real_photos_sufficient": bool(
                    visuals is None or (real_photos_count or 0) >= max(2, len(visuals) // 2)
                ),
                "subtitles_ok": ass_path.exists(),
                "audio_clear": float(info.get("mean_volume_db", -99.0)) >= -48.0,
                "resolution_1080x1920": info.get("width") == 1080 and info.get("height") == 1920,
                "fps_30": float(info.get("fps", 0.0)) >= 29.0,
                "duration_30_60s": 30.0 <= float(info.get("duration_seconds", 0.0)) <= 60.0,
            },
        }

        if passed:
            self.complete(
                job_id,
                f"9-Point QC PASSED ({info.get('width')}x{info.get('height')} @ {info.get('fps')}fps, {info.get('duration_seconds')}s)",
                details=report,
            )
        else:
            self.fail(
                job_id,
                f"QC REJECTED ({'; '.join(reasons)}) -> routing to {route_to}",
                details=report,
            )
        return report
