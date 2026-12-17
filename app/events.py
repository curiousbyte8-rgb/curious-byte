"""Lightweight in-process event bus for real-time SSE dashboard updates."""

from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from typing import Any, AsyncGenerator, Dict, Set


class EventBus:
    """Broadcasts production events to connected SSE clients."""

    def __init__(self) -> None:
        self._subscribers: Set[asyncio.Queue[str]] = set()

    def publish(self, event_type: str, payload: Dict[str, Any]) -> None:
        message = json.dumps(
            {
                "type": event_type,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "data": payload,
            }
        )
        dead: list[asyncio.Queue[str]] = []
        for queue in self._subscribers:
            try:
                queue.put_nowait(message)
            except asyncio.QueueFull:
                dead.append(queue)
        for q in dead:
            self._subscribers.discard(q)

    async def subscribe(self) -> AsyncGenerator[str, None]:
        queue: asyncio.Queue[str] = asyncio.Queue(maxsize=200)
        self._subscribers.add(queue)
        try:
            yield json.dumps(
                {
                    "type": "connected",
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "data": {"status": "stream_ready"},
                }
            )
            while True:
                msg = await queue.get()
                yield msg
        finally:
            self._subscribers.discard(queue)


event_bus = EventBus()
