"""Cuts the display font to the characters the site shows, as two WOFF2 files in public/fonts, and to one TTF for the app.

Chiron GoRound TC covers 46,000 characters. The site needs its heaviest weight for headings and panda names
only, so this keeps the characters in the web sources, every published panda and place name, and Latin.
Chinese punctuation is left to the system font: this Traditional Chinese font centres 。 and ， in their cell.
The app sets any title in it, so its file also has the 3,755 most common Chinese characters (GB 2312, level 1).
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
WEIGHT = 900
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
    return {bytes([row, cell]).decode("gb2312") for row in range(0xB0, 0xD8) for cell in range(0xA1, 0xFF)
            if (row, cell) < (0xD7, 0xFA)}


def write(source: str, characters: set[str], target: Path) -> None:
    flavor = "woff2" if target.suffix == ".woff2" else None
    options = subset.Options(flavor=flavor, hinting=False, layout_features=["kern", "locl", "mark", "palt", "tnum"])
    font = TTFont(source)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=[ord(character) for character in characters])
    subsetter.subset(font)
    font = instancer.instantiateVariableFont(font, {"wght": WEIGHT})
    font.flavor = flavor
    font.save(target)
    print(f"{target.name}: {len(characters)} characters, {target.stat().st_size // 1024} KB")


if __name__ == "__main__":
    fonts = WEB / "public" / "fonts"
    names = published_names()
    write(sys.argv[1], LATIN, fonts / "zhipanda-display-latin.woff2")
    write(sys.argv[1], names | source_characters(WEB / "app", WEB / "components", WEB / "features", WEB.parents[1] / "packages" / "my-panda" / "src"), fonts / "zhipanda-display-cjk.woff2")
    # The app sets no weight on this font, so a question mark from the system face would come out thin.
    write(sys.argv[1], LATIN | names | common_characters() | set("？！") | source_characters(MOBILE / "src"), MOBILE / "assets" / "fonts" / "zhipanda-display.ttf")
