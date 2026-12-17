"""Lightweight FFmpeg 1080x1920 renderer, procedural ambient BGM, and video QC probe."""

from __future__ import annotations

import hashlib
import math
import re
import shutil
import struct
import subprocess
import wave
from pathlib import Path
from typing import Any, Dict, List

import imageio_ffmpeg

from app.config import settings


def get_ffmpeg_exe() -> str:
    """Resolve system ffmpeg or bundled imageio-ffmpeg binary."""
    system_ffmpeg = shutil.which("ffmpeg")
    if system_ffmpeg:
        return system_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def _escape_ffmpeg_filter_path(path: Path) -> str:
    """Escape Windows path for FFmpeg libass filter (e.g., C\\:/foo/bar.ass)."""
    posix = path.resolve().as_posix()
    return posix.replace(":", r"\:").replace("'", r"\'")


def generate_ambient_bgm(
    output_path: Path,
    duration_seconds: float,
    seed: int = 42,
    mood: str = "curiosity",
    scene_durations: List[float] | None = None,
) -> Path:
    """Generate a 100% copyright-free mood-matched ambient WAV pad with subtle scene-transition chimes."""
    sample_rate = 22050
    total_samples = int(max(5.0, duration_seconds + 1.0) * sample_rate)
    mood_chords = {
        "awe": [
            (98.0, 146.83, 196.0, 293.66),
            (110.0, 164.81, 220.0, 329.63),
            (87.31, 130.81, 174.61, 261.63),
            (98.0, 146.83, 196.0, 246.94),
        ],
        "surprise": [
            (130.81, 196.0, 261.63, 329.63),
            (146.83, 220.0, 293.66, 349.23),
            (110.0, 164.81, 220.0, 293.66),
            (130.81, 196.0, 246.94, 329.63),
        ],
        "curiosity": [
            (110.0, 164.81, 220.0, 261.63),
            (98.0, 146.83, 196.0, 246.94),
            (87.31, 130.81, 174.61, 220.0),
            (110.0, 164.81, 220.0, 293.66),
        ],
    }
    chords = mood_chords.get(mood, mood_chords["curiosity"])
    segment_len = max(1, total_samples // len(chords))

    # Build list of exact transition timestamps (skip t=0) for soft harmonic transition chimes
    transition_samples: List[int] = []
    if scene_durations and len(scene_durations) > 1:
        acc = 0.0
        for sd in scene_durations[:-1]:
            acc += float(sd)
            transition_samples.append(int(acc * sample_rate))
    sfx_len = int(0.18 * sample_rate)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    frames = bytearray()
    t_idx = 0
    for i in range(total_samples):
        t = i / sample_rate
        chord_idx = min(len(chords) - 1, i // segment_len)
        freqs = chords[chord_idx]
        # Slow breathing LFO
        lfo = 0.65 + 0.35 * math.sin(2.0 * math.pi * 0.25 * t + (seed % 7))
        val = 0.0
        for f_idx, freq in enumerate(freqs):
            amp = 0.22 / (f_idx + 1)
            val += amp * math.sin(2.0 * math.pi * freq * t)
        # Subtle transition swell-chime at scene cut points
        while t_idx < len(transition_samples) and i > transition_samples[t_idx] + sfx_len:
            t_idx += 1
        sfx = 0.0
        if t_idx < len(transition_samples):
            dt_samples = i - transition_samples[t_idx]
            if 0 <= dt_samples <= sfx_len:
                p = dt_samples / sfx_len
                env = math.sin(math.pi * p) * (1.0 - p * 0.4)
                sfx = 0.32 * env * math.sin(2.0 * math.pi * (660.0 + 220.0 * p) * (dt_samples / sample_rate))

        # Fade in / out
        fade = 1.0
        if t < 1.2:
            fade = t / 1.2
        elif t > duration_seconds - 1.5:
            fade = max(0.0, (duration_seconds - t) / 1.5)
        sample = max(-0.9, min(0.9, (val * lfo * fade * 0.35) + sfx))
        frames.extend(struct.pack("<h", int(sample * 32767)))

    with wave.open(str(output_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(bytes(frames))
    return output_path


def probe_audio_duration(audio_path: Path) -> float:
    """Measure audio duration from ffmpeg stderr output."""
    ffmpeg = get_ffmpeg_exe()
    proc = subprocess.run(
        [ffmpeg, "-i", str(audio_path)],
        capture_output=True,
        text=True,
        timeout=20,
    )
    match = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", proc.stderr or "")
    if not match:
        return 0.0
    h, m, s = int(match.group(1)), int(match.group(2)), float(match.group(3))
    return round(h * 3600 + m * 60 + s, 2)


def export_thumbnail(scene_image: Path, output_jpg: Path) -> Path:
    """Export a crisp 1080x1920 JPEG cover thumbnail from the opening visual."""
    from PIL import Image

    output_jpg.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(scene_image) as im:
        rgb = im.convert("RGB")
        w, h = rgb.size
        left = max(0, (w - 1080) // 2)
        top = max(0, (h - 1920) // 2)
        cropped = rgb.crop((left, top, min(w, left + 1080), min(h, top + 1920)))
        if cropped.size != (1080, 1920):
            cropped = cropped.resize((1080, 1920), Image.Resampling.LANCZOS)
        cropped.save(output_jpg, format="JPEG", quality=90)
    return output_jpg


def render_vertical_short(
    scene_images: List[Path],
    voice_audio: Path,
    ass_subtitles: Path,
    output_mp4: Path,
    bgm_wav: Path,
    total_duration: float,
    scene_durations: List[float] | None = None,
    threads: int = settings.ffmpeg_threads,
    preset: str = settings.ffmpeg_preset,
) -> Path:
    """Render 1080x1920 30 FPS H.264/AAC MP4 with narration-synced beats, BGM, and ASS subtitles."""
    if not scene_images:
        raise ValueError("At least one scene image is required to render video")

    ffmpeg = get_ffmpeg_exe()
    output_mp4.parent.mkdir(parents=True, exist_ok=True)
    fps = settings.target_fps
    num_scenes = len(scene_images)
    if scene_durations and len(scene_durations) == num_scenes:
        durs = [max(2.0, float(d)) for d in scene_durations]
        durs[-1] += 0.5
    else:
        even = max(2.5, (total_duration + 0.5) / num_scenes)
        durs = [even] * num_scenes

    # Build FFmpeg command (use fast O(1)-RAM concat with subtle micro-fade for 6-12 scenes!)
    cmd: List[str] = [ffmpeg, "-y"]
    for img, seg_dur in zip(scene_images, durs):
        cmd.extend(["-framerate", str(fps), "-loop", "1", "-t", f"{seg_dur:.2f}", "-i", str(img)])

    voice_idx = num_scenes
    bgm_idx = num_scenes + 1
    cmd.extend(["-i", str(voice_audio), "-i", str(bgm_wav)])

    filter_parts: List[str] = []
    # Scene inputs are pre-rendered at 1152x2048 so crop gives smooth zero-cost pan/zoom motion to 1080x1920!
    for i, seg_dur in enumerate(durs):
        if i % 2 == 0:
            x_expr = f"min(iw-1080,floor((iw-1080)*t/{seg_dur:.2f}))"
            y_expr = f"min(ih-1920,floor((ih-1920)*t/{seg_dur:.2f}))"
        else:
            x_expr = f"max(0,(iw-1080)-floor((iw-1080)*t/{seg_dur:.2f}))"
            y_expr = f"max(0,(ih-1920)-floor((ih-1920)*t/{seg_dur:.2f}))"
        filter_parts.append(
            f"[{i}:v]crop=1080:1920:x='{x_expr}':y='{y_expr}',"
            f"fade=t=in:st=0:d=0.14,"
            f"format=yuv420p,setsar=1[v{i}]"
        )

    if num_scenes == 1:
        v_chain = "[v0]"
    else:
        concat_inputs = "".join(f"[v{i}]" for i in range(num_scenes))
        filter_parts.append(f"{concat_inputs}concat=n={num_scenes}:v=1:a=0[vcat]")
        v_chain = "[vcat]"

    ass_escaped = _escape_ffmpeg_filter_path(ass_subtitles)
    filter_parts.append(f"{v_chain}ass='{ass_escaped}'[vsub]")

    # Audio mixing: voice dominant at 1.12, mood BGM subtle at 0.11 with fade-out
    final_dur = max(total_duration + 0.4, 30.0 if total_duration >= 29.0 else total_duration + 0.4)
    filter_parts.append(
        f"[{voice_idx}:a]aresample=44100,volume=1.12[va];"
        f"[{bgm_idx}:a]aresample=44100,volume=0.11,afade=t=out:st={max(1.0, final_dur - 1.5):.2f}:d=1.5[ba];"
        f"[va][ba]amix=inputs=2:duration=first:dropout_transition=2[aout]"
    )

    filter_complex = ";".join(filter_parts)
    cmd.extend(
        [
            "-filter_complex",
            filter_complex,
            "-map",
            "[vsub]",
            "-map",
            "[aout]",
            "-c:v",
            "libx264",
            "-preset",
            preset,
            "-crf",
            "23",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-threads",
            str(threads),
            "-movflags",
            "+faststart",
            "-shortest",
            str(output_mp4),
        ]
    )

    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
    if proc.returncode != 0 or not output_mp4.exists():
        raise RuntimeError(f"FFmpeg render failed: {(proc.stderr or '')[-800:]}")
    return output_mp4


def compute_sha256(file_path: Path) -> str:
    h = hashlib.sha256()
    with file_path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def inspect_video(video_path: Path) -> Dict[str, Any]:
    """Run automated FFmpeg technical + audio inspection for Quality Control."""
    if not video_path.exists():
        return {"exists": False, "error": "Video file missing"}

    ffmpeg = get_ffmpeg_exe()
    proc = subprocess.run(
        [
            ffmpeg,
            "-i",
            str(video_path),
            "-af",
            "volumedetect",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
        timeout=60,
    )
    stderr = proc.stderr or ""

    dur_match = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", stderr)
    duration = 0.0
    if dur_match:
        duration = (
            int(dur_match.group(1)) * 3600
            + int(dur_match.group(2)) * 60
            + float(dur_match.group(3))
        )

    res_match = re.search(r"Video:\s*([a-zA-Z0-9_]+).*?,\s*(\d{3,4})x(\d{3,4})", stderr)
    vcodec = res_match.group(1).lower() if res_match else ""
    width = int(res_match.group(2)) if res_match else 0
    height = int(res_match.group(3)) if res_match else 0

    fps_match = re.search(r"(\d+(?:\.\d+)?)\s*fps", stderr)
    fps = float(fps_match.group(1)) if fps_match else 0.0

    audio_match = re.search(r"Audio:\s*([a-zA-Z0-9_]+)", stderr)
    acodec = audio_match.group(1).lower() if audio_match else ""

    vol_match = re.search(r"mean_volume:\s*([-\d\.]+)\s*dB", stderr)
    mean_vol = float(vol_match.group(1)) if vol_match else -99.0

    return {
        "exists": True,
        "size_bytes": video_path.stat().st_size,
        "duration_seconds": round(duration, 2),
        "width": width,
        "height": height,
        "fps": fps,
        "vcodec": vcodec,
        "acodec": acodec,
        "mean_volume_db": mean_vol,
        "sha256": compute_sha256(video_path),
    }
