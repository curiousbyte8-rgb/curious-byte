"""End-to-end test of TTS, Visuals, FFmpeg 1080x1920 render, QC, and API endpoints."""

from __future__ import annotations

import asyncio
from pathlib import Path

from fastapi.testclient import TestClient

from app.agents.fact_checker import FactCheckerAgent
from app.agents.qc_agent import QualityControlAgent
from app.agents.scriptwriter import _build_grounded_script
from app.database import Database
from app.main import app
from app.services.tts_service import WordTiming, synthesize_voiceover, write_ass_and_srt
from app.services.video_service import generate_ambient_bgm, inspect_video, render_vertical_short
from app.services.visual_service import render_scene_card


def test_full_video_render_and_qc(tmp_path: Path) -> None:
    db = Database(db_path=tmp_path / "render_qc.db")
    job_id = db.create_job(niche="Science", topic="Neutron Stars")

    strategy = {
        "niche": "Science",
        "topic": "Neutron Stars",
        "source_url": "https://en.wikipedia.org/wiki/Neutron_star",
        "source_summary": (
            "A neutron star is the collapsed core of a massive supergiant star. "
            "Despite having a radius of only about 10 kilometers, a neutron star packs roughly 1.4 to 2 times the mass of our Sun. "
            "A single sugar-cube-sized volume of neutron star material would weigh around one billion tons on Earth. "
            "Conservation of angular momentum causes many neutron stars to spin hundreds of times per second. "
            "Some emit regular pulses of radiation as pulsars across deep space."
        ),
        "visual_queries": ["neutron star", "pulsar", "supernova", "milky way"],
    }
    script = _build_grounded_script(strategy)
    assert len(script["narration"].split()) >= 60

    # Fact check
    fc = asyncio.run(FactCheckerAgent(db).run(job_id, strategy, script))
    assert fc["passed"] is True

    # Synthesize real English voiceover via Edge TTS (or fallback to silent+tones if offline)
    media_dir = tmp_path / "media"
    try:
        tts = asyncio.run(
            synthesize_voiceover(
                text=script["narration"],
                output_dir=media_dir,
                voice="en-US-AndrewNeural",
                rate="-4%",
            )
        )
        audio_path = tts.audio_path
        ass_path = tts.ass_path
        duration = max(31.0, tts.duration_seconds)
    except Exception:
        # Offline fallback test audio
        audio_path = generate_ambient_bgm(media_dir / "voiceover.wav", duration_seconds=32.0, seed=7)
        ass_path = media_dir / "subtitles.ass"
        cues = [
            WordTiming(f"Subtitle line {i}", i * 4000, (i + 1) * 4000 - 200)
            for i in range(8)
        ]
        write_ass_and_srt(cues, ass_path, media_dir / "subtitles.srt")
        duration = 32.0

    # Render 4 1080x1920 scenes
    scene_paths = []
    for idx, sc in enumerate(script["scenes"]):
        p = render_scene_card(
            output_path=media_dir / f"scene_{idx}.png",
            niche="Science",
            topic_title=strategy["topic"],
            scene_headline=sc["headline"],
            scene_caption=sc["caption"],
            scene_index=idx,
            total_scenes=len(script["scenes"]),
        )
        scene_paths.append(p)

    bgm_path = generate_ambient_bgm(media_dir / "bgm.wav", duration_seconds=duration, seed=job_id)
    out_mp4 = tmp_path / "final_short.mp4"
    render_vertical_short(
        scene_images=scene_paths,
        voice_audio=audio_path,
        ass_subtitles=ass_path,
        output_mp4=out_mp4,
        bgm_wav=bgm_path,
        total_duration=duration,
    )

    # Test karaoke word-by-word highlight ASS generation & varied script templates
    from app.services.tts_service import _group_words_into_cues
    words = [
        WordTiming("Neutron", 100, 400),
        WordTiming("stars", 420, 800),
        WordTiming("spin", 820, 1200),
    ]
    cues = _group_words_into_cues(words, max_words=3)
    ass_sample = tmp_path / "karaoke.ass"
    write_ass_and_srt(cues, ass_sample, tmp_path / "karaoke.srt")
    ass_body = ass_sample.read_text(encoding="utf-8")
    assert "\\kf" in ass_body
    assert "&H0040FFD5" in ass_body

    # Test QC rejects low real-photo coverage and routes to researcher
    low_photo_qc = asyncio.run(
        QualityControlAgent(db).run(
            job_id,
            out_mp4,
            ass_path,
            fc,
            script=script,
            visuals=[{"license": "CC0-PROCEDURAL"} for _ in range(8)],
        )
    )
    assert low_photo_qc["passed"] is False
    assert low_photo_qc["route_to"] == "researcher"

    # Test QC passes with sufficient real verified photos
    qc = asyncio.run(
        QualityControlAgent(db).run(
            job_id,
            out_mp4,
            ass_path,
            fc,
            script=script,
            visuals=[{"license": "PUBLIC DOMAIN"} for _ in range(6)] + [{"license": "CC0-PROCEDURAL"} for _ in range(2)],
        )
    )
    insp = qc["inspection"]
    assert insp["width"] == 1080
    assert insp["height"] == 1920
    assert insp["fps"] >= 29.0
    assert 30.0 <= insp["duration_seconds"] <= 60.0
    assert "h264" in insp["vcodec"]
    assert "aac" in insp["acodec"]
    assert insp["mean_volume_db"] > -48.0
    assert qc["passed"] is True
    assert qc["checklist"]["fps_30"] is True
    assert qc["checklist"]["real_photos_sufficient"] is True

    db.record_video_performance(
        job_id=job_id,
        niche="Science",
        hook_style="mystery",
        duration_seconds=insp["duration_seconds"],
        views=1200,
        likes=95,
        comments=14,
    )
    insights = db.get_learning_insights()
    assert insights["best_hook_style"] == "mystery"
    assert insights["tracked_videos"] == 1


def test_dashboard_and_security_api() -> None:
    with TestClient(app) as client:
        r = client.get("/")
        assert r.status_code == 200
        assert "Curious Byte" in r.text
        assert client.get("/static/cb-logo.png").status_code == 200
        assert client.get("/manifest.webmanifest").status_code == 200
        assert client.get("/sw.js").status_code == 200
        assert client.get("/CuriousByte.apk").status_code == 200
        for btn_id in ("btn-start", "btn-pause", "btn-resume", "btn-stop", "btn-generate", "btn-upload-queue", "btn-reports"):
            assert btn_id in r.text

        dash = client.get("/api/dashboard")
        assert dash.status_code == 200
        body = dash.json()
        assert len(body["agents"]) == 11
        assert body["youtube_auth"]["autonomous_publishing_enabled"] is False

        # Security gate: cannot enable autonomous publishing without OAuth
        resp = client.put("/api/settings", json={"autonomous_publishing_enabled": True})
        assert resp.status_code == 400

        # Factory state lifecycle
        assert client.post("/api/factory/start").json()["factory_state"] == "RUNNING"
        assert client.post("/api/factory/pause").json()["factory_state"] == "PAUSED"
        assert client.post("/api/factory/resume").json()["factory_state"] == "RUNNING"
        assert client.post("/api/factory/stop").json()["factory_state"] == "STOPPED"

        # Generate report endpoint
        rep = client.post("/api/reports/generate")
        assert rep.status_code == 200
        assert rep.json()["ok"] is True


def test_video_range_streaming(tmp_path: Path, monkeypatch) -> None:
    import app.main as main_mod

    temp_db = Database(db_path=tmp_path / "stream.db")
    monkeypatch.setattr(main_mod, "db", temp_db)

    fake_mp4 = tmp_path / "sample.mp4"
    fake_mp4.write_bytes(b"0123456789ABCDEF" * 64)
    jid = temp_db.create_job(niche="Science", topic="Range Test")
    temp_db.update_job(jid, status="COMPLETED", video_path=str(fake_mp4))

    with TestClient(app) as client:
        head = client.head(f"/api/jobs/{jid}/video")
        assert head.status_code == 200
        assert head.headers.get("accept-ranges") == "bytes"
        assert "inline" in head.headers.get("content-disposition", "")

        part = client.get(f"/api/jobs/{jid}/video", headers={"Range": "bytes=0-127"})
        assert part.status_code == 206
        assert part.headers.get("content-range") == f"bytes 0-127/{len(fake_mp4.read_bytes())}"
        assert len(part.content) == 128
