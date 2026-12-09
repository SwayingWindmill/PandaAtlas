from __future__ import annotations

import importlib.util
import json
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).resolve().parents[1] / "validate_panda_photos.py"
SPEC = importlib.util.spec_from_file_location("validate_panda_photos", MODULE_PATH)
assert SPEC and SPEC.loader
VALIDATOR = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(VALIDATOR)

KNOWN = {"lun-lun"}


def photo(**overrides):
    base = {
        "pandaSlug": "lun-lun",
        "sourceUrl": "https://commons.wikimedia.org/wiki/File:Lun_Lun_at_Zoo_Atlanta.jpg",
        "assetUrl": "https://upload.wikimedia.org/wikipedia/commons/a/ab/Lun_Lun_at_Zoo_Atlanta.jpg",
        "author": "O01326",
        "credit": "O01326 / Wikimedia Commons",
        "licenseId": "CC-BY-SA-4.0",
        "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
        "commercialUse": True,
        "checkedOn": "2026-12-07",
        "identityEvidence": "File description names Lun Lun at Zoo Atlanta.",
        "altZh": "伦伦在亚特兰大动物园",
        "altEn": "Lun Lun at Zoo Atlanta",
    }
    base.update(overrides)
    return base


def document(*photos):
    return {"version": "2026.12.07.1", "updatedAt": "2026-12-07T12:00:00+08:00", "photos": list(photos)}


class PandaPhotosTests(unittest.TestCase):
    def test_shipped_file_is_valid(self):
        shipped = json.loads(VALIDATOR.SOURCE.read_text(encoding="utf-8"))
        self.assertEqual(VALIDATOR.validate(shipped, VALIDATOR.known_panda_slugs()), [])

    def test_valid_photo(self):
        self.assertEqual(VALIDATOR.validate(document(photo()), KNOWN), [])

    def test_commercial_use_must_match_licence(self):
        errors = VALIDATOR.validate(
            document(
                photo(
                    licenseId="CC-BY-NC-2.0",
                    licenseUrl="https://creativecommons.org/licenses/by-nc/2.0/",
                    commercialUse=True,
                )
            ),
            KNOWN,
        )
        self.assertTrue(any("commercialUse must be false" in e for e in errors), errors)

    def test_no_derivatives_and_unknown_licences_are_refused(self):
        for license_id in ("CC-BY-ND-4.0", "All rights reserved"):
            errors = VALIDATOR.validate(document(photo(licenseId=license_id)), KNOWN)
            self.assertTrue(any("not an accepted licence" in e for e in errors), errors)

    def test_licence_url_must_match_licence(self):
        errors = VALIDATOR.validate(
            document(photo(licenseUrl="https://creativecommons.org/licenses/by/4.0/")), KNOWN
        )
        self.assertTrue(any("licenseUrl must be" in e for e in errors), errors)

    def test_unknown_panda_and_foreign_hosts_are_refused(self):
        errors = VALIDATOR.validate(
            document(photo(pandaSlug="nobody", sourceUrl="https://example.org/p", assetUrl="http://upload.wikimedia.org/x.jpg")),
            KNOWN,
        )
        self.assertEqual(len(errors), 3, errors)

    def test_tracking_query_on_urls_is_refused(self):
        errors = VALIDATOR.validate(
            document(photo(assetUrl="https://upload.wikimedia.org/wikipedia/commons/a/ab/x.jpg?utm_source=commons")),
            KNOWN,
        )
        self.assertTrue(any("without a query" in e for e in errors), errors)

    def test_duplicate_source_for_same_panda_is_refused(self):
        errors = VALIDATOR.validate(document(photo(), photo()), KNOWN)
        self.assertTrue(any("repeats" in e for e in errors), errors)


if __name__ == "__main__":
    unittest.main()
