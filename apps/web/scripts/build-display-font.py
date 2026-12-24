"""Cuts the display font to the characters the site shows, as two WOFF2 files in public/fonts.

Chiron GoRound TC covers 46,000 characters. The site needs its heaviest weight for headings and panda names
only, so this keeps the characters in the web sources, every published panda and place name, and Latin.
Chinese punctuation is left to the system font: this Traditional Chinese font centres 。 and ， in their cell.
Run it again when a new panda name falls back to the system font:

    pip install fonttools brotli
    python apps/web/scripts/build-display-font.py path/to/ChironGoRoundTC[wght].ttf

The font is https://github.com/google/fonts/tree/main/ofl/chirongoroundtc, under the OFL (public/fonts/OFL.txt).
"""

import json
import re
import sys
from pathlib import Path
from urllib.request import Request, urlopen

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

WEB = Path(__file__).resolve().parents[1]
API = "https://api.zhipanda.com/api/v2"
WEIGHT = 900
LATIN = {chr(code) for code in [*range(0x20, 0x7F), *range(0xA0, 0x180), 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026]}


def published_names() -> set[str]:
    def items(resource: str) -> list[dict]:
        with urlopen(Request(f"{API}/{resource}", headers={"User-Agent": "Mozilla/5.0"}), timeout=60) as response:
            return json.load(response)["items"]

    pandas = "".join(name["value"] for panda in items("pandas") for name in panda["names"])
    places = "".join(f"{place.get('nameZh') or ''}{place.get('region') or ''}" for place in items("places"))
    return set(re.findall(r"[㐀-鿿]", pandas + places))


def source_characters() -> set[str]:
    files = [path for folder in ("app", "components", "features") for path in (WEB / folder).rglob("*.ts*")]
    return set(re.findall(r"[㐀-鿿]", "".join(path.read_text(encoding="utf-8") for path in files)))


def write(source: str, characters: set[str], name: str) -> None:
    options = subset.Options(flavor="woff2", hinting=False, layout_features=["kern", "locl", "mark", "palt", "tnum"])
    font = TTFont(source)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=[ord(character) for character in characters])
    subsetter.subset(font)
    font = instancer.instantiateVariableFont(font, {"wght": WEIGHT})
    font.flavor = "woff2"
    target = WEB / "public" / "fonts" / name
    font.save(target)
    print(f"{name}: {len(characters)} characters, {target.stat().st_size // 1024} KB")


if __name__ == "__main__":
    write(sys.argv[1], LATIN, "zhipanda-display-latin.woff2")
    write(sys.argv[1], published_names() | source_characters(), "zhipanda-display-cjk.woff2")
