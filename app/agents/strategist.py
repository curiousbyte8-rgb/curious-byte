"""AI Content Strategist: selects highest-potential topic, avoids repetition, plans hook angle."""

from __future__ import annotations

import re
from typing import Any, Dict, List

from app.agents.base import BaseAgent
from app.services.ollama_client import ollama_client


def _extract_visual_keywords(topic: str, summary: str, target_count: int = 8) -> List[str]:
    """Derive distinct visual search queries from topic and factual summary."""
    stop = {
        "about", "after", "again", "against", "almost", "along", "around", "because",
        "before", "being", "between", "called", "could", "during", "every", "first",
        "found", "their", "there", "these", "thing", "think", "those", "through",
        "under", "using", "where", "which", "while", "whose", "within", "without", "would",
    }
    words = re.findall(r"[A-Za-z][a-zA-Z0-9\-]{3,}", f"{topic} {summary}")
    queries: List[str] = [topic]
    seen = {topic.lower()}
    # Prefer capitalized proper nouns / scientific terms first, then general keywords
    for w in words:
        lw = w.lower()
        if lw in stop or lw in seen:
            continue
        seen.add(lw)
        queries.append(f"{topic.split()[0]} {w}" if len(topic.split()) > 1 else w)
        if len(queries) >= target_count:
            break
    while len(queries) < target_count:
        queries.append(f"{topic} {len(queries) + 1}")
    return queries[:target_count]


class ContentStrategistAgent(BaseAgent):
    agent_id = "content_strategist"

    async def run(self, job_id: int, candidates: List[Dict[str, Any]]) -> Dict[str, Any]:
        self.start(job_id, f"Evaluating {len(candidates)} candidate topics for Shorts potential...")

        recent_used = self.db.get_recent_used_topics(limit=25)
        insights = self.db.get_learning_insights()
        recent_niches = insights.get("recent_niches", [])

        # Prefer candidates whose topic hasn't been used AND whose niche wasn't just produced
        filtered = [
            c for c in candidates
            if c["title"].lower().strip() not in recent_used and not self.db.is_topic_used(c["title"])
        ]
        fresh_niche = [c for c in filtered if c["niche"] not in recent_niches[:2]]
        chosen = (fresh_niche or filtered or candidates)[0]
        preferred_hook_style = insights.get("best_hook_style", "mystery")

        prompt = (
            f"Topic: {chosen['title']}\n"
            f"Niche: {chosen['niche']}\n"
            f"Preferred hook style from analytics: {preferred_hook_style}\n"
            f"Fact summary: {chosen['extract'][:600]}\n\n"
            "Return JSON with keys:\n"
            '- "hook_angle": 1 punchy 0-3s opening hook (under 14 words)\n'
            '- "hook_style": one of ["mystery", "question", "shocking_fact"]\n'
            '- "target_emotion": one of ["awe", "curiosity", "surprise"]\n'
            '- "visual_queries": array of 8 specific 2-3 word photo search keywords matching the story\n'
        )
        strategy = await ollama_client.generate_json(
            prompt=prompt,
            system="You are a YouTube Shorts Content Strategist targeting an international English audience.",
            model=self.db.get_setting("ollama_model"),
            max_tokens=160,
        )

        visual_queries: List[str] = []
        if strategy and isinstance(strategy.get("visual_queries"), list):
            for q in strategy["visual_queries"]:
                qs = str(q).strip()
                if qs and qs not in visual_queries:
                    visual_queries.append(qs)
        fallback_queries = _extract_visual_keywords(chosen["title"], chosen["extract"], target_count=8)
        for fq in fallback_queries:
            if len(visual_queries) >= 8:
                break
            if fq not in visual_queries:
                visual_queries.append(fq)

        result = {
            "niche": chosen["niche"],
            "topic": chosen["title"],
            "source_url": chosen["source_url"],
            "source_summary": chosen["extract"],
            "hook_angle": (strategy or {}).get("hook_angle") or f"The surprising truth behind {chosen['title']}",
            "hook_style": (strategy or {}).get("hook_style") or preferred_hook_style,
            "target_emotion": (strategy or {}).get("target_emotion") or "curiosity",
            "visual_queries": visual_queries,
        }

        self.complete(
            job_id,
            f"Selected topic '{result['topic']}' ({result['niche']}, hook={result['hook_style']})",
            details={"hook_angle": result["hook_angle"], "hook_style": result["hook_style"]},
        )
        return result
