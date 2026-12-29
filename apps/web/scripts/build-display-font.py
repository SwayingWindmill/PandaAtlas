"""Cuts the display font to the characters the site shows, as two WOFF2 files in public/fonts, and to three TTFs for the app.

Chiron GoRound TC covers 46,000 characters. The site needs its heaviest weight for headings and panda names
only, so this keeps the characters in the web sources, every published panda and place name, and Latin.
Chinese punctuation is left to the system font: this Traditional Chinese font centres 。 and ， in their cell.
The app sets all its text in it, so its files have all of GB 2312, what they had before, and Chinese stops that were
moved to the foot of the line.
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
MOBILE = WEB.parent / "mobile"
API = "https://api.zhipanda.com/api/v2"
STOPS = "、。，！？；："
LOW_STOPS = "、。，"
APP_WEIGHTS = {"round-text": 500, "round-strong": 700, "round-name": 900}
LATIN = {chr(code) for code in [*range(0x20, 0x7F), *range(0xA0, 0x180), 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026]}


def published_names() -> set[str]:
    def items(resource: str) -> list[dict]:
        with urlopen(Request(f"{API}/{resource}", headers={"User-Agent": "Mozilla/5.0"}), timeout=60) as response:
            return json.load(response)["items"]

    pandas = "".join(name["value"] for panda in items("pandas") for name in panda["names"])
    places = "".join(f"{place.get('nameZh') or ''}{place.get('region') or ''}" for place in items("places"))
    return set(re.findall(r"[㐀-鿿]", pandas + places))


def source_characters(*folders: Path) -> set[str]:
    files = [path for folder in folders for path in folder.rglob("*.ts*")]
    return set(re.findall(r"[㐀-鿿]", "".join(path.read_text(encoding="utf-8") for path in files)))


def common_characters() -> set[str]:
    return set(bytes(byte for row in range(0xB0, 0xF8) for cell in range(0xA1, 0xFF) for byte in (row, cell)).decode("gb2312", "ignore"))


def cut(source: str, characters: set[str], weight: int, features: list[str]) -> TTFont:
    font = TTFont(source)
    subsetter = subset.Subsetter(subset.Options(hinting=False, layout_features=features))
    subsetter.populate(unicodes=[ord(character) for character in characters])
    subsetter.subset(font)
    return instancer.instantiateVariableFont(font, {"wght": weight})


def write(source: str, characters: set[str], target: Path) -> None:
    font = cut(source, characters, 900, ["kern", "locl", "mark", "palt", "tnum"])
    font.flavor = "woff2"
    font.save(target)
    print(f"{target.name}: {len(characters)} characters, {target.stat().st_size // 1024} KB")


def rename(font: TTFont, name: str) -> None:
    """An iPhone goes by the name inside a file: with one name for all three, it shows all text in the weight it loads first."""
    table = font["name"]
    table.names = [record for record in table.names if record.nameID not in (1, 2, 3, 4, 6, 16, 17, 25)]
    for number, value in {1: name, 2: "Regular", 3: name, 4: name, 6: name}.items():
        table.setName(value, number, 3, 1, 0x409)


def write_for_app(source: str, characters: set[str], weight: int, target: Path) -> None:
    if target.exists():
        characters = characters | {chr(code) for code in TTFont(target).getBestCmap()}
    font = cut(source, characters | set(STOPS), weight, ["kern", "tnum", "pnum", "mark", "ccmp"])
    glyphs, names, em = font["glyf"], font.getBestCmap(), font["head"].unitsPerEm
    for stop in STOPS:
        name = names[ord(stop)]
        glyph = glyphs[name]
        glyph.recalcBounds(glyphs)
        down = round(-0.06 * em - glyph.yMin) if stop in LOW_STOPS else 0
        glyph.coordinates.translate((round(0.09 * em - glyph.xMin), down))
        glyph.recalcBounds(glyphs)
        font["hmtx"][name] = (font["hmtx"][name][0], glyph.xMin)
    rename(font, "".join(part.title() for part in target.stem.split("-")))
    font.save(target)
    print(f"{target.name}: {len(characters)} characters, {target.stat().st_size // 1024} KB")


if __name__ == "__main__":
    fonts = WEB / "public" / "fonts"
    names = published_names()
    write(sys.argv[1], LATIN, fonts / "zhipanda-display-latin.woff2")
    write(sys.argv[1], names | source_characters(WEB / "app", WEB / "components", WEB / "features", WEB.parents[1] / "packages" / "my-panda" / "src"), fonts / "zhipanda-display-cjk.woff2")
    for file, weight in APP_WEIGHTS.items():
        write_for_app(sys.argv[1], LATIN | names | common_characters() | set("…—“”‘’（）《》「」") | source_characters(MOBILE / "src"), weight, MOBILE / "assets" / "fonts" / f"{file}.ttf")
