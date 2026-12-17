"""Lightweight sequential Ollama client tuned for 8GB RAM / Celeron-class hardware."""

from __future__ import annotations

import asyncio
import json
import re
from typing import Any, Dict, Optional

import httpx

from app.config import settings


class OllamaClient:
    """Single-model sequential Ollama HTTP client with JSON extraction."""

    def __init__(self) -> None:
        # Enforce strictly 1 concurrent inference call so RAM never spikes on 8 GB Windows 11.
        self._lock = asyncio.Lock()

    async def is_available(self) -> Dict[str, Any]:
        try:
            async with httpx.AsyncClient(timeout=4.0) as client:
                resp = await client.get(f"{settings.ollama_base_url}/api/tags")
                resp.raise_for_status()
                models = [m.get("name", "") for m in resp.json().get("models", [])]
                return {"available": True, "models": models}
        except Exception as exc:
            return {"available": False, "models": [], "error": str(exc)}

    async def generate_text(
        self,
        prompt: str,
        system: str = "",
        model: Optional[str] = None,
        temperature: float = 0.55,
        max_tokens: int = 500,
    ) -> Optional[str]:
        target_model = model or settings.ollama_model
        payload = {
            "model": target_model,
            "prompt": prompt,
            "system": system,
            "stream": False,
            "keep_alive": settings.ollama_keep_alive,
            "options": {
                "num_ctx": 1024,
                "num_predict": max_tokens,
                "temperature": temperature,
            },
        }
        async with self._lock:
            try:
                async with httpx.AsyncClient(timeout=float(settings.ollama_timeout_seconds)) as client:
                    resp = await client.post(
                        f"{settings.ollama_base_url}/api/generate",
                        json=payload,
                    )
                    resp.raise_for_status()
                    data = resp.json()
                    return (data.get("response") or "").strip()
            except Exception:
                return None

    async def generate_json(
        self,
        prompt: str,
        system: str = "",
        model: Optional[str] = None,
        temperature: float = 0.4,
        max_tokens: int = 550,
    ) -> Optional[Dict[str, Any]]:
        raw = await self.generate_text(
            prompt=prompt,
            system=system + "\nRespond ONLY with valid JSON. No markdown fences or extra commentary.",
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        if not raw:
            return None
        return extract_json_object(raw)


def extract_json_object(raw: str) -> Optional[Dict[str, Any]]:
    """Robustly parse JSON from small-model output."""
    text = raw.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
    if fence_match:
        text = fence_match.group(1)
    else:
        brace_match = re.search(r"\{.*\}", text, re.DOTALL)
        if brace_match:
            text = brace_match.group(0)
    try:
        parsed = json.loads(text)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        return None


ollama_client = OllamaClient()
