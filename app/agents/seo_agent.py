"""AI YouTube SEO Specialist: creates English CTR title, description, tags, and hashtags."""

from __future__ import annotations

from typing import Any, Dict, List

from app.agents.base import BaseAgent
from app.services.ollama_client import ollama_client


class SEOSpecialistAgent(BaseAgent):
    agent_id = "seo_specialist"

    async def run(
        self,
        job_id: int,
        niche: str,
        topic: str,
        source_url: str,
        script: Dict[str, Any],
    ) -> Dict[str, Any]:
        self.start(job_id, f"Generating YouTube SEO metadata for '{topic}'...")

        prompt = (
            f"Topic: {topic}\nNiche: {niche}\nHook: {script.get('hook', '')}\n\n"
            "Generate YouTube Shorts SEO metadata in English.\n"
            "Return JSON with:\n"
            '- "title": engaging English title under 80 characters\n'
            '- "hashtags": array of 4 relevant hashtags (starting with #)\n'
            '- "tags": array of 8 concise search keywords\n'
        )
        ai_seo = await ollama_client.generate_json(
            prompt=prompt,
            system="You are a YouTube Shorts SEO Specialist for an international English channel.",
            model=self.db.get_setting("ollama_model"),
            max_tokens=180,
        )

        raw_title = (ai_seo or {}).get("title") or f"{topic}: The Surprising Truth"
        title = str(raw_title).strip()
        if "#shorts" not in title.lower():
            if len(title) > 88:
                title = title[:85].rstrip() + "..."
            title = f"{title} #Shorts"

        niche_tag = "#" + "".join(w for w in niche.split() if w.isalnum())
        hashtags: List[str] = ["#Shorts", niche_tag, "#DidYouKnow", "#Facts"]
        if ai_seo and isinstance(ai_seo.get("hashtags"), list):
            for h in ai_seo["hashtags"]:
                hs = str(h).strip()
                if hs and not hs.startswith("#"):
                    hs = "#" + hs.replace(" ", "")
                if hs and hs not in hashtags:
                    hashtags.append(hs)
        hashtags = hashtags[:6]

        tags: List[str] = [niche, topic, "interesting facts", "science facts", "youtube shorts", "did you know"]
        if ai_seo and isinstance(ai_seo.get("tags"), list):
            for t in ai_seo["tags"]:
                ts = str(t).strip()
                if ts and ts not in tags:
                    tags.append(ts)
        tags = tags[:12]

        description = (
            f"{script.get('hook', topic)}\n\n"
            f"Topic: {topic} ({niche})\n"
            f"Verified Reference: {source_url}\n\n"
            f"{' '.join(hashtags)}"
        )

        seo = {
            "title": title[:100],
            "description": description,
            "hashtags": hashtags,
            "tags": tags,
        }
        self.complete(job_id, f"SEO metadata ready: {seo['title']}", details=seo)
        return seo
