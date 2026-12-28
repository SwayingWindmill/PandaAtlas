"""Validate data/curation/panda-news/panda-news.json.

Usage: python3 scripts/curation/validate_panda_news.py
CI runs it on every change; the curation.content batch writes the file into the database, and the API
re-validates every entry when it reads the catalog. Checked only here: the pandas are published, the photos
are in the website, and the days are in order.
"""

from __future__ import annotations

import json
import re
import sys
from datetime import date, datetime
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "data/curation/panda-news/panda-news.json"
PUBLISHED_PANDAS = ROOT / "data/curation/learning/published-pandas.json"
PHOTOS = ROOT / "apps/web/public/panda-news"
PHOTO_URL = "https://www.zhipanda.com/panda-news/"
KEYS = {
    "id", "status", "pandaSlugs", "happenedOn", "title", "line", "ongoing", "count", "photos",
    "sourceUrl", "sourcePublisher", "publishedOn", "updatedAt",
}
SLUG = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")
LIMITS = {"title": 12, "line": 40}
ENGLISH_LIMITS = {"title": 48, "line": 160}
LABEL_MAX = 6
# What a line may not say: it would be wrong once the thing is over, or it speaks of one panda where there may be two.
STALE = ("正在", "目前", "现在", "今天", "暂时", "它")


def day(value: object) -> date | None:
    try:
        return date.fromisoformat(value) if isinstance(value, str) and DAY.match(value) else None
    except ValueError:
        return None


def words(value: object, limit: int) -> bool:
    return isinstance(value, str) and bool(value.strip()) and len(value) <= limit


def count_errors(count: object, at: str) -> list[str]:
    if count is None:
        return []
    if not isinstance(count, dict) or set(count) != {"label", "since", "days"}:
        return [f"{at}.count must be null or have exactly label, since and days"]
    errors = []
    if not words(count["label"], LABEL_MAX):
        errors.append(f"{at}.count.label must be 1 to {LABEL_MAX} characters")
    if day(count["since"]) is None:
        errors.append(f"{at}.count.since must be YYYY-MM-DD")
    days = count["days"]
    if days is not None and (type(days) is not int or not 2 <= days <= 60):
        errors.append(f"{at}.count.days must be null or 2 to 60")
    return errors


def photo_errors(photo: object, slugs: list, at: str, photos: Path) -> list[str]:
    if not isinstance(photo, dict) or set(photo) != {"url", "pandaSlug", "credit"}:
        return [f"{at} must have exactly url, pandaSlug and credit"]
    errors = []
    url = str(photo["url"])
    name = url.removeprefix(PHOTO_URL)
    if not url.startswith(PHOTO_URL) or "/" in name or not (photos / name).is_file():
        errors.append(f"{at}.url must be {PHOTO_URL}<a file in apps/web/public/panda-news>")
    if photo["pandaSlug"] not in slugs:
        errors.append(f"{at}.pandaSlug must be one of the pandas of the entry")
    if not isinstance(photo["credit"], str) or not photo["credit"].strip():
        errors.append(f"{at}.credit must be a non-empty string")
    return errors


def item_errors(item: object, at: str, published: set[str] | None, photos: Path) -> list[str]:
    if not isinstance(item, dict):
        return [f"{at} must be an object"]
    if set(item) - {"en"} != KEYS:
        return [f"{at} keys must be exactly {sorted(KEYS)}, and may have en"]
    errors: list[str] = []
    if item["status"] not in {"draft", "published"}:
        errors.append(f"{at}.status must be draft or published")
    if type(item["ongoing"]) is not bool:
        errors.append(f"{at}.ongoing must be true or false")
    slugs = item["pandaSlugs"] if isinstance(item["pandaSlugs"], list) else []
    if not slugs or len(set(map(str, slugs))) != len(slugs):
        errors.append(f"{at}.pandaSlugs must name at least one panda, each once")
    if published is not None and (unknown := [slug for slug in slugs if slug not in published]):
        errors.append(f"{at}.pandaSlugs are not published: {unknown}")
    for key, limit in LIMITS.items():
        if not words(item[key], limit):
            errors.append(f"{at}.{key} must be 1 to {limit} characters")
        elif stale := [word for word in STALE if word in item[key]]:
            errors.append(f"{at}.{key} may not say {stale}: see SCHEMA.md")
    english = item.get("en")
    if english is not None and not (
        isinstance(english, dict)
        and set(english) == set(ENGLISH_LIMITS)
        and all(words(english[key], limit) for key, limit in ENGLISH_LIMITS.items())
    ):
        errors.append(f"{at}.en must have a title of 1 to 48 and a line of 1 to 160 characters")
    happened, told = day(item["happenedOn"]), day(item["publishedOn"])
    if happened is None or told is None:
        errors.append(f"{at}.happenedOn and publishedOn must be YYYY-MM-DD")
    errors += count_errors(item["count"], at)
    since = day(item["count"].get("since")) if isinstance(item["count"], dict) else None
    if happened and since and since > happened:
        errors.append(f"{at}.count.since is after happenedOn")
    if not isinstance(item["photos"], list):
        errors.append(f"{at}.photos must be a list")
    else:
        for index, photo in enumerate(item["photos"]):
            errors += photo_errors(photo, slugs, f"{at}.photos[{index}]", photos)
    if urlparse(str(item["sourceUrl"])).scheme != "https":
        errors.append(f"{at}.sourceUrl must be an https URL")
    if not isinstance(item["sourcePublisher"], str) or not item["sourcePublisher"].strip():
        errors.append(f"{at}.sourcePublisher must be a non-empty string")
    try:
        if datetime.fromisoformat(str(item["updatedAt"])).tzinfo is None:
            errors.append(f"{at}.updatedAt needs a UTC offset")
    except ValueError:
        errors.append(f"{at}.updatedAt must be an ISO date-time")
    return errors


def validate(document: dict, published: set[str] | None, photos: Path = PHOTOS) -> list[str]:
    errors: list[str] = []
    if not isinstance(document.get("version"), str) or not document["version"]:
        errors.append("version must be a non-empty string")
    items = document.get("items")
    if not isinstance(items, list):
        return errors + ["items must be a list"]
    seen: set[str] = set()
    for index, item in enumerate(items):
        at = f"items[{index}]"
        errors += item_errors(item, at, published, photos)
        name = str(item.get("id")) if isinstance(item, dict) else ""
        if not SLUG.match(name) or name in seen:
            errors.append(f"{at}.id must be a unique slug")
        seen.add(name)
    return errors


def main() -> int:
    document = json.loads(SOURCE.read_text(encoding="utf-8"))
    published = set(json.loads(PUBLISHED_PANDAS.read_text(encoding="utf-8")).get("slugs", []))
    errors = validate(document, published)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print(f"panda news ok: {len(document['items'])} entries")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
