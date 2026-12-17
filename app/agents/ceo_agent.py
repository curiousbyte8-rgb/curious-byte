"""AI CEO / Factory Director: supervises divisions, enforces daily targets, and writes reports."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict

from app.agents.base import BaseAgent
from app.config import settings
from app.database import local_today_str


def _matches_local_date(iso_ts: str | None, target_date: str) -> bool:
    if not iso_ts:
        return False
    try:
        dt = datetime.fromisoformat(iso_ts.replace("Z", "+00:00"))
        if dt.tzinfo is not None:
            dt = dt.astimezone()
        return dt.strftime("%Y-%m-%d") == target_date
    except ValueError:
        return iso_ts.startswith(target_date)


class CEODirectorAgent(BaseAgent):
    agent_id = "ceo_director"

    def record_executive_decision(self, job_id: Optional[int], decision: str) -> None:
        self.start(job_id, decision)
        self.complete(job_id, decision)

    def generate_daily_report(self, report_date: str | None = None) -> Dict[str, Any]:
        target_date = report_date or local_today_str()
        self.start(None, f"Compiling CEO Daily Production Report for {target_date}...")

        jobs = self.db.list_jobs(limit=200)
        day_jobs = [j for j in jobs if _matches_local_date(j.get("created_at"), target_date)]

        produced = sum(1 for j in day_jobs if j.get("video_path"))
        uploaded = sum(1 for j in day_jobs if j.get("youtube_video_id"))
        failed = sum(1 for j in day_jobs if j.get("status") in ("FAILED", "UPLOAD_FAILED"))
        qc_rejected = sum(1 for j in day_jobs if j.get("status") == "QC_REJECTED")
        target_daily = int(self.db.get_setting("videos_per_day", str(settings.default_videos_per_day)))

        lines = [
            f"# Curious Byte — Daily CEO Report ({target_date})",
            "",
            f"- **Factory Target:** {target_daily} Shorts/day",
            f"- **Videos Produced:** {produced}",
            f"- **Videos Uploaded:** {uploaded}",
            f"- **QC Rejections:** {qc_rejected}",
            f"- **Failed Jobs:** {failed}",
            "",
            "## Production Log",
        ]
        if not day_jobs:
            lines.append("- No production jobs recorded on this date.")
        else:
            for j in day_jobs:
                url = j.get("youtube_url") or "Local render only"
                lines.append(
                    f"- Job #{j['id']} | **{j.get('topic') or 'Pending'}** ({j.get('niche') or 'Auto'}) "
                    f"— Status: `{j['status']}` | Duration: `{j.get('duration_seconds') or 0}s` | {url}"
                )

        summary_md = "\n".join(lines)
        metrics = {
            "report_date": target_date,
            "target_daily": target_daily,
            "produced": produced,
            "uploaded": uploaded,
            "failed": failed,
            "qc_rejected": qc_rejected,
            "generated_at": datetime.now().isoformat(),
        }

        self.db.save_daily_report(
            report_date=target_date,
            produced_count=produced,
            uploaded_count=uploaded,
            failed_count=failed,
            qc_rejected_count=qc_rejected,
            summary_markdown=summary_md,
            metrics=metrics,
        )

        report_file = settings.reports_dir / f"ceo_report_{target_date}.md"
        report_file.write_text(summary_md, encoding="utf-8")

        self.complete(None, f"CEO Daily Report saved ({produced} produced, {uploaded} uploaded)", details=metrics)
        return {"report_date": target_date, "summary_markdown": summary_md, "metrics": metrics}
