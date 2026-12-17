"""AI Scriptwriter: writes 30-60s English YouTube Shorts scripts with a 3s hook & subtle CTA."""

from __future__ import annotations

import hashlib
import re
from typing import Any, Dict, List

from app.agents.base import BaseAgent
from app.services.ollama_client import ollama_client


HOOK_TEMPLATES: Dict[str, List[str]] = {
    "question": [
        "Have you ever wondered why {topic} breaks almost every rule we expect?",
        "Why does {topic} still puzzle experts around the world?",
        "What actually happens when you look closer at {topic}?",
        "Could {topic} completely change how you see everyday reality?",
    ],
    "shocking_fact": [
        "Most people walk right past {topic} without knowing what is really going on.",
        "Here is a verified fact about {topic} that sounds almost impossible.",
        "Wait until you hear what science proved about {topic}.",
        "One detail inside {topic} turns common sense upside down.",
    ],
    "mystery": [
        "Look closely at {topic}, because there is a hidden story inside.",
        "At first glance {topic} looks ordinary, until you see how it actually works.",
        "Something remarkable is happening behind {topic}, and few people notice it.",
        "For decades, {topic} hid a clue right in plain sight.",
    ],
}

REVELATION_BRIDGES: List[str] = [
    "Here is the surprising part.",
    "Even more remarkable,",
    "What makes this truly unforgettable is simple.",
    "And the real twist is backed by evidence.",
]

ENDING_TEMPLATES: List[str] = [
    "Did you already know this about {topic}, or did it catch you off guard? Tell us below.",
    "Which part of {topic} surprised you most? Share your thoughts in the comments.",
    "Would you like to see more deep dives like {topic}? Drop your answer below.",
    "Have you ever noticed {topic} in real life? Let us know in the comments.",
]


def _split_sentences(text: str) -> List[str]:
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    return [p.strip() for p in parts if len(p.strip()) > 12]


def _build_scenes_from_narration(
    topic: str,
    narration: str,
    visual_queries: List[str],
    target_scenes: int = 8,
) -> List[Dict[str, str]]:
    """Split narration into 8 dynamic 3.5-5s visual beats with focused 2-3 word labels."""
    words = narration.split()
    total_words = max(1, len(words))
    chunk_size = max(8, (total_words + target_scenes - 1) // target_scenes)
    beats: List[str] = []
    for i in range(0, total_words, chunk_size):
        beats.append(" ".join(words[i : i + chunk_size]))
    while len(beats) < target_scenes:
        beats.append(beats[-1] if beats else topic)
    beats = beats[:target_scenes]

    stop = {"about", "these", "those", "their", "there", "which", "would", "could", "really", "around", "because"}
    scenes: List[Dict[str, str]] = []
    for idx, beat in enumerate(beats):
        # Derive a crisp 2-word focal label from the beat itself (e.g. "NEUTRON STAR", "BILLION TONS")
        tokens = [
            re.sub(r"[^A-Za-z0-9]", "", w)
            for w in beat.split()
            if len(re.sub(r"[^A-Za-z0-9]", "", w)) >= 4 and w.lower() not in stop
        ]
        if idx == 0:
            label = "WAIT FOR IT"
        elif idx == target_scenes - 1:
            label = "WHAT DO YOU THINK?"
        elif len(tokens) >= 2:
            label = f"{tokens[0]} {tokens[1]}".upper()
        else:
            label = topic[:22].upper()

        scenes.append(
            {
                "headline": label[:26],
                "caption": beat[:110],
                "visual_query": visual_queries[idx % len(visual_queries)] if visual_queries else topic,
            }
        )
    return scenes


def _build_grounded_script(strategy: Dict[str, Any]) -> Dict[str, Any]:
    """Structured 5-part Shorts script (Hook -> Intro -> Story -> Revelation -> Ending) grounded in facts."""
    topic = strategy["topic"]
    hook_style = strategy.get("hook_style", "mystery")
    summary_sents = _split_sentences(strategy["source_summary"])
    while len(summary_sents) < 4:
        summary_sents.append(f"Researchers uncovered surprising details about {topic}.")

    seed = int(hashlib.md5(topic.encode("utf-8")).hexdigest()[:8], 16)
    hooks = HOOK_TEMPLATES.get(hook_style, HOOK_TEMPLATES["mystery"])
    hook = hooks[seed % len(hooks)].format(topic=topic)

    # 2. INTRODUCTION
    intro = summary_sents[0]
    # 3. STORYTELLING
    story = " ".join(summary_sents[1:3])
    # 4. REVELATION
    bridge = REVELATION_BRIDGES[(seed >> 3) % len(REVELATION_BRIDGES)]
    rev_core = summary_sents[3] if len(summary_sents) > 3 else summary_sents[-1]
    revelation = f"{bridge} {rev_core}"
    # 5. ENDING (comment-sparking question)
    ending = ENDING_TEMPLATES[(seed >> 5) % len(ENDING_TEMPLATES)].format(topic=topic)

    narration = " ".join([hook, intro, story, revelation, ending])

    # Keep 85-135 words (~33-52s natural spoken pacing)
    words = narration.split()
    if len(words) < 84 and len(summary_sents) > 4:
        revelation = f"{revelation} {summary_sents[4]}"
        narration = " ".join([hook, intro, story, revelation, ending])
    elif len(words) > 138:
        body = " ".join([hook, intro, story, revelation]).split()[:118]
        body_text = " ".join(body)
        if not body_text.endswith((".", "!", "?")):
            body_text += "."
        narration = f"{body_text} {ending}"

    queries = strategy.get("visual_queries") or [topic] * 8
    scenes = _build_scenes_from_narration(topic, narration, queries, target_scenes=8)
    return {
        "hook": hook,
        "intro": intro,
        "story": story,
        "revelation": revelation,
        "ending": ending,
        "narration": narration,
        "cta": ending,
        "scenes": scenes,
    }


class ScriptwriterAgent(BaseAgent):
    agent_id = "scriptwriter"

    async def run(
        self,
        job_id: int,
        strategy: Dict[str, Any],
        revision_feedback: str = "",
    ) -> Dict[str, Any]:
        self.start(job_id, f"Writing 5-part English Shorts script for '{strategy['topic']}'...")

        feedback_block = f"\nFix this issue from review: {revision_feedback}" if revision_feedback else ""
        prompt = (
            f"Write a natural 95-120 word spoken English YouTube Shorts script.\n"
            f"Topic: {strategy['topic']}\n"
            f"Hook angle: {strategy['hook_angle']}\n"
            f"Verified facts (use ONLY these facts):\n"
            f"{strategy['source_summary'][:900]}\n"
            f"{feedback_block}\n\n"
            "Required 5-part structure:\n"
            "- HOOK (0-3s): short curiosity sentence.\n"
            "- INTRODUCTION: introduce the mystery or subject.\n"
            "- STORYTELLING: clear logical explanation in short spoken sentences.\n"
            "- REVELATION: the most fascinating verified fact.\n"
            "- ENDING: thought-provoking question to spark comments.\n"
            "Return JSON with keys: hook, narration, ending, scenes (array of 8 objects with headline, caption).\n"
        )

        ai_out = await ollama_client.generate_json(
            prompt=prompt,
            system="You are an international media Scriptwriter. Use short, natural human English—never robotic.",
            model=self.db.get_setting("ollama_model"),
            max_tokens=240,
        )

        fallback = _build_grounded_script(strategy)
        narration = ""
        if ai_out and isinstance(ai_out.get("narration"), str):
            narration = " ".join(ai_out["narration"].split())

        word_count = len(narration.split())
        if word_count < 80 or word_count > 148:
            script_data = fallback
            used_mode = "structured_5part_grounded"
        else:
            queries = strategy.get("visual_queries") or [strategy["topic"]] * 8
            clean_scenes = _build_scenes_from_narration(
                strategy["topic"], narration, queries, target_scenes=8
            )
            scenes = ai_out.get("scenes") if isinstance(ai_out.get("scenes"), list) else []
            for idx in range(min(len(scenes), len(clean_scenes))):
                raw_sc = scenes[idx]
                if isinstance(raw_sc, dict) and raw_sc.get("headline"):
                    clean_scenes[idx]["headline"] = str(raw_sc["headline"])[:26].upper()
            ending = str(ai_out.get("ending") or ai_out.get("cta") or fallback["ending"])
            script_data = {
                "hook": str(ai_out.get("hook") or _split_sentences(narration)[0]),
                "narration": narration,
                "ending": ending,
                "cta": ending,
                "scenes": clean_scenes,
            }
            used_mode = "ollama_qwen"

        script_data["word_count"] = len(script_data["narration"].split())
        script_data["hook_style"] = strategy.get("hook_style", "mystery")
        script_data["generation_mode"] = used_mode

        self.complete(
            job_id,
            f"5-part script ready ({script_data['word_count']} words, mode={used_mode})",
            details={"word_count": script_data["word_count"], "mode": used_mode},
        )
        return script_data
