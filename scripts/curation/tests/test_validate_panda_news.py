from __future__ import annotations

import importlib.util
import tempfile
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).resolve().parents[1] / "validate_panda_news.py"
SPEC = importlib.util.spec_from_file_location("validate_panda_news", MODULE_PATH)
assert SPEC and SPEC.loader
NEWS = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(NEWS)

ENTRY = {
    "id": "a",
    "status": "published",
    "pandaSlugs": ["p-a"],
    "happenedOn": "2026-12-15",
    "title": "回国",
    "line": "住进隔离圈舍，至少 30 天。",
    "ongoing": True,
    "count": {"label": "回国", "since": "2026-12-15", "days": 30},
    "photos": [{"url": NEWS.PHOTO_URL + "a.webp", "pandaSlug": "p-a", "credit": "基地"}],
    "sourceUrl": "https://example.org/a",
    "sourcePublisher": "基地",
    "publishedOn": "2026-12-16",
    "updatedAt": "2026-12-16T09:00:00+08:00",
}


class ValidatePandaNewsTests(unittest.TestCase):
    def errors(self, **changes: object) -> list[str]:
        with tempfile.TemporaryDirectory() as folder:
            (Path(folder) / "a.webp").touch()
            return NEWS.validate({"version": "v", "items": [{**ENTRY, **changes}]}, {"p-a"}, Path(folder))

    def test_accepts_a_checked_entry(self) -> None:
        self.assertEqual(self.errors(), [])
        self.assertEqual(self.errors(count=None, photos=[], ongoing=False), [])
        self.assertEqual(self.errors(en={"title": "Back in Sichuan", "line": "In quarantine for at least 30 days."}), [])

    def test_refuses_what_the_app_could_not_show(self) -> None:
        photo = ENTRY["photos"][0]
        for changes in (
            {"pandaSlugs": ["p-b"], "photos": []},
            {"title": "字" * 13},
            {"count": {"label": "回国", "since": "2026-12-16", "days": 30}},
            {"photos": [{**photo, "url": NEWS.PHOTO_URL + "missing.webp"}]},
            {"photos": [{**photo, "url": "https://example.org/a.webp"}]},
            {"publishedOn": "2026-12-32"},
            {"en": {"title": "Back in Sichuan"}},
            {"en": None},
        ):
            with self.subTest(changes=changes):
                self.assertEqual(len(self.errors(**changes)), 1)

    def test_refuses_words_that_go_stale(self) -> None:
        self.assertEqual(len(self.errors(line="正在隔离。")), 1)


if __name__ == "__main__":
    unittest.main()
