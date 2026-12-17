# AI Shorts Factory

Autonomous 24/7 AI YouTube Shorts Production System optimized for Windows 11 (8 GB RAM, Intel Celeron/Pentium, limited storage) using 100% free and open-source tooling.

## Architecture & AI Divisions
- **AI CEO / Factory Director**: Supervises pipeline, enforces daily targets, writes Daily Reports.
- **AI Researcher**: Fetches verified international facts (Wikipedia/Wikimedia + offline verified pool) with deduplication.
- **AI Content Strategist**: Balances niches (`Interesting Facts`, `Science`, `Technology`, `History`, `Psychology`, `General Knowledge`) and selects hook angles.
- **AI Scriptwriter**: Writes 30–60s English scripts with a 3-second hook and subtle CTA.
- **AI Fact Checker**: Cross-checks script claims against verified sources and blocks misinformation.
- **AI Voice Generator**: Synthesizes natural English voiceover via Edge TTS with word-level subtitle timings.
- **AI Visual Designer**: Sources copyright-safe (CC0/PD/CC-BY) Wikimedia imagery and renders 1080×1920 editorial cards.
- **AI Video Editor**: Renders 1080×1920 MP4 (H.264/AAC) with FFmpeg, crossfades, procedural copyright-free BGM, and burned-in ASS subtitles.
- **AI Quality Control**: Inspects resolution, 30–60s duration, codecs, non-silent audio, subtitles, and duplicate hashes; routes failed jobs back to the responsible division.
- **AI YouTube SEO Specialist**: Generates high-CTR English title, description, tags, and hashtags.
- **AI YouTube Publisher**: Enforces OAuth 2.0 authentication, explicit owner permission gate, daily upload quota, and safe resumable upload retries.

## Quick Start (Windows 11)
1. Ensure Ollama is running (`ollama serve`) with `qwen2.5:0.5b` pulled (`ollama pull qwen2.5:0.5b`).
2. Double-click `start_factory.bat` (or run `.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8088`).
3. Open `http://127.0.0.1:8088` to access the **Dark Enterprise Control Center**.
4. To enable autonomous YouTube uploads:
   - Open **Configure YouTube OAuth 2.0** in the dashboard.
   - Paste your Google Cloud OAuth 2.0 `client_secret.json` (Desktop or Web app with redirect URI `http://127.0.0.1:8088/api/youtube/oauth/callback`).
   - Complete **Authorize Channel via Google OAuth 2.0**.
   - Check **Enable Autonomous YouTube Publishing** and click **Save Policy**.
