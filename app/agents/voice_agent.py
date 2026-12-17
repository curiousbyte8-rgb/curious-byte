"""AI Voice Generator: natural English voiceover via Edge TTS with duration calibration."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict

from app.agents.base import BaseAgent
from app.config import settings
from app.services.tts_service import compute_scene_durations, synthesize_voiceover
from app.services.video_service import probe_audio_duration


EMOTION_PROSODY = {
    "awe": ("+1%", "-2Hz"),
    "curiosity": ("+4%", "+2Hz"),
    "surprise": ("+6%", "+4Hz"),
}


class VoiceGeneratorAgent(BaseAgent):
    agent_id = "voice_generator"

    async def run(
        self,
        job_id: int,
        script: Dict[str, Any],
        target_emotion: str = "curiosity",
    ) -> Dict[str, Any]:
        voice = self.db.get_setting("tts_voice", settings.tts_voice)
        default_rate, pitch = EMOTION_PROSODY.get(target_emotion, ("+4%", "+0Hz"))
        rate = self.db.get_setting("tts_rate", default_rate) or default_rate
        narration = script["narration"]
        out_dir = settings.media_dir / f"job_{job_id}"

        self.start(
            job_id,
            f"Synthesizing natural English voiceover ({voice}, emotion={target_emotion}, rate={rate}, pitch={pitch})...",
        )
        tts_res = await synthesize_voiceover(
            text=narration,
            output_dir=out_dir,
            voice=voice,
            rate=rate,
            pitch=pitch,
        )
        real_dur = probe_audio_duration(tts_res.audio_path) or tts_res.duration_seconds

        # Auto-calibrate speaking rate once if slightly outside 30-60s Shorts window
        if real_dur < settings.min_duration_seconds and real_dur >= 22.0:
            self.start(job_id, f"Audio {real_dur:.1f}s < 30s; adjusting rate to -10% for Shorts target...")
            tts_res = await synthesize_voiceover(
                text=narration,
                output_dir=out_dir,
                voice=voice,
                rate="-10%",
                pitch=pitch,
            )
            real_dur = probe_audio_duration(tts_res.audio_path) or tts_res.duration_seconds
        elif real_dur > settings.max_duration_seconds and real_dur <= 68.0:
            self.start(job_id, f"Audio {real_dur:.1f}s > 60s; adjusting rate to +12% for Shorts target...")
            tts_res = await synthesize_voiceover(
                text=narration,
                output_dir=out_dir,
                voice=voice,
                rate="+12%",
                pitch=pitch,
            )
            real_dur = probe_audio_duration(tts_res.audio_path) or tts_res.duration_seconds

        scene_count = max(1, len(script.get("scenes") or []))
        scene_durations = compute_scene_durations(tts_res.word_timings, scene_count, real_dur)

        result = {
            "audio_path": str(tts_res.audio_path),
            "ass_path": str(tts_res.ass_path),
            "srt_path": str(tts_res.srt_path),
            "duration_seconds": real_dur,
            "cue_count": tts_res.cue_count,
            "voice": voice,
            "emotion": target_emotion,
            "scene_durations": scene_durations,
        }
        self.complete(
            job_id,
            f"Voiceover synthesized ({real_dur:.2f}s, {tts_res.cue_count} subtitle cues, {len(scene_durations)} synced beats)",
            details=result,
        )
        return result
