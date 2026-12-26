"""Draws the bamboo shadow, the shadow under a panda and the paper grain that lie over the app's backdrops: assets/scene/.

    uv run --with pillow --with numpy --with opencv-python-headless python scripts/scene-textures.py
"""

import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / "assets/scene"
WIDE, HIGH = 900, 1100


def leaf(canvas, x, y, angle, long, thick, dark):
    """One bamboo leaf from its stalk to its tip, a little bent."""
    t = np.linspace(0, 1, 40)
    half = thick * np.sin(np.pi * t**0.62) ** 1.15 * (1 - t * 0.25)
    bend = 0.10 * long * t**2
    along, across = long * t, bend
    c, s = math.cos(angle), math.sin(angle)
    one = np.c_[x + c * along - s * (across + half), y + s * along + c * (across + half)]
    two = np.c_[x + c * along - s * (across - half), y + s * along + c * (across - half)]
    cv2.fillPoly(canvas, [np.r_[one, two[::-1]].round().astype("i4")], dark, cv2.LINE_AA)


def branch(canvas, random, x, y, angle, steps, size):
    """A twig with a fan of long leaves at each joint, all of them hanging."""
    for step in range(steps):
        far = size * random.uniform(0.42, 0.6)
        nx, ny = x + math.cos(angle) * far, y + math.sin(angle) * far
        cv2.line(canvas, (round(x), round(y)), (round(nx), round(ny)), 0.7, max(2, round(size / 60)), cv2.LINE_AA)
        x, y = nx, ny
        side = 1 if math.cos(angle) > 0 else -1
        for spread in np.linspace(-0.75, 0.5, random.integers(4, 7)):
            hang = math.pi / 2 - side * (0.55 + spread)
            leaf(canvas, x, y, hang + random.normal(0, 0.07), size * random.uniform(0.7, 1.2), size * random.uniform(0.045, 0.062), random.uniform(0.8, 1))
        angle += side * random.uniform(0.0, 0.16)


def shadow(seed, twigs, blur):
    canvas = np.zeros((HIGH, WIDE), "f4")
    random = np.random.default_rng(seed)
    for x, y, angle, steps, size in twigs:
        branch(canvas, random, x, y, angle, steps, size)
    # A wall can be longer than the shadow on it, so the shadow ends in nothing.
    fade = np.clip((HIGH - np.arange(HIGH)) / 330, 0, 1)[:, None]
    return cv2.GaussianBlur(canvas, (0, 0), blur) * fade * fade * (3 - 2 * fade)


def save(name, alpha, scale):
    grey = Image.fromarray((np.clip(alpha, 0, 1) * 255).round().astype("u1"))
    grey = grey.resize((round(grey.width * scale), round(grey.height * scale)), Image.LANCZOS)
    white = Image.new("L", grey.size, 255)
    Image.merge("RGBA", (white, white, white, grey)).save(OUT / name, quality=70, method=6)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    # The leaves near the wall throw a clearer shadow than those far from it.
    save("leaves-near.webp", shadow(5, [(WIDE + 60, 60, 2.85, 5, 210), (WIDE + 60, 470, 2.75, 3, 190), (-60, -30, 0.3, 3, 190)], 5), 0.7)
    save("leaves-far.webp", shadow(12, [(WIDE + 80, -120, 2.7, 5, 300), (-90, 210, 0.2, 4, 280), (WIDE + 80, 760, 2.8, 3, 280)], 17), 0.35)
    y, x = np.mgrid[-1:1:64j, -1:1:400j]
    # Dark right under the feet at both ends, and wide and faint around that.
    # The upper half lies behind the body, so no light shows between the two.
    below = np.maximum(y - 0.12, 0)
    under = np.exp(-(np.abs(x) / 0.72) ** 6 - (below / 0.2) ** 1.5 - np.maximum(-y - 0.35, 0) ** 2 * 14)
    around = np.exp(-(np.abs(x) / 0.72) ** 4 - (below / 0.42) ** 2 - np.maximum(-y - 0.35, 0) ** 2 * 14)
    save("shadow.webp", np.clip(under * 0.62 + around * 0.38 - 0.02, 0, 1), 1)
    random = np.random.default_rng(1)
    noise = random.normal(0, 1, (256, 256)).astype("f4")
    tiled = np.tile(noise, (3, 3))
    fibre = cv2.GaussianBlur(tiled, (0, 0), 0.45)[256:512, 256:512]
    fibre = fibre / fibre.std()
    alpha = np.clip(np.abs(fibre) * 5, 0, 18).astype("u1")
    tone = np.where(fibre > 0, 255, 0).astype("u1")
    Image.merge("RGBA", [Image.fromarray(tone)] * 3 + [Image.fromarray(alpha)]).save(OUT / "grain.png", optimize=True)
    for file in sorted(OUT.iterdir()):
        print(file.name, round(file.stat().st_size / 1000), "KB")


if __name__ == "__main__":
    main()
