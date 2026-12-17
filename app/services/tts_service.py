"""Edge TTS voiceover synthesis with word-level subtitle timing (.ass and .srt)."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass, field
from pathlib import Path
from typing import List, Optional, Tuple

import edge_tts


@dataclass
class WordTiming:
    text: str
    start_ms: int
    end_ms: int
    words: Optional[List["WordTiming"]] = field(default=None, repr=False)


@dataclass
class TTSResult:
    audio_path: Path
    ass_path: Path
    srt_path: Path
    duration_seconds: float
    word_count: int
    cue_count: int
    word_timings: List[WordTiming]


def _ms_to_ass(ms: int) -> str:
    ms = max(0, ms)
    cs = (ms % 1000) // 10
    total_s = ms // 1000
    s = total_s % 60
    m = (total_s // 60) % 60
    h = total_s // 3600
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def _ms_to_srt(ms: int) -> str:
    ms = max(0, ms)
    rem_ms = ms % 1000
    total_s = ms // 1000
    s = total_s % 60
    m = (total_s // 60) % 60
    h = total_s // 3600
    return f"{h:02d}:{m:02d}:{s:02d},{rem_ms:03d}"


def _group_words_into_cues(words: List[WordTiming], max_words: int = 3) -> List[WordTiming]:
    """Group word boundaries into fast, punchy 1-3 word Shorts subtitle bursts with word timings."""
    if not words:
        return []
    cues: List[WordTiming] = []
    buf: List[WordTiming] = []
    for w in words:
        buf.append(w)
        ends_sentence = w.text.endswith((".", "!", "?", ",", ";", ":"))
        if len(buf) >= max_words or (ends_sentence and len(buf) >= 1):
            cues.append(
                WordTiming(
                    text=" ".join(item.text for item in buf),
                    start_ms=buf[0].start_ms,
                    end_ms=max(buf[-1].end_ms, buf[0].start_ms + 280),
                    words=list(buf),
                )
            )
            buf = []
    if buf:
        cues.append(
            WordTiming(
                text=" ".join(item.text for item in buf),
                start_ms=buf[0].start_ms,
                end_ms=max(buf[-1].end_ms, buf[0].start_ms + 280),
                words=list(buf),
            )
        )
    return cues


def _fallback_word_timings(text: str, total_ms: int) -> List[WordTiming]:
    tokens = [t for t in text.split() if t.strip()]
    if not tokens:
        return []
    per_word = max(180, total_ms // len(tokens))
    timings: List[WordTiming] = []
    cursor = 150
    for tok in tokens:
        start = cursor
        end = min(total_ms, start + per_word)
        timings.append(WordTiming(text=tok, start_ms=start, end_ms=max(start + 120, end)))
        cursor = end
    return timings


def _format_karaoke_text(cue: WordTiming) -> str:
    """Format ASS dialogue text with smooth word-by-word #D5FF40 karaoke highlight."""
    if not cue.words:
        return cue.text.replace("{", "(").replace("}", ")").strip().upper()
    parts: List[str] = []
    for idx, w in enumerate(cue.words):
        next_start = cue.words[idx + 1].start_ms if idx + 1 < len(cue.words) else cue.end_ms
        dur_cs = max(10, (max(w.end_ms, next_start) - w.start_ms) // 10)
        word_clean = w.text.replace("{", "(").replace("}", ")").strip().upper()
        if word_clean:
            parts.append(f"{{\\kf{dur_cs}}}{word_clean}")
    return " ".join(parts)


def write_ass_and_srt(cues: List[WordTiming], ass_path: Path, srt_path: Path) -> None:
    """Write crisp 1080x1920 Shorts-safe ASS (with karaoke highlight) & SRT subtitle files."""
    # PrimaryColour=&H0040FFD5 (#D5FF40 active word), SecondaryColour=&H00FFFFFF (white before spoken)
    ass_header = """[Script Info]
Title: Curious Byte Subtitles
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Shorts,Liberation Sans,82,&H0040FFD5,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,1,0,1,6,3,2,80,80,490,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ass_lines = [ass_header]
    srt_lines: List[str] = []

    for idx, cue in enumerate(cues, start=1):
        clean_text = cue.text.replace("{", "(").replace("}", ")").strip().upper()
        ass_text = _format_karaoke_text(cue)
        ass_lines.append(
            f"Dialogue: 0,{_ms_to_ass(cue.start_ms)},{_ms_to_ass(cue.end_ms)},Shorts,,0,0,0,,{{\\fad(50,40)}}{ass_text}\n"
        )
        srt_lines.append(
            f"{idx}\n{_ms_to_srt(cue.start_ms)} --> {_ms_to_srt(cue.end_ms)}\n{clean_text}\n\n"
        )

    ass_path.write_text("".join(ass_lines), encoding="utf-8")
    srt_path.write_text("".join(srt_lines), encoding="utf-8")


async def _edge_tts_stream(
    text: str,
    audio_path: Path,
    voice: str,
    rate: str,
    pitch: str = "+0Hz",
) -> List[WordTiming]:
    word_timings: List[WordTiming] = []
    communicate = edge_tts.Communicate(
        text=text, voice=voice, rate=rate, pitch=pitch, boundary="WordBoundary"
    )
    tmp_bytes = bytearray()
    async for chunk in communicate.stream():
        ctype = chunk.get("type")
        if ctype == "audio":
            tmp_bytes.extend(chunk["data"])
        elif ctype in ("WordBoundary", "SentenceBoundary"):
            offset_ms = int(chunk.get("offset", 0) // 10_000)
            dur_ms = int(chunk.get("duration", 0) // 10_000)
            word_text = (chunk.get("text") or "").strip()
            if word_text:
                if ctype == "SentenceBoundary" and len(word_text.split()) > 5:
                    parts = word_text.split()
                    per_w = max(140, dur_ms // max(1, len(parts)))
                    for idx, p in enumerate(parts):
                        st = offset_ms + idx * per_w
                        word_timings.append(WordTiming(text=p, start_ms=st, end_ms=st + per_w))
                else:
                    word_timings.append(
                        WordTiming(
                            text=word_text,
                            start_ms=offset_ms,
                            end_ms=offset_ms + max(120, dur_ms),
                        )
                    )
    audio_path.write_bytes(bytes(tmp_bytes))
    return word_timings


def _windows_sapi_fallback(text: str, wav_path: Path) -> None:
    """Offline Rp0 Windows SAPI voiceover fallback if Edge TTS network is unreachable."""
    import subprocess
    safe_text = text.replace("'", "''")
    safe_path = str(wav_path).replace("'", "''")
    ps_script = (
        "Add-Type -AssemblyName System.Speech; "
        "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
        "$s.Rate = 1; "
        f"$s.SetOutputToWaveFile('{safe_path}'); "
        f"$s.Speak('{safe_text}'); "
        "$s.Dispose();"
    )
    proc = subprocess.run(
        ["powershell", "-NoProfile", "-Command", ps_script],
        capture_output=True,
        text=True,
        timeout=45,
    )
    if proc.returncode != 0 or not wav_path.exists() or wav_path.stat().st_size < 2000:
        raise RuntimeError(f"Offline Windows TTS fallback failed: {proc.stderr}")


async def synthesize_voiceover(
    text: str,
    output_dir: Path,
    voice: str = "en-US-AndrewNeural",
    rate: str = "+4%",
    pitch: str = "+0Hz",
    estimated_duration_s: float = 35.0,
) -> TTSResult:
    """Generate natural English voiceover via Edge TTS (with timeout + offline SAPI fallback)."""
    output_dir.mkdir(parents=True, exist_ok=True)
    audio_path = output_dir / "voiceover.mp3"
    ass_path = output_dir / "subtitles.ass"
    srt_path = output_dir / "subtitles.srt"

    word_timings: List[WordTiming] = []
    last_err: Exception | None = None
    for attempt in range(2):
        try:
            word_timings = await asyncio.wait_for(
                _edge_tts_stream(text=text, audio_path=audio_path, voice=voice, rate=rate, pitch=pitch),
                timeout=35.0,
            )
            if audio_path.exists() and audio_path.stat().st_size >= 1000:
                break
        except Exception as exc:
            last_err = exc
            await asyncio.sleep(1.0)

    if not audio_path.exists() or audio_path.stat().st_size < 1000:
        wav_path = output_dir / "voiceover.wav"
        try:
            await asyncio.to_thread(_windows_sapi_fallback, text, wav_path)
            audio_path = wav_path
        except Exception as fb_exc:
            raise RuntimeError(f"TTS failed (Edge: {last_err}; SAPI: {fb_exc})") from fb_exc

    if not word_timings:
        word_timings = _fallback_word_timings(text, int(estimated_duration_s * 1000))

    cues = _group_words_into_cues(word_timings, max_words=3)
    write_ass_and_srt(cues, ass_path, srt_path)

    last_ms = cues[-1].end_ms if cues else int(estimated_duration_s * 1000)
    return TTSResult(
        audio_path=audio_path,
        ass_path=ass_path,
        srt_path=srt_path,
        duration_seconds=round(last_ms / 1000.0, 2),
        word_count=len(text.split()),
        cue_count=len(cues),
        word_timings=word_timings,
    )


def compute_scene_durations(
    word_timings: List[WordTiming],
    num_scenes: int,
    total_duration: float,
) -> List[float]:
    """Compute exact narration-synchronized duration for each visual beat."""
    if num_scenes <= 1:
        return [max(3.0, total_duration)]
    if not word_timings or len(word_timings) < num_scenes:
        even = round(max(2.5, total_duration / num_scenes), 2)
        return [even] * num_scenes

    per_scene = len(word_timings) / num_scenes
    durations: List[float] = []
    prev_s = 0.0
    for i in range(num_scenes):
        if i == num_scenes - 1:
            dur = max(2.2, total_duration - prev_s)
        else:
            boundary_idx = min(len(word_timings) - 1, int(round((i + 1) * per_scene)) - 1)
            end_s = word_timings[boundary_idx].end_ms / 1000.0
            dur = max(2.2, min(total_duration - prev_s - 2.0 * (num_scenes - i - 1), end_s - prev_s))
        durations.append(round(dur, 2))
        prev_s += dur
    return durations
