"""AI Fact Checker: verifies script accuracy against source material and blocks misinformation."""

from __future__ import annotations

import re
from typing import Any, Dict, Set

from app.agents.base import BaseAgent
from app.services.ollama_client import ollama_client


BANNED_HYPE_PHRASES = (
    "100% proven cure",
    "doctors hate this",
    "secret government conspiracy",
    "guaranteed to make you rich",
    "miracle cure",
)


def _extract_keywords(text: str) -> Set[str]:
    words = re.findall(r"[a-zA-Z]{4,}", text.lower())
    stop = {"this", "that", "with", "from", "have", "they", "were", "what", "when", "about", "there", "their", "which", "would", "could", "most", "more", "than", "into", "because"}
    return {w for w in words if w not in stop}


class FactCheckerAgent(BaseAgent):
    agent_id = "fact_checker"

    async def run(self, job_id: int, strategy: Dict[str, Any], script: Dict[str, Any]) -> Dict[str, Any]:
        self.start(job_id, f"Fact-checking script against verified source for '{strategy['topic']}'...")

        narration = script.get("narration", "")
        source_summary = strategy.get("source_summary", "")

        # 1. Policy / anti-clickbait check
        lower_narr = narration.lower()
        for phrase in BANNED_HYPE_PHRASES:
            if phrase in lower_narr:
                result = {
                    "passed": False,
                    "reason": f"Script contains sensationalist/misleading phrase: '{phrase}'",
                    "route_to": "scriptwriter",
                }
                self.fail(job_id, result["reason"], details=result)
                return result

        # 2. Grounding overlap check between script and verified source
        src_kw = _extract_keywords(source_summary + " " + strategy.get("topic", ""))
        scr_kw = _extract_keywords(narration)
        overlap = src_kw.intersection(scr_kw)
        overlap_ratio = len(overlap) / max(1, min(len(src_kw), len(scr_kw)))

        # 3. Lightweight LLM verification check
        prompt = (
            f"Verified Source:\n{source_summary[:700]}\n\n"
            f"Script:\n{narration}\n\n"
            "Does the script contradict the verified source or invent false facts?\n"
            'Reply ONLY JSON: {"accurate": true/false, "reason": "short explanation"}'
        )
        llm_check = await ollama_client.generate_json(
            prompt=prompt,
            system="You are a strict Fact Checker. Only mark accurate=false if there is a clear contradiction or hallucinated claim.",
            model=self.db.get_setting("ollama_model"),
            temperature=0.1,
            max_tokens=75,
        )

        llm_accurate = True
        llm_reason = "Consistent with verified source"
        if llm_check and isinstance(llm_check.get("accurate"), bool):
            llm_accurate = llm_check["accurate"]
            llm_reason = str(llm_check.get("reason") or llm_reason)

        passed = overlap_ratio >= 0.14 and (llm_accurate or overlap_ratio >= 0.28)
        result = {
            "passed": passed,
            "overlap_ratio": round(overlap_ratio, 3),
            "overlap_terms": sorted(list(overlap))[:12],
            "reason": llm_reason if passed else f"Low source grounding ({overlap_ratio:.2f}) or claim mismatch: {llm_reason}",
            "route_to": None if passed else "scriptwriter",
        }

        if passed:
            self.complete(job_id, f"Fact check passed (grounding={overlap_ratio:.2f})", details=result)
        else:
            self.fail(job_id, result["reason"], details=result)
        return result
