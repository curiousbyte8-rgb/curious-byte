"""Shared agent execution wrapper for status tracking, logging, and SSE updates."""

from __future__ import annotations

from typing import Any, Dict, Optional

from app.database import Database
from app.events import event_bus


class BaseAgent:
    agent_id: str = "base"

    def __init__(self, db: Database) -> None:
        self.db = db

    def start(self, job_id: Optional[int], message: str) -> None:
        self.db.set_agent_state(self.agent_id, "WORKING", message, job_id=job_id)
        log_id = self.db.add_log(
            message=message,
            level="INFO",
            agent_id=self.agent_id,
            job_id=job_id,
            stage=self.agent_id,
        )
        event_bus.publish(
            "agent_update",
            {
                "agent_id": self.agent_id,
                "status": "WORKING",
                "job_id": job_id,
                "message": message,
                "log_id": log_id,
            },
        )

    def complete(self, job_id: Optional[int], message: str, details: Optional[Dict[str, Any]] = None) -> None:
        self.db.set_agent_state(
            self.agent_id, "IDLE", message, job_id=job_id, increment_run=True
        )
        log_id = self.db.add_log(
            message=message,
            level="SUCCESS",
            agent_id=self.agent_id,
            job_id=job_id,
            stage=self.agent_id,
            details=details,
        )
        event_bus.publish(
            "agent_update",
            {
                "agent_id": self.agent_id,
                "status": "IDLE",
                "job_id": job_id,
                "message": message,
                "log_id": log_id,
            },
        )

    def fail(self, job_id: Optional[int], message: str, details: Optional[Dict[str, Any]] = None) -> None:
        self.db.set_agent_state(
            self.agent_id, "ERROR", message, job_id=job_id, increment_failure=True
        )
        log_id = self.db.add_log(
            message=message,
            level="ERROR",
            agent_id=self.agent_id,
            job_id=job_id,
            stage=self.agent_id,
            details=details,
        )
        event_bus.publish(
            "agent_update",
            {
                "agent_id": self.agent_id,
                "status": "ERROR",
                "job_id": job_id,
                "message": message,
                "log_id": log_id,
            },
        )
