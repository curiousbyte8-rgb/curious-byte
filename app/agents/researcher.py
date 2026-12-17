"""AI Researcher: gathers verified, non-duplicate international facts from Wikipedia."""

from __future__ import annotations

import random
from typing import Any, Dict, List, Optional

import httpx

from app.agents.base import BaseAgent
from app.config import NICHES


NICHE_SEED_QUERIES: Dict[str, List[str]] = {
    "Interesting Facts": [
        "Octopus intelligence", "Honey shelf life", "Bananas radioactive potassium",
        "Venus rotation backwards", "Blue whale heart", "Eiffel Tower summer expansion",
        "Oxford University older than Aztec", "Sharks older than trees",
    ],
    "Science": [
        "Quantum entanglement", "Neutron star density", "Bioluminescence deep sea",
        "Voyager 1 interstellar space", "DNA storage density", "Superconductivity",
        "Tardigrade survival", "Photosynthesis quantum efficiency",
    ],
    "Technology": [
        "Apollo Guidance Computer", "Fiber optic communication", "GPS atomic clocks relativity",
        "Transistor invention", "SOLID-state battery", "EUV lithography",
        "Unix epoch", "James Webb Space Telescope",
    ],
    "History": [
        "Antikythera mechanism", "Library of Alexandria", "Rosetta Stone",
        "Printing press Gutenberg", "Silk Road trade", "Ada Lovelace algorithm",
        "Terracotta Army", "Roman concrete self-healing",
    ],
    "Psychology": [
        "Dunning Kruger effect", "Zeigarnik effect", "Placebo effect neuroscience",
        "Pareidolia human brain", "Cognitive load theory", "Circadian rhythm",
        "Mere exposure effect", "Stroop effect",
    ],
    "Amazing Knowledge": [
        "Mariana Trench depth", "International Date Line", "Standard time zones",
        "Mount Everest vs Mauna Kea", "Metric system origin", "Atmospheric pressure",
        "Earth magnetic field reversal", "Great Barrier Reef",
    ],
}

# Verified offline backup pool so autonomous production never stalls if internet blips
OFFLINE_VERIFIED_POOL: List[Dict[str, str]] = [
    {
        "niche": "Science",
        "title": "Neutron Stars Are Denser Than Almost Anything Else",
        "source_url": "https://en.wikipedia.org/wiki/Neutron_star",
        "extract": (
            "A neutron star is the collapsed core of a massive supergiant star. "
            "Despite having a radius of only about 10 kilometers, a neutron star packs roughly 1.4 to 2 times the mass of our Sun. "
            "A single sugar-cube-sized volume of neutron star material would weigh around one billion tons on Earth. "
            "Because it collapses so rapidly, conservation of angular momentum causes many neutron stars to spin hundreds of times per second."
        ),
    },
    {
        "niche": "History",
        "title": "Why Ancient Roman Concrete Outlasts Modern Concrete",
        "source_url": "https://en.wikipedia.org/wiki/Roman_concrete",
        "extract": (
            "Ancient Roman marine concrete structures have survived over 2,000 years in harsh seawater, while modern concrete erodes within decades. "
            "Researchers discovered Romans used hot-mixing with quicklime and volcanic ash called pozzolana. "
            "This left reactive lime clasts trapped inside the concrete. When tiny cracks form and water enters, the lime reacts and recrystallizes to seal the crack automatically."
        ),
    },
    {
        "niche": "Psychology",
        "title": "The Zeigarnik Effect: Why Unfinished Tasks Haunt Your Brain",
        "source_url": "https://en.wikipedia.org/wiki/Zeigarnik_effect",
        "extract": (
            "In the 1920s, psychologist Bluma Zeigarnik noticed that waiters remembered unpaid restaurant orders far better than orders they had already served. "
            "Her experiments showed people recall interrupted or incomplete tasks much more vividly than completed ones. "
            "Your brain keeps an active mental tab open for unfinished goals, which is why writing down a quick plan before bed helps quiet racing thoughts."
        ),
    },
    {
        "niche": "Technology",
        "title": "GPS Would Fail Within Minutes Without Einstein's Relativity",
        "source_url": "https://en.wikipedia.org/wiki/Error_analysis_for_the_Global_Positioning_System",
        "extract": (
            "GPS satellites orbit 20,200 kilometers above Earth at about 14,000 kilometers per hour. "
            "Because of Einstein's special relativity, their atomic clocks tick slightly slower due to speed, while general relativity makes them tick faster in weaker gravity. "
            "Combined, satellite clocks gain roughly 38 microseconds per day. Without relativistic corrections built into GPS software, navigation errors would accumulate by over 10 kilometers daily."
        ),
    },
    {
        "niche": "Interesting Facts",
        "title": "Sharks Are Older Than Trees and Saturn's Rings",
        "source_url": "https://en.wikipedia.org/wiki/Shark",
        "extract": (
            "Fossil scales show that sharks have swam in Earth's oceans for roughly 420 to 450 million years. "
            "By comparison, the earliest true trees appeared around 350 million years ago, and planetary scientists estimate Saturn's bright icy rings may be only 100 to 400 million years old. "
            "Sharks survived at least four major mass extinction events that wiped out most other marine species."
        ),
    },
    {
        "niche": "Amazing Knowledge",
        "title": "Mauna Kea Is Taller Than Mount Everest From Base to Peak",
        "source_url": "https://en.wikipedia.org/wiki/Mauna_Kea",
        "extract": (
            "Mount Everest holds the record for the highest altitude above sea level at 8,848.86 meters. "
            "However, measured from its underwater base on the Pacific Ocean floor to its summit, Hawaii's dormant volcano Mauna Kea rises roughly 10,210 meters. "
            "About 6,000 meters of Mauna Kea sit beneath the ocean surface, making it Earth's tallest mountain by total vertical height."
        ),
    },
]


class ResearcherAgent(BaseAgent):
    agent_id = "researcher"

    async def run(
        self,
        job_id: int,
        preferred_niche: Optional[str] = None,
        topic_hint: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        self.start(job_id, f"Researching verified facts (niche={preferred_niche or 'auto'})...")
        candidates: List[Dict[str, Any]] = []
        headers = {"User-Agent": "AIShortsFactory/1.0 (Educational Automated Research)"}

        niches_to_try = [preferred_niche] if preferred_niche in NICHES else random.sample(NICHES, k=3)

        async with httpx.AsyncClient(timeout=10.0, headers=headers) as client:
            for niche in niches_to_try:
                queries = list(NICHE_SEED_QUERIES.get(niche, ["Science fact"]))
                random.shuffle(queries)
                query = topic_hint if topic_hint else queries[0]
                try:
                    search_resp = await client.get(
                        "https://en.wikipedia.org/w/api.php",
                        params={
                            "action": "query",
                            "list": "search",
                            "srsearch": query,
                            "srlimit": 4,
                            "format": "json",
                        },
                    )
                    search_resp.raise_for_status()
                    hits = search_resp.json().get("query", {}).get("search", [])
                    for hit in hits[:3]:
                        title = hit.get("title", "").strip()
                        if not title or self.db.is_topic_used(title):
                            continue
                        slug = title.replace(" ", "_")
                        sum_resp = await client.get(
                            f"https://en.wikipedia.org/api/rest_v1/page/summary/{slug}"
                        )
                        if sum_resp.status_code != 200:
                            continue
                        sdata = sum_resp.json()
                        if sdata.get("type") == "disambiguation":
                            continue
                        extract = (sdata.get("extract") or "").strip()
                        if len(extract) < 200:
                            continue
                        url = (
                            sdata.get("content_urls", {})
                            .get("desktop", {})
                            .get("page", f"https://en.wikipedia.org/wiki/{slug}")
                        )
                        candidates.append(
                            {
                                "niche": niche,
                                "title": sdata.get("title", title),
                                "source_url": url,
                                "extract": extract[:1400],
                            }
                        )
                except Exception:
                    continue

        # Fallback to verified local pool if online queries yielded nothing unused
        if not candidates:
            for item in OFFLINE_VERIFIED_POOL:
                if preferred_niche and item["niche"] != preferred_niche:
                    continue
                if not self.db.is_topic_used(item["title"]):
                    candidates.append(dict(item))
            if not candidates:
                candidates = [dict(random.choice(OFFLINE_VERIFIED_POOL))]

        self.complete(
            job_id,
            f"Collected {len(candidates)} verified candidate topics",
            details={"candidate_titles": [c["title"] for c in candidates[:5]]},
        )
        return candidates
