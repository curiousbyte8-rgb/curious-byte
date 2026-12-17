"""AI Video Editor: renders 1080x1920 MP4 with transitions, BGM, and burned-in subtitles."""

from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Any, Dict, List

from app.agents.base import BaseAgent
from app.config import settings
from app.services.video_service import export_thumbnail, generate_ambient_bgm, render_vertical_short


class VideoEditorAgent(BaseAgent):
    agent_id = "video_editor"

    async def run(
        self,
        job_id: int,
        voice_data: Dict[str, Any],
        visuals: List[Dict[str, Any]],
        mood: str = "curiosity",
    ) -> Dict[str, Any]:
        self.start(job_id, "Rendering 1080x1920 30 FPS MP4 with synced scenes, BGM, and subtitles...")

        scene_images = [Path(v["image_path"]) for v in visuals]
        voice_audio = Path(voice_data["audio_path"])
        ass_subtitles = Path(voice_data["ass_path"])
        duration = float(voice_data["duration_seconds"])
        scene_durations = voice_data.get("scene_durations")
        bgm_path = settings.media_dir / f"job_{job_id}" / "bgm.wav"
        output_mp4 = settings.renders_dir / f"short_{job_id:05d}.mp4"
        thumb_jpg = settings.renders_dir / f"thumb_{job_id:05d}.jpg"

        def _render_sync() -> Path:
            generate_ambient_bgm(
                bgm_path,
                duration_seconds=duration,
                seed=job_id,
                mood=mood,
                scene_durations=scene_durations,
            )
            export_thumbnail(scene_images[0], thumb_jpg)
            return render_vertical_short(
                scene_images=scene_images,
                voice_audio=voice_audio,
                ass_subtitles=ass_subtitles,
                output_mp4=output_mp4,
                bgm_wav=bgm_path,
                total_duration=duration,
                scene_durations=scene_durations,
            )

        rendered = await asyncio.to_thread(_render_sync)
        size_mb = round(rendered.stat().st_size / (1024 * 1024), 2)
        result = {
            "video_path": str(rendered),
            "thumbnail_path": str(thumb_jpg),
            "size_mb": size_mb,
        }
        self.complete(job_id, f"Rendered 30 FPS {rendered.name} ({size_mb} MB)", details=result)
        return result
