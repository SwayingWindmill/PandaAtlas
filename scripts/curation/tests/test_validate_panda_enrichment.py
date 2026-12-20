from __future__ import annotations

import importlib.util
import json
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).resolve().parents[1] / "validate_panda_enrichment.py"
SPEC = importlib.util.spec_from_file_location("validate_panda_enrichment", MODULE_PATH)
assert SPEC and SPEC.loader
VALIDATOR = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(VALIDATOR)


def valid_doc(**overrides):
    doc = {
        "version": "2026.11.22.1",
        "updatedAt": "2026-11-22T18:00:00+08:00",
        "sources": [
            {
                "key": "samsung-2025",
                "publisher": "Samsung C&T Newsroom",
                "title": "Bamboo, Cake, and Goodbyes",
                "url": "https://news.samsungcnt.com/en/features/resort/test/",
                "lastVerifiedOn": "2026-11-22",
                "publishedOn": "2025-07-15",
                "languageTag": "en",
                "accessState": "accessible",
                "evidenceTier": "primary",
            }
        ],
        "items": [
            {
                "pandaSlug": "le-bao",
                "facts": [
                    {
                        "fieldKey": "birth_date",
                        "value": "2012-07-28",
                        "certainty": "confirmed",
                        "lastVerifiedOn": "2026-11-22",
                        "sourceKeys": ["samsung-2025"],
                    }
                ],
                "currentResidency": {
                    "placeSlug": "everland",
                    "startOn": "2016-03-03",
                    "startPrecision": "day",
                    "status": "confirmed",
                    "sourceKeys": ["samsung-2025"],
                },
            }
        ],
    }
    doc.update(overrides)
    return doc


class PandaEnrichmentValidatorTests(unittest.TestCase):
    def test_shipped_file_is_valid(self):
        document = json.loads(VALIDATOR.SOURCE.read_text(encoding="utf-8"))
        errors = VALIDATOR.validate(
            document,
            VALIDATOR.known_panda_slugs(),
            VALIDATOR.known_facility_place_slugs(),
        )
        self.assertEqual(errors, [])

    def test_rejects_bad_document_and_source_fields(self):
        bad_version = valid_doc(version="v1")
        self.assertTrue(VALIDATOR.validate(bad_version, {"le-bao"}, {"everland"}))

        bad_http = valid_doc()
        bad_http["sources"][0]["url"] = "http://example.com/a"
        self.assertTrue(VALIDATOR.validate(bad_http, {"le-bao"}, {"everland"}))

        bad_redirect = valid_doc()
        bad_redirect["sources"][0]["url"] = "https://vertexaisearch.cloud.google.com/grounding-api-redirect/abc"
        self.assertTrue(VALIDATOR.validate(bad_redirect, {"le-bao"}, {"everland"}))

        bad_date = valid_doc()
        bad_date["sources"][0]["lastVerifiedOn"] = "2026-02-30"
        self.assertTrue(VALIDATOR.validate(bad_date, {"le-bao"}, {"everland"}))

    def test_rejects_unknown_references_and_constraint_violations(self):
        doc = valid_doc()
        self.assertTrue(VALIDATOR.validate(doc, {"ai-bao"}, {"everland"}))
        self.assertTrue(VALIDATOR.validate(doc, {"le-bao"}, {"other-zoo"}))

        bad_source_ref = valid_doc()
        bad_source_ref["items"][0]["facts"][0]["sourceKeys"] = ["missing-source"]
        self.assertTrue(VALIDATOR.validate(bad_source_ref, {"le-bao"}, {"everland"}))

        bad_precision = valid_doc()
        bad_precision["items"][0]["currentResidency"] = {
            "placeSlug": "everland",
            "startOn": "2016-03-03",
            "startPrecision": "unknown",
            "status": "confirmed",
            "sourceKeys": ["samsung-2025"],
        }
        self.assertTrue(VALIDATOR.validate(bad_precision, {"le-bao"}, {"everland"}))

        bad_death = valid_doc()
        bad_death["items"][0]["facts"].append(
            {
                "fieldKey": "death_date",
                "value": "2010-01-01",
                "certainty": "confirmed",
                "lastVerifiedOn": "2026-11-22",
                "sourceKeys": ["samsung-2025"],
            }
        )
        self.assertTrue(VALIDATOR.validate(bad_death, {"le-bao"}, {"everland"}))

        deceased_residency = valid_doc()
        deceased_residency["items"][0]["facts"].append(
            {
                "fieldKey": "life_status",
                "value": "deceased",
                "certainty": "confirmed",
                "lastVerifiedOn": "2026-11-22",
                "sourceKeys": ["samsung-2025"],
            }
        )
        self.assertTrue(VALIDATOR.validate(deceased_residency, {"le-bao"}, {"everland"}))

    def test_rejects_self_or_same_parent_lineage(self):
        self_parent = valid_doc()
        self_parent["items"][0]["lineage"] = {
            "mother": {"parentSlug": "le-bao", "status": "confirmed", "sourceKeys": ["samsung-2025"]}
        }
        self.assertTrue(VALIDATOR.validate(self_parent, {"le-bao", "ai-bao"}, {"everland"}))

        same_parents = valid_doc()
        same_parents["items"][0]["lineage"] = {
            "mother": {"parentSlug": "ai-bao", "status": "confirmed", "sourceKeys": ["samsung-2025"]},
            "father": {"parentSlug": "ai-bao", "status": "confirmed", "sourceKeys": ["samsung-2025"]},
        }
        self.assertTrue(VALIDATOR.validate(same_parents, {"le-bao", "ai-bao"}, {"everland"}))

    def test_accepts_valid_life_events(self):
        doc = valid_doc()
        doc["items"] = [
            {
                "pandaSlug": "le-bao",
                "lifeEvents": [
                    {
                        "eventKey": "transfer-everland-2016",
                        "eventType": "transfer",
                        "eventStatus": "completed",
                        "occurredPrecision": "day",
                        "occurredOn": "2016-03-03",
                        "fromPlaceSlug": "dujiangyan-base",
                        "toPlaceSlug": "everland",
                        "summary": f"  {'x' * 300}  ",
                        "sourceKeys": ["samsung-2025"],
                    },
                    {
                        "eventKey": "unknown-note",
                        "eventType": "observation",
                        "eventStatus": "disputed",
                        "occurredPrecision": "unknown",
                        "occurredOn": None,
                        "fromPlaceSlug": None,
                        "summary": "早年记录日期不详。",
                        "sourceKeys": ["samsung-2025"],
                    },
                ],
            }
        ]
        self.assertEqual(
            VALIDATOR.validate(doc, {"le-bao"}, {"dujiangyan-base", "everland"}),
            [],
        )

    def test_rejects_invalid_life_events(self):
        def event_doc(**event_overrides):
            event = {
                "eventKey": "arrive-everland-2016",
                "eventType": "arrival",
                "eventStatus": "completed",
                "occurredPrecision": "day",
                "occurredOn": "2016-03-03",
                "toPlaceSlug": "everland",
                "summary": "抵达爱宝乐园。",
                "sourceKeys": ["samsung-2025"],
            }
            event.update(event_overrides)
            doc = valid_doc()
            doc["items"] = [{"pandaSlug": "le-bao", "lifeEvents": [event]}]
            return doc

        places = {"dujiangyan-base", "everland"}

        dup_doc = event_doc()
        dup_doc["items"][0]["lifeEvents"].append(dict(dup_doc["items"][0]["lifeEvents"][0]))
        self.assertTrue(VALIDATOR.validate(dup_doc, {"le-bao"}, places))

        self.assertTrue(VALIDATOR.validate(event_doc(eventKey="Bad_Key"), {"le-bao"}, places))
        self.assertTrue(VALIDATOR.validate(event_doc(eventType="invalid"), {"le-bao"}, places))
        self.assertTrue(VALIDATOR.validate(event_doc(eventStatus="planned"), {"le-bao"}, places))
        self.assertTrue(VALIDATOR.validate(event_doc(occurredOn="2026-02-30"), {"le-bao"}, places))
        self.assertTrue(VALIDATOR.validate(event_doc(occurredPrecision="unknown"), {"le-bao"}, places))
        self.assertTrue(
            VALIDATOR.validate(event_doc(occurredPrecision="year", occurredOn=None), {"le-bao"}, places)
        )
        self.assertTrue(
            VALIDATOR.validate(
                event_doc(fromPlaceSlug="everland", toPlaceSlug="everland"),
                {"le-bao"},
                places,
            )
        )
        self.assertTrue(VALIDATOR.validate(event_doc(toPlaceSlug="unknown-zoo"), {"le-bao"}, places))
        self.assertTrue(VALIDATOR.validate(event_doc(sourceKeys=["missing-source"]), {"le-bao"}, places))
        self.assertTrue(VALIDATOR.validate(event_doc(summary="   "), {"le-bao"}, places))
        self.assertTrue(VALIDATOR.validate(event_doc(summary="a" * 301), {"le-bao"}, places))

        empty_doc = valid_doc()
        empty_doc["items"] = [{"pandaSlug": "le-bao", "lifeEvents": []}]
        self.assertTrue(VALIDATOR.validate(empty_doc, {"le-bao"}, places))


if __name__ == "__main__":
    unittest.main()
