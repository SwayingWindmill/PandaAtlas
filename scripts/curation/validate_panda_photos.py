"""Validate data/curation/panda-enrichment/photos.json, the licence ledger for panda photos.

Usage: python scripts/curation/validate_panda_photos.py

Each entry records one openly licensed photo of a named panda: where it is published, who made it,
under which licence, whether that licence allows commercial use, and when the licence was checked.
Only licences that allow reuse and resizing are accepted; NoDerivatives and unknown licences are refused.
"""

from __future__ import annotations

import json
import re
import sys
from datetime import date, datetime
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "data/curation/panda-enrichment/photos.json"
PUBLISHED_PANDAS = ROOT / "data/curation/learning/published-pandas.json"

VERSION = re.compile(r"^\d{4}\.\d{2}\.\d{2}\.\d+$")
DAY = re.compile(r"^\d{4}-\d{2}-\d{2}$")

DOC_KEYS = {"version", "updatedAt", "photos"}
PHOTO_KEYS = {
    "pandaSlug",
    "sourceUrl",
    "assetUrl",
    "author",
    "credit",
    "licenseId",
    "licenseUrl",
    "commercialUse",
    "checkedOn",
    "identityEvidence",
    "altZh",
    "altEn",
}

# Licence id -> (canonical licence URL, commercial use allowed).
LICENSES: dict[str, tuple[str, bool]] = {
    "CC0-1.0": ("https://creativecommons.org/publicdomain/zero/1.0/", True),
    "PDM-1.0": ("https://creativecommons.org/publicdomain/mark/1.0/", True),
    # The author released the work into the public domain on Wikipedia or Commons.
    "PD-user": ("https://commons.wikimedia.org/wiki/Template:PD-user", True),
    "CC-BY-2.0": ("https://creativecommons.org/licenses/by/2.0/", True),
    "CC-BY-2.5": ("https://creativecommons.org/licenses/by/2.5/", True),
    "CC-BY-3.0": ("https://creativecommons.org/licenses/by/3.0/", True),
    "CC-BY-4.0": ("https://creativecommons.org/licenses/by/4.0/", True),
    "CC-BY-SA-2.0": ("https://creativecommons.org/licenses/by-sa/2.0/", True),
    "CC-BY-SA-2.5": ("https://creativecommons.org/licenses/by-sa/2.5/", True),
    "CC-BY-SA-3.0": ("https://creativecommons.org/licenses/by-sa/3.0/", True),
    "CC-BY-SA-4.0": ("https://creativecommons.org/licenses/by-sa/4.0/", True),
    "CC-BY-NC-2.0": ("https://creativecommons.org/licenses/by-nc/2.0/", False),
    "CC-BY-NC-4.0": ("https://creativecommons.org/licenses/by-nc/4.0/", False),
    "CC-BY-NC-SA-2.0": ("https://creativecommons.org/licenses/by-nc-sa/2.0/", False),
    "CC-BY-NC-SA-4.0": ("https://creativecommons.org/licenses/by-nc-sa/4.0/", False),
}

SOURCE_HOSTS = {"commons.wikimedia.org"}
ASSET_HOSTS = {"upload.wikimedia.org"}


def known_panda_slugs() -> set[str]:
    data = json.loads(PUBLISHED_PANDAS.read_text(encoding="utf-8"))
    return {s for s in data["slugs"] if isinstance(s, str)}


def real_day(value: object) -> bool:
    if not isinstance(value, str) or not DAY.match(value):
        return False
    try:
        return date.fromisoformat(value).isoformat() == value
    except ValueError:
        return False


def non_empty_str(value: object) -> bool:
    return isinstance(value, str) and bool(value.strip())


def https_host(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    parsed = urlparse(value)
    if parsed.scheme != "https" or parsed.query or parsed.fragment:
        return None
    return parsed.hostname


def validate_photo(photo: object, known_pandas: set[str], at: str) -> list[str]:
    if not isinstance(photo, dict):
        return [f"{at} must be an object"]
    errors: list[str] = []
    missing = PHOTO_KEYS - set(photo)
    extra = set(photo) - PHOTO_KEYS
    if missing:
        errors.append(f"{at} missing keys: {sorted(missing)}")
    if extra:
        errors.append(f"{at} has unknown keys: {sorted(extra)}")

    if photo.get("pandaSlug") not in known_pandas:
        errors.append(f"{at}.pandaSlug {photo.get('pandaSlug')!r} is not in the published panda list")
    if https_host(photo.get("sourceUrl")) not in SOURCE_HOSTS:
        errors.append(f"{at}.sourceUrl must be an https file page on {sorted(SOURCE_HOSTS)} without a query")
    if https_host(photo.get("assetUrl")) not in ASSET_HOSTS:
        errors.append(f"{at}.assetUrl must be an https original on {sorted(ASSET_HOSTS)} without a query")

    license_id = photo.get("licenseId")
    if license_id not in LICENSES:
        errors.append(f"{at}.licenseId {license_id!r} is not an accepted licence")
    else:
        license_url, commercial = LICENSES[license_id]
        if photo.get("licenseUrl") != license_url:
            errors.append(f"{at}.licenseUrl must be {license_url} for {license_id}")
        if photo.get("commercialUse") is not commercial:
            errors.append(f"{at}.commercialUse must be {str(commercial).lower()} for {license_id}")

    if not real_day(photo.get("checkedOn")):
        errors.append(f"{at}.checkedOn must be a real YYYY-MM-DD date")
    for key in ("author", "credit", "identityEvidence", "altZh", "altEn"):
        if not non_empty_str(photo.get(key)):
            errors.append(f"{at}.{key} must be a non-empty string")
    return errors


def validate(document: object, known_pandas: set[str]) -> list[str]:
    if not isinstance(document, dict):
        return ["document must be a JSON object"]
    errors: list[str] = []
    missing = DOC_KEYS - set(document)
    extra = set(document) - DOC_KEYS
    if missing:
        errors.append(f"document missing keys: {sorted(missing)}")
    if extra:
        errors.append(f"document has unknown keys: {sorted(extra)}")

    if not isinstance(document.get("version"), str) or not VERSION.match(document["version"]):
        errors.append("version must match YYYY.MM.DD.N")
    updated_at = document.get("updatedAt")
    try:
        if not isinstance(updated_at, str) or datetime.fromisoformat(updated_at).tzinfo is None:
            errors.append("updatedAt must be an ISO-8601 timestamp with timezone offset")
    except ValueError:
        errors.append("updatedAt must be an ISO-8601 timestamp with timezone offset")

    photos = document.get("photos")
    if not isinstance(photos, list):
        return [*errors, "photos must be a list"]
    seen: set[tuple[object, object]] = set()
    for idx, photo in enumerate(photos):
        errors.extend(validate_photo(photo, known_pandas, f"photos[{idx}]"))
        if isinstance(photo, dict):
            key = (photo.get("pandaSlug"), photo.get("sourceUrl"))
            if key in seen:
                errors.append(f"photos[{idx}] repeats {key[1]!r} for {key[0]!r}")
            seen.add(key)
    return errors


def main(argv: list[str]) -> int:
    target = Path(argv[0]) if argv else SOURCE
    document = json.loads(target.read_text(encoding="utf-8"))
    errors = validate(document, known_panda_slugs())
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    pandas = {photo["pandaSlug"] for photo in document["photos"]}
    print(f"panda photos ok: {len(document['photos'])} photos for {len(pandas)} pandas")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
