"""AI Visual Designer: prepares 1080x1920 copyright-safe visuals matching script scenes."""

from __future__ import annotations

from typing import Any, Dict, List

from app.agents.base import BaseAgent
from app.config import settings
from app.services.visual_service import build_scene_visuals


class VisualDesignerAgent(BaseAgent):
    agent_id = "visual_designer"

    async def run(self, job_id: int, niche: str, topic: str, script: Dict[str, Any]) -> List[Dict[str, Any]]:
        scenes = script.get("scenes") or []
        self.start(job_id, f"Designing {len(scenes)} copyright-safe 1080x1920 visuals...")

        out_dir = settings.media_dir / f"job_{job_id}" / "scenes"
        assets = await build_scene_visuals(
            output_dir=out_dir,
            niche=niche,
            topic=topic,
            scenes=scenes,
        )

        serialized = [
            {
                "scene_index": a.scene_index,
                "image_path": str(a.image_path),
                "headline": a.headline,
                "license": a.license_info,
                "attribution": a.source_attribution,
                "relevance_score": a.relevance_score,
                "matched_description": a.matched_description,
            }
            for a in assets
        ]
        avg_score = round(sum(a.relevance_score for a in assets) / max(1, len(assets)), 2)
        self.complete(
            job_id,
            f"Prepared {len(serialized)} relevance-scored visuals (avg score={avg_score})",
            details={"avg_relevance_score": avg_score, "licenses": [a["license"] for a in serialized]},
        )
        return serialized
