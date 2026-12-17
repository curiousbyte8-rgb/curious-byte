---
title: Curious Byte
emoji: "🎬"
colorFrom: gray
colorTo: gray
sdk: docker
app_port: 8088
pinned: false
---

# Curious Byte

Autonomous English YouTube Shorts Production Desk (`1080×1920`, `30 FPS`, `9:16`).

## Architecture & Divisions
- **CEO / Factory Director**: Supervises pipeline, enforces daily targets, writes Daily Reports.
- **Researcher**: Fetches verified international facts (Wikipedia/Wikimedia) with deduplication.
- **Content Strategist**: Balances niches (`Interesting Facts`, `Science`, `Technology`, `History`, `Psychology`, `Amazing Knowledge`) and selects hook angles.
- **Scriptwriter**: Writes 30–60s English scripts with a 3-second hook and varied 5-part beats.
- **Fact Checker**: Cross-checks script claims against verified sources and blocks misinformation.
- **Voice Generator**: Synthesizes natural English voiceover via Edge TTS with word-level karaoke subtitle timings.
- **Visual Designer**: Sources copyright-safe (CC0/PD/CC-BY) Wikimedia imagery with `ObjectName`/`ImageDescription` relevance scoring.
- **Video Editor**: Renders 1080×1920 MP4 (H.264/AAC) with FFmpeg, procedural BGM + transition SFX, and burned-in ASS karaoke subtitles.
- **Quality Control**: Inspects resolution, 30–60s duration, codecs, non-silent audio, subtitles, photo verification, and duplicate hashes.
- **YouTube SEO Specialist**: Generates high-CTR English title, description, tags, and hashtags.
- **YouTube Publisher**: Enforces OAuth 2.0 authentication, explicit owner permission gate, daily upload quota, and safe resumable upload retries.

## Local Quick Start (Windows 11)
1. Double-click `start_factory.bat` (or run `.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8088`).
2. Open `http://127.0.0.1:8088` on PC or install `CuriousByte.apk` on Android.
