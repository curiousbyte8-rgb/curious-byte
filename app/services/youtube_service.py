"""YouTube Data API v3 OAuth 2.0 authentication, resumable upload, and channel stats."""

from __future__ import annotations

import json
import os
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload

from app.config import settings
from app.security import SecretVault, redact_secrets

# Allow localhost HTTP redirect for local OAuth 2.0 installed-app web callback
os.environ.setdefault("OAUTHLIB_INSECURE_TRANSPORT", "1")

SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
]


class YouTubeService:
    """Manages OAuth 2.0 credentials, safe resumable uploads, and channel stats."""

    def __init__(self) -> None:
        self.vault = SecretVault(settings.secrets_dir)
        self._pending_flows: Dict[str, Dict[str, Any]] = {}

    def has_client_secrets(self) -> bool:
        return settings.client_secrets_path.exists()

    def save_client_secrets_raw(self, raw_json: str) -> None:
        parsed = json.loads(raw_json)
        if "installed" not in parsed and "web" not in parsed:
            raise ValueError("Invalid client_secret.json: missing 'installed' or 'web' key.")
        settings.client_secrets_path.parent.mkdir(parents=True, exist_ok=True)
        settings.client_secrets_path.write_text(json.dumps(parsed, indent=2), encoding="utf-8")
        try:
            os.chmod(settings.client_secrets_path, 0o600)
        except OSError:
            pass

    def _load_credentials(self) -> Optional[Credentials]:
        payload = self.vault.load_encrypted_json(settings.encrypted_token_path)
        if not payload:
            return None
        creds = Credentials.from_authorized_user_info(payload, SCOPES)
        if creds and creds.expired and creds.refresh_token:
            try:
                creds.refresh(Request())
                self._save_credentials(creds)
            except Exception:
                return None
        return creds if creds and creds.valid else None

    def _save_credentials(self, creds: Credentials) -> None:
        data = json.loads(creds.to_json())
        self.vault.save_encrypted_json(settings.encrypted_token_path, data)

    def is_authenticated(self) -> bool:
        return self._load_credentials() is not None

    def disconnect(self) -> None:
        self.vault.delete_secret(settings.encrypted_token_path)

    def create_auth_url(self, redirect_uri: Optional[str] = None) -> str:
        if not self.has_client_secrets():
            raise FileNotFoundError(
                "client_secret.json not found. Upload your Google OAuth 2.0 client_secret.json in Settings first."
            )
        resolved_redirect = redirect_uri or settings.youtube_redirect_uri
        flow = Flow.from_client_secrets_file(
            str(settings.client_secrets_path),
            scopes=SCOPES,
            redirect_uri=resolved_redirect,
        )
        auth_url, state = flow.authorization_url(
            access_type="offline",
            include_granted_scopes="true",
            prompt="consent",
        )
        self._pending_flows[state] = {
            "flow": flow,
            "code_verifier": getattr(flow, "code_verifier", None),
            "redirect_uri": resolved_redirect,
        }
        return auth_url

    def handle_oauth_callback(self, state: str, authorization_response_url: str) -> Dict[str, Any]:
        entry = self._pending_flows.pop(state, None)
        if not entry:
            raise ValueError("Invalid or expired OAuth state. Please restart Sign in with Google.")
        flow: Flow = entry["flow"]
        if entry.get("code_verifier"):
            flow.code_verifier = entry["code_verifier"]
        resolved_redirect = entry.get("redirect_uri", "")
        if resolved_redirect.startswith("https://") and authorization_response_url.startswith("http://"):
            authorization_response_url = "https://" + authorization_response_url[len("http://"):]
        flow.fetch_token(authorization_response=authorization_response_url)
        creds = flow.credentials
        self._save_credentials(creds)
        stats = self.fetch_channel_stats()
        return stats

    def fetch_channel_stats(self) -> Dict[str, Any]:
        creds = self._load_credentials()
        if not creds:
            return {"connected": False}
        youtube = build("youtube", "v3", credentials=creds, cache_discovery=False)
        ch_resp = youtube.channels().list(part="snippet,statistics", mine=True).execute()
        items = ch_resp.get("items", [])
        if not items:
            return {"connected": True, "channel_title": "Authorized Channel", "subscribers": 0, "total_views": 0, "total_likes": 0, "video_count": 0}
        ch = items[0]
        stats = ch.get("statistics", {})
        channel_id = ch.get("id")
        channel_title = ch.get("snippet", {}).get("title", "YouTube Channel")

        # Optional aggregate likes across latest up to 20 uploaded videos
        total_likes = 0
        try:
            search_resp = youtube.search().list(
                part="id", forMine=True, type="video", maxResults=20, order="date"
            ).execute()
            vids = [it["id"]["videoId"] for it in search_resp.get("items", []) if it.get("id", {}).get("videoId")]
            if vids:
                v_resp = youtube.videos().list(part="statistics", id=",".join(vids)).execute()
                for v in v_resp.get("items", []):
                    total_likes += int(v.get("statistics", {}).get("likeCount", 0))
        except Exception:
            pass

        return {
            "connected": True,
            "channel_id": channel_id,
            "channel_title": channel_title,
            "subscribers": int(stats.get("subscriberCount", 0)),
            "total_views": int(stats.get("viewCount", 0)),
            "total_likes": total_likes,
            "video_count": int(stats.get("videoCount", 0)),
        }

    def fetch_videos_statistics(self, video_ids: List[str]) -> Dict[str, Dict[str, int]]:
        """Fetch views, likes, and comments for individual uploaded videos."""
        creds = self._load_credentials()
        if not creds or not video_ids:
            return {}
        youtube = build("youtube", "v3", credentials=creds, cache_discovery=False)
        out: Dict[str, Dict[str, int]] = {}
        for i in range(0, len(video_ids), 25):
            batch = [vid for vid in video_ids[i : i + 25] if vid]
            if not batch:
                continue
            resp = youtube.videos().list(part="statistics", id=",".join(batch)).execute()
            for item in resp.get("items", []):
                vid = item.get("id")
                st = item.get("statistics", {})
                if vid:
                    out[vid] = {
                        "views": int(st.get("viewCount", 0)),
                        "likes": int(st.get("likeCount", 0)),
                        "comments": int(st.get("commentCount", 0)),
                    }
        return out

    def upload_video(
        self,
        video_path: Path,
        title: str,
        description: str,
        tags: List[str],
        privacy_status: str = "public",
        publish_at_iso: Optional[str] = None,
        max_retries: int = 3,
    ) -> Dict[str, Any]:
        """Upload vertical MP4 to YouTube Data API v3 with resumable upload and safe retries."""
        creds = self._load_credentials()
        if not creds:
            raise PermissionError("YouTube OAuth 2.0 is not authenticated.")
        if not video_path.exists():
            raise FileNotFoundError(f"Video file not found: {video_path}")

        youtube = build("youtube", "v3", credentials=creds, cache_discovery=False)

        status_body: Dict[str, Any] = {
            "privacyStatus": privacy_status,
            "selfDeclaredMadeForKids": False,
        }
        if publish_at_iso and privacy_status == "private":
            status_body["publishAt"] = publish_at_iso

        body = {
            "snippet": {
                "title": title[:100],
                "description": description[:4900],
                "tags": tags[:15],
                "categoryId": "27",  # Education
                "defaultLanguage": "en",
                "defaultAudioLanguage": "en",
            },
            "status": status_body,
        }

        media = MediaFileUpload(
            str(video_path),
            mimetype="video/mp4",
            chunksize=1024 * 1024,
            resumable=True,
        )
        request = youtube.videos().insert(part="snippet,status", body=body, media_body=media)

        attempt = 0
        response = None
        while response is None:
            try:
                _, response = request.next_chunk()
            except HttpError as err:
                attempt += 1
                if err.resp.status in (500, 502, 503, 504) and attempt <= max_retries:
                    time.sleep(min(2 ** attempt, 16))
                    continue
                raise RuntimeError(redact_secrets(f"YouTube API error ({err.resp.status}): {err}")) from err
            except Exception as err:
                attempt += 1
                if attempt <= max_retries:
                    time.sleep(min(2 ** attempt, 16))
                    continue
                raise RuntimeError(redact_secrets(f"Upload failed: {err}")) from err

        video_id = response.get("id")
        return {
            "youtube_video_id": video_id,
            "youtube_url": f"https://www.youtube.com/shorts/{video_id}",
            "privacy_status": privacy_status,
        }


youtube_service = YouTubeService()
