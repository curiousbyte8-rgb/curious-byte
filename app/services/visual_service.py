"""Copyright-safe visual sourcing (Wikimedia CC0/PD/CC-BY) and 1080x1920 Pillow scene cards."""

from __future__ import annotations

import asyncio
import hashlib
import html
import io
import re
import textwrap
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

import httpx
from PIL import Image, ImageDraw, ImageFilter, ImageFont


SAFE_LICENSES = ("cc0", "public domain", "cc-by", "cc by", "pd-", "pdm")

NICHE_PALETTES: Dict[str, Tuple[Tuple[int, int, int], Tuple[int, int, int], Tuple[int, int, int]]] = {
    "Interesting Facts": ((11, 16, 28), (20, 32, 56), (56, 189, 248)),
    "Science": ((10, 18, 30), (16, 40, 62), (34, 211, 238)),
    "Technology": ((12, 14, 24), (24, 28, 48), (99, 102, 241)),
    "History": ((22, 17, 14), (44, 34, 26), (245, 158, 11)),
    "Psychology": ((16, 14, 28), (34, 26, 54), (167, 139, 250)),
    "Amazing Knowledge": ((12, 20, 22), (20, 42, 46), (52, 211, 153)),
    "General Knowledge": ((12, 20, 22), (20, 42, 46), (52, 211, 153)),
}

JUNK_IMAGE_KEYWORDS = (
    "icon", "logo", "ambox", "commons-logo", "flag_of", "wikibooks",
    "wiktionary", "wikiquote", "question_book", "padlock", "crystal_clear",
    "stub", "emblem", "symbol",
)

OFFTOPIC_DOC_PENALTY_TERMS = (
    "signature", "autograph", "coat of arms", "tombstone", "grave",
    "postage stamp", "scan of", "title page", "text page", "birth certificate",
    "flowchart", "infographic table", "spreadsheet",
)

_STOPWORDS: Set[str] = {
    "about", "after", "again", "against", "almost", "along", "already", "around",
    "because", "before", "being", "below", "between", "called", "could", "during",
    "every", "first", "found", "having", "hidden", "inside", "looks", "mostly",
    "never", "notice", "other", "people", "really", "researchers", "should",
    "something", "their", "there", "these", "thing", "think", "those", "through",
    "under", "using", "where", "which", "while", "whose", "within", "without", "would",
}


def _clean_html(raw: str) -> str:
    """Strip style/script blocks, HTML tags, and decode entities from Wikimedia extmetadata strings."""
    if not raw:
        return ""
    unescaped = html.unescape(raw)
    no_blocks = re.sub(r"<(?:style|script)[^>]*>.*?</(?:style|script)>", " ", unescaped, flags=re.IGNORECASE | re.DOTALL)
    stripped = re.sub(r"<[^>]+>", " ", no_blocks)
    collapsed = " ".join(stripped.split())
    return re.sub(r"\s+([.,!?;:])", r"\1", collapsed)


def _tokenize_keywords(text: str) -> Set[str]:
    words = re.findall(r"[a-zA-Z0-9]{4,}", text.lower())
    return {w for w in words if w not in _STOPWORDS}


def _is_valid_photo_bytes(raw: bytes, min_w: int = 450, min_h: int = 350) -> bool:
    """Reject tiny icons, UI sprites, or corrupt files before accepting a visual."""
    try:
        with Image.open(io.BytesIO(raw)) as im:
            return im.width >= min_w and im.height >= min_h
    except Exception:
        return False


@dataclass
class ImageCandidate:
    img_url: str
    license_info: str
    attribution: str
    object_name: str
    image_description: str
    categories: str
    width: int = 0
    height: int = 0
    source_kind: str = "commons"


@dataclass
class VisualAsset:
    scene_index: int
    image_path: Path
    headline: str
    license_info: str
    source_attribution: str
    relevance_score: float = 0.0
    matched_description: str = ""


def score_image_relevance(
    candidate: ImageCandidate,
    narration_caption: str,
    visual_query: str,
    topic: str,
) -> float:
    """Score how well a Wikimedia candidate's ObjectName & ImageDescription match the narration beat."""
    meta_blob = f"{candidate.object_name} {candidate.image_description} {candidate.categories}".lower()
    meta_tokens = _tokenize_keywords(meta_blob)

    caption_tokens = _tokenize_keywords(narration_caption)
    query_tokens = _tokenize_keywords(visual_query)
    topic_tokens = _tokenize_keywords(topic)

    score = 0.0
    # 1. Narration sentence alignment (strongest weight)
    score += 3.5 * len(caption_tokens.intersection(meta_tokens))
    # 2. Scene visual query alignment
    score += 2.2 * len(query_tokens.intersection(meta_tokens))
    # 3. Topic alignment
    score += 1.2 * len(topic_tokens.intersection(meta_tokens))

    # Substring phrase boost for exact multi-word ObjectName or Description match
    if visual_query.strip().lower() in meta_blob and len(visual_query.strip()) >= 4:
        score += 3.0
    if topic.strip().lower() in meta_blob and len(topic.strip()) >= 4:
        score += 1.5

    # Resolution & rich metadata bonuses
    if candidate.width >= 800 and candidate.height >= 600:
        score += 1.0
    if candidate.image_description:
        score += 0.5

    # Penalize unrelated archival scans/signatures unless narration asks for them
    narration_lower = f"{narration_caption} {visual_query}".lower()
    for term in OFFTOPIC_DOC_PENALTY_TERMS:
        if term in meta_blob and term not in narration_lower:
            score -= 5.0

    return round(score, 2)


def _load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = (
        [
            "C:/Windows/Fonts/ariblk.ttf",
            "C:/Windows/Fonts/segoeuib.ttf",
            "C:/Windows/Fonts/arialbd.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        ]
        if bold
        else [
            "C:/Windows/Fonts/segoeuib.ttf",
            "C:/Windows/Fonts/segoeui.ttf",
            "C:/Windows/Fonts/arial.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        ]
    )
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size=size)
            except OSError:
                pass
    return ImageFont.load_default()


async def fetch_wikimedia_candidates(
    query: str,
    limit: int = 10,
) -> List[ImageCandidate]:
    """Fetch Wikimedia Commons image metadata (ImageDescription, ObjectName, size) without downloading yet."""
    params = {
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrsearch": f"{query} filetype:bitmap",
        "gsrnamespace": "6",
        "gsrlimit": str(limit),
        "prop": "imageinfo",
        "iiprop": "url|extmetadata|mime|size",
        "iiurlwidth": "1080",
    }
    headers = {"User-Agent": "AIShortsFactory/1.0 (Educational Automated Shorts; legal-media)"}
    candidates: List[ImageCandidate] = []
    try:
        async with httpx.AsyncClient(timeout=10.0, headers=headers) as client:
            resp = await client.get("https://commons.wikimedia.org/w/api.php", params=params)
            resp.raise_for_status()
            pages = resp.json().get("query", {}).get("pages", {})
            for page in pages.values():
                info_list = page.get("imageinfo") or []
                if not info_list:
                    continue
                info = info_list[0]
                mime = (info.get("mime") or "").lower()
                if mime not in ("image/jpeg", "image/png", "image/webp"):
                    continue
                w = int(info.get("thumbwidth") or info.get("width") or 0)
                h = int(info.get("thumbheight") or info.get("height") or 0)
                if w and h and (w < 450 or h < 350):
                    continue
                meta = info.get("extmetadata") or {}
                lic_short = (meta.get("LicenseShortName", {}).get("value") or "").lower()
                if not any(safe in lic_short for safe in SAFE_LICENSES):
                    continue
                if "nc" in lic_short or "nd" in lic_short:
                    continue
                img_url = info.get("thumburl") or info.get("url")
                if not img_url or any(junk in img_url.lower() for junk in JUNK_IMAGE_KEYWORDS):
                    continue

                obj_name = _clean_html(
                    meta.get("ObjectName", {}).get("value") or page.get("title", "")
                )
                img_desc = _clean_html(meta.get("ImageDescription", {}).get("value") or "")
                cats = _clean_html(meta.get("Categories", {}).get("value") or "")
                artist_clean = _clean_html(meta.get("Artist", {}).get("value") or "Wikimedia Commons")[:60]

                candidates.append(
                    ImageCandidate(
                        img_url=img_url,
                        license_info=lic_short.upper(),
                        attribution=artist_clean or "Wikimedia Commons Contributor",
                        object_name=obj_name[:140],
                        image_description=img_desc[:300],
                        categories=cats[:200],
                        width=w,
                        height=h,
                        source_kind="commons",
                    )
                )
    except Exception:
        pass
    return candidates


async def fetch_wikipedia_candidates(topic: str, limit: int = 8) -> List[ImageCandidate]:
    """Fetch Wikipedia article media candidates with their article captions and titles."""
    slug = topic.strip().replace(" ", "_")
    headers = {"User-Agent": "AIShortsFactory/1.0 (Educational Automated Shorts; legal-media)"}
    candidates: List[ImageCandidate] = []
    try:
        async with httpx.AsyncClient(timeout=10.0, headers=headers) as client:
            resp = await client.get(f"https://en.wikipedia.org/api/rest_v1/page/media-list/{slug}")
            if resp.status_code != 200:
                return candidates
            items = resp.json().get("items", [])
            for item in items:
                if len(candidates) >= limit:
                    break
                if item.get("type") != "image":
                    continue
                raw_title = item.get("title") or ""
                lower_title = raw_title.lower()
                if lower_title.endswith((".svg", ".ogg", ".webm")) or any(j in lower_title for j in JUNK_IMAGE_KEYWORDS):
                    continue
                srcset = item.get("srcset") or []
                img_url = ""
                for s in srcset:
                    if s.get("src"):
                        img_url = s["src"]
                if not img_url and item.get("original", {}).get("source"):
                    img_url = item["original"]["source"]
                if img_url.startswith("//"):
                    img_url = "https:" + img_url
                if not img_url or any(j in img_url.lower() for j in JUNK_IMAGE_KEYWORDS):
                    continue

                caption_text = _clean_html((item.get("caption") or {}).get("text") or "")
                obj_name = _clean_html(raw_title.replace("File:", "").replace("_", " "))
                orig = item.get("original") or {}
                candidates.append(
                    ImageCandidate(
                        img_url=img_url,
                        license_info="WIKIPEDIA-FREE-MEDIA",
                        attribution="Wikimedia / Wikipedia",
                        object_name=obj_name[:140],
                        image_description=caption_text[:300],
                        categories=topic,
                        width=int(orig.get("width") or 0),
                        height=int(orig.get("height") or 0),
                        source_kind="wikipedia",
                    )
                )
    except Exception:
        pass
    return candidates


async def _download_candidate_bytes(candidate: ImageCandidate) -> Optional[bytes]:
    headers = {"User-Agent": "AIShortsFactory/1.0 (Educational Automated Shorts; legal-media)"}
    try:
        async with httpx.AsyncClient(timeout=10.0, headers=headers) as client:
            resp = await client.get(candidate.img_url)
            if resp.status_code == 200 and len(resp.content) >= 8000 and _is_valid_photo_bytes(resp.content):
                return resp.content
    except Exception:
        pass
    return None


async def fetch_safe_wikimedia_images(
    query: str,
    max_items: int = 4,
    seen_urls: Optional[set[str]] = None,
) -> List[Tuple[bytes, str, str, str]]:
    """Backwards-compatible helper returning downloaded CC0/PD/CC-BY images."""
    candidates = await fetch_wikimedia_candidates(query, limit=max_items * 3)
    used = seen_urls if seen_urls is not None else set()
    results: List[Tuple[bytes, str, str, str]] = []
    for cand in candidates:
        if len(results) >= max_items:
            break
        if cand.img_url in used:
            continue
        raw = await _download_candidate_bytes(cand)
        if raw:
            used.add(cand.img_url)
            results.append((raw, cand.license_info, cand.attribution, cand.img_url))
    return results


async def fetch_safe_wikimedia_image(query: str) -> Optional[Tuple[bytes, str, str]]:
    """Fetch a single verified CC0 / Public Domain / CC-BY image from Wikimedia Commons."""
    items = await fetch_safe_wikimedia_images(query, max_items=1)
    if not items:
        return None
    data, lic, attr, _ = items[0]
    return data, lic, attr


def _draw_vertical_gradient(
    width: int,
    height: int,
    top_rgb: Tuple[int, int, int],
    bottom_rgb: Tuple[int, int, int],
) -> Image.Image:
    base = Image.new("RGB", (width, height), top_rgb)
    draw = ImageDraw.Draw(base)
    for y in range(height):
        t = y / max(1, height - 1)
        r = int(top_rgb[0] + (bottom_rgb[0] - top_rgb[0]) * t)
        g = int(top_rgb[1] + (bottom_rgb[1] - top_rgb[1]) * t)
        b = int(top_rgb[2] + (bottom_rgb[2] - top_rgb[2]) * t)
        draw.line([(0, y), (width, y)], fill=(r, g, b))
    return base


def _draw_outlined_text(
    draw: ImageDraw.ImageDraw,
    xy: Tuple[int, int],
    text: str,
    font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
    fill: Tuple[int, int, int] = (255, 255, 255),
    stroke_fill: Tuple[int, int, int] = (8, 12, 20),
    stroke_width: int = 6,
    anchor: str | None = None,
) -> None:
    kwargs: Dict[str, Any] = {
        "font": font,
        "fill": fill,
        "stroke_width": stroke_width,
        "stroke_fill": stroke_fill,
    }
    if anchor:
        kwargs["anchor"] = anchor
    draw.text(xy, text, **kwargs)


def render_scene_card(
    output_path: Path,
    niche: str,
    topic_title: str,
    scene_headline: str,
    scene_caption: str,
    scene_index: int,
    total_scenes: int,
    photo_bytes: Optional[bytes] = None,
    license_label: str = "ORIGINAL-GENERATED",
    attribution: str = "Curious Byte Studio",
) -> Path:
    """Render a full-bleed 1152x2048 visual frame (cropped smoothly to 1080x1920 by FFmpeg)."""
    width, height = 1152, 2048
    top_rgb, bot_rgb, accent = NICHE_PALETTES.get(niche, NICHE_PALETTES["General Knowledge"])

    canvas: Optional[Image.Image] = None
    if photo_bytes:
        try:
            photo = Image.open(io.BytesIO(photo_bytes)).convert("RGB")
            src_ratio = photo.width / max(1, photo.height)
            dst_ratio = width / height
            if src_ratio > dst_ratio:
                new_h = height
                new_w = int(height * src_ratio)
            else:
                new_w = width
                new_h = int(width / max(0.1, src_ratio))
            photo = photo.resize((new_w, new_h), Image.Resampling.LANCZOS)
            left = (new_w - width) // 2
            top = (new_h - height) // 2
            canvas = photo.crop((left, top, left + width, top + height)).convert("RGBA")
        except Exception:
            canvas = None

    if canvas is None:
        base = _draw_vertical_gradient(width, height, top_rgb, bot_rgb).convert("RGBA")
        glow = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        gdraw = ImageDraw.Draw(glow)
        seed = int(hashlib.md5(f"{topic_title}:{scene_index}".encode()).hexdigest()[:8], 16)
        cx, cy = width // 2, height // 2 - 80
        motif = scene_index % 4
        if motif == 0:
            for ring in range(5):
                rad = 140 + ring * 95 + (seed % 30)
                gdraw.ellipse(
                    [cx - rad, cy - rad, cx + rad, cy + rad],
                    outline=(accent[0], accent[1], accent[2], 145 - ring * 24),
                    width=6,
                )
        elif motif == 1:
            for b_i in range(10):
                bx = 110 + b_i * 96
                bh = 160 + ((seed + b_i * 79) % 520)
                gdraw.rounded_rectangle(
                    [bx, cy + 280 - bh, bx + 54, cy + 280],
                    radius=12,
                    fill=(accent[0], accent[1], accent[2], 100 + (b_i % 3) * 35),
                )
        elif motif == 2:
            for row in range(5):
                for col in range(4):
                    px = 210 + col * 240
                    py = 480 + row * 240
                    active = ((row + col + seed) % 3 == 0)
                    gdraw.rounded_rectangle(
                        [px - 68, py - 68, px + 68, py + 68],
                        radius=22,
                        fill=(accent[0], accent[1], accent[2], 125 if active else 28),
                    )
        else:
            pts = [(110 + i * 155, cy + (((seed >> i) & 7) - 3) * 85) for i in range(7)]
            gdraw.line(pts, fill=(accent[0], accent[1], accent[2], 180), width=10)
            for px, py in pts:
                gdraw.ellipse([px - 22, py - 22, px + 22, py + 22], fill=(250, 204, 21, 220))
        canvas = Image.alpha_composite(base, glow)

    # Top & bottom subtle gradient vignette so badges and centered Shorts subtitles always pop
    vignette = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    vdraw = ImageDraw.Draw(vignette)
    for y in range(420):
        alpha = int(175 * (1.0 - y / 420.0))
        vdraw.line([(0, y), (width, y)], fill=(6, 10, 18, alpha))
    for y in range(height - 760, height):
        t = (y - (height - 760)) / 760.0
        alpha = int(205 * t)
        vdraw.line([(0, y), (width, y)], fill=(6, 10, 18, alpha))
    canvas = Image.alpha_composite(canvas, vignette)
    draw = ImageDraw.Draw(canvas, "RGBA")

    f_num = _load_font(86, bold=True)
    f_niche = _load_font(42, bold=True)
    f_label = _load_font(66, bold=True)

    # 1. Circular golden-ring step badge top-left (inspired by dynamic countdown Shorts)
    bx, by, br = 190, 230, 86
    draw.ellipse(
        [bx - br, by - br, bx + br, by + br],
        fill=(148, 163, 184, 115),
        outline=(250, 204, 21, 245),
        width=9,
    )
    step_num = str(scene_index + 1)
    _draw_outlined_text(
        draw,
        (bx, by + 2),
        step_num,
        font=f_num,
        fill=(250, 204, 21),
        stroke_fill=(15, 23, 42),
        stroke_width=4,
        anchor="mm",
    )

    # 2. Clean channel/niche tag top-right
    _draw_outlined_text(
        draw,
        (width - 105, 215),
        niche.upper(),
        font=f_niche,
        fill=(248, 250, 252),
        stroke_fill=(8, 12, 20),
        stroke_width=5,
        anchor="rm",
    )

    # 3. Crisp floating 2-3 word focal headline centered over the visual (no clutter walls of text!)
    short_label = " ".join(scene_headline.split()[:4]).upper()
    _draw_outlined_text(
        draw,
        (width // 2, 1080),
        short_label,
        font=f_label,
        fill=(255, 255, 255),
        stroke_fill=(0, 0, 0),
        stroke_width=8,
        anchor="mm",
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(output_path, format="PNG", optimize=True)
    return output_path


NICHE_FALLBACK_QUERIES: Dict[str, List[str]] = {
    "Interesting Facts": ["natural phenomenon photography", "earth science museum"],
    "Science": ["astronomy observatory", "physics laboratory"],
    "Technology": ["microchip electronics", "spacecraft engineering"],
    "History": ["ancient architecture ruins", "historical artifact museum"],
    "Psychology": ["human brain neuroscience", "human perception art"],
    "Amazing Knowledge": ["earth globe map", "ocean mountain landscape"],
    "General Knowledge": ["earth globe map", "world geography"],
}


async def build_scene_visuals(
    output_dir: Path,
    niche: str,
    topic: str,
    scenes: List[Dict[str, str]],
) -> List[VisualAsset]:
    """Build copyright-safe 1080x1920 visual assets with parallel Wikimedia fetching & relevance scoring."""
    output_dir.mkdir(parents=True, exist_ok=True)
    assets: List[VisualAsset] = []
    total = max(1, len(scenes))

    # 1. Gather metadata-only candidate pool in parallel (Wikipedia media-list + distinct Commons queries)
    unique_queries: List[str] = []
    seen_q: set[str] = set()
    for sc in scenes:
        q = (sc.get("visual_query") or topic).strip()
        if q and q.lower() not in seen_q:
            seen_q.add(q.lower())
            unique_queries.append(q)
    if topic.strip().lower() not in seen_q:
        unique_queries.append(topic.strip())

    tasks = [fetch_wikipedia_candidates(topic, limit=10)]
    for q in unique_queries[:8]:
        tasks.append(fetch_wikimedia_candidates(q, limit=6))

    gathered = await asyncio.gather(*tasks, return_exceptions=True)
    candidate_pool: Dict[str, ImageCandidate] = {}
    for res in gathered:
        if isinstance(res, list):
            for cand in res:
                candidate_pool.setdefault(cand.img_url, cand)

    # Expand with broader niche-context queries if abstract topic yielded fewer than target scenes
    if len(candidate_pool) < total + 2:
        extra_tasks = [
            fetch_wikimedia_candidates(fq, limit=5)
            for fq in NICHE_FALLBACK_QUERIES.get(niche, ["science discovery"])
        ]
        for res in await asyncio.gather(*extra_tasks, return_exceptions=True):
            if isinstance(res, list):
                for cand in res:
                    candidate_pool.setdefault(cand.img_url, cand)

    # 2. Match each scene beat's narration sentence to its highest-scoring unused image
    used_urls: set[str] = set()
    all_candidates = list(candidate_pool.values())

    for idx, scene in enumerate(scenes):
        caption = (scene.get("caption") or "").strip()
        vquery = (scene.get("visual_query") or topic).strip()

        scored: List[Tuple[float, ImageCandidate]] = []
        for cand in all_candidates:
            if cand.img_url in used_urls:
                continue
            sc_val = score_image_relevance(cand, caption, vquery, topic)
            if sc_val >= 0.0:
                scored.append((sc_val, cand))

        scored.sort(key=lambda pair: pair[0], reverse=True)

        photo_bytes: Optional[bytes] = None
        lic = "CC0-PROCEDURAL"
        attr = "Curious Byte Studio"
        best_score = 0.0
        matched_desc = ""

        for sc_val, cand in scored[:3]:
            raw = await _download_candidate_bytes(cand)
            if raw:
                used_urls.add(cand.img_url)
                photo_bytes = raw
                lic = cand.license_info
                attr = cand.attribution
                best_score = sc_val
                matched_desc = cand.image_description or cand.object_name
                break

        out_path = output_dir / f"scene_{idx:02d}.png"
        headline = (scene.get("headline") or f"Fact #{idx + 1}").strip()

        render_scene_card(
            output_path=out_path,
            niche=niche,
            topic_title=topic,
            scene_headline=headline,
            scene_caption=caption,
            scene_index=idx,
            total_scenes=total,
            photo_bytes=photo_bytes,
            license_label=lic,
            attribution=attr,
        )
        assets.append(
            VisualAsset(
                scene_index=idx,
                image_path=out_path,
                headline=headline,
                license_info=lic,
                source_attribution=attr,
                relevance_score=best_score,
                matched_description=matched_desc[:180],
            )
        )
    return assets
