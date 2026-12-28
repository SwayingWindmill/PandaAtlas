"""Draws the ground of the panda map by day and by night: public/relief/{world,china}-{day,night}.webp.

    pip install numpy pillow
    python apps/web/scripts/build-map-relief.py path/to/GRAY_LR_SR_OB.tif path/to/night.jpg

Both sources are free to use and cover the whole earth, one degree as wide as it is high:
- relief: https://naciscdn.org/naturalearth/10m/raster/GRAY_LR_SR_OB.zip (Natural Earth, public domain)
- night lights: https://eoimages.gsfc.nasa.gov/images/imagerecords/79000/79765/dnb_land_ocean_ice.2012.13500x6750.jpg (NASA)
"""

import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

WEB = Path(__file__).resolve().parents[1]
PROJECTION = WEB.parents[1] / "packages/world-map/src/projection.ts"
WIDTHS = {"world": 2600, "china": 2700}
STRIP = 8

Image.MAX_IMAGE_PIXELS = None


def extents() -> dict[str, tuple[int, ...]]:
    """The page places its marks by these, so the pictures are cut to the same ones."""
    line = r"(\w+): \{ west: (-?\d+), east: (-?\d+), north: (-?\d+), south: (-?\d+) \}"
    return {name: tuple(map(int, edges)) for name, *edges in re.findall(line, PROJECTION.read_text(encoding="utf-8"))}


def miller(latitude):
    return 1.25 * np.log(np.tan(np.pi / 4 + 0.4 * np.radians(latitude)))


def warp(picture: Image.Image, extent: tuple[int, ...], width: int) -> np.ndarray:
    west, east, north, south = extent
    height = round(width * (miller(north) - miller(south)) / np.radians(east - west))
    rows = np.degrees(2.5 * (np.arctan(np.exp(0.8 * np.linspace(miller(north), miller(south), height + 1))) - np.pi / 4))
    left, right = ((edge + 180) / 360 * picture.width for edge in (west, east))
    mesh = []
    for top in range(0, height, STRIP):
        bottom = min(height, top + STRIP)
        upper, lower = ((90 - rows[row]) / 180 * picture.height for row in (top, bottom))
        mesh.append(((0, top, width, bottom), (left, upper, left, lower, right, lower, right, upper)))
    return np.asarray(picture.transform((width, height), Image.Transform.MESH, mesh, Image.Resampling.BICUBIC)).astype(np.float32)


def save(pixels: np.ndarray, name: str, quality: int) -> None:
    Image.fromarray(pixels.clip(0, 255).astype("uint8")).save(WEB / f"public/relief/{name}.webp", quality=quality)


def main(relief_path: str, night_path: str) -> None:
    relief = Image.open(relief_path).convert("L")
    lamps = Image.open(night_path).convert("RGB")
    for name, extent in extents().items():
        ground = warp(relief, extent, WIDTHS[name])
        lights = warp(lamps, extent, WIDTHS[name])
        land = np.clip((ground - 122) / 14, 0, 1)
        slope = np.clip((ground - 140) / 100, 0, 1)
        sea = np.clip((ground - 78) / 35, 0, 1)

        day = land * (196 + 58 * slope) + (1 - land) * (150 + 16 * sea)
        save(np.stack([day * 0.985, day * 0.997, day], -1), f"{name}-day", 82)

        # Lamps are yellow in the photograph and the ground is blue.
        lit = (np.clip((lights[..., 0] - lights[..., 2] * 0.75 - 14) / 150, 0, 1) ** 0.8)[..., None]
        dark = (land * (24 + 34 * slope) + (1 - land) * (9 + 6 * sea))[..., None] * np.array([0.94, 1, 1.04])
        lamp = np.array([255, 186, 176]) * (1 - lit) + np.array([255, 240, 234]) * lit
        save(dark * (1 - lit) + lamp * lit, f"{name}-night", 84)


if __name__ == "__main__":
    main(*sys.argv[1:])
