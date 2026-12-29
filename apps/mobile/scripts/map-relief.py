"""Cuts the ground of the map in the app out of the website's: assets/relief/{world,china}-{day,lamps}.webp.

    pip install numpy pillow
    python apps/mobile/scripts/map-relief.py

The app cannot mix two pictures by where the sun is. It lays a shade over the day and the lamps over
that, so the lamps are cut out of the night, and the sea is darker by day than on the website: under
the shade it has to stay apart from the land. The edges fade into the colour around the map.
"""

from pathlib import Path

import numpy as np
from PIL import Image

MOBILE = Path(__file__).resolve().parents[1]
SOURCE = MOBILE.parent / "web/public/relief"
TARGET = MOBILE / "assets/relief"
# The width in pixels, and how much of the height and the width fades out at either end.
MAPS = {"world": (2200, 0.05, 0.0), "china": (2700, 0.09, 0.07)}


def faded(size: int, part: float) -> np.ndarray:
    if part == 0:
        return np.ones(size)
    at = (np.arange(size) + 0.5) / size
    return np.clip(np.minimum(at, 1 - at) / part, 0, 1)


def main() -> None:
    TARGET.mkdir(exist_ok=True)
    for name, (width, fade_y, fade_x) in MAPS.items():
        day, night = (
            np.asarray((picture := Image.open(SOURCE / f"{name}-{time}.webp").convert("RGB")).resize((width, round(width * picture.height / picture.width)), Image.Resampling.LANCZOS)).astype(np.float32)
            for time in ("day", "night")
        )
        height = day.shape[0]
        edge = faded(height, fade_y)[:, None] * faded(width, fade_x)[None, :]
        level = np.interp(day[..., 1], [150, 166, 196, 254], [96, 112, 190, 254])
        ground = np.stack([level * 0.985, level * 0.997, level, edge * 255], -1)
        # The brightest rock on the night picture is below 62.
        lit = np.clip((night[..., 0] - 62) / 170, 0, 1)
        lamps = np.concatenate([np.broadcast_to(np.array([255.0, 226, 218]), (height, width, 3)), (lit * edge * 255)[..., None]], -1)
        for kind, pixels, quality in (("day", ground, 78), ("lamps", lamps, 60)):
            Image.fromarray(pixels.clip(0, 255).astype("uint8")).save(TARGET / f"{name}-{kind}.webp", quality=quality, alpha_quality=80, method=6)


if __name__ == "__main__":
    main()
