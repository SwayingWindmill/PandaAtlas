"""Packs panda cutouts into the pictures the hills draw, and writes src/features/hills/pictures.ts.

    uv run --with pillow --with numpy --with opencv-python-headless python scripts/hills-pictures.py <cutouts> <font.otf>

<cutouts> holds one <slug>.png per panda (black and white, clear ground, every panda painted at the same scale in a
square frame) and names.json, {slug: Chinese name}. The font draws the big name behind a panda.
A picture keeps its light in red and its outline in green: phones cannot upload WebP to GL, and a JPEG has no alpha.
"""

import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/hills"
PAGE = 2048
SMALL = 400  # height on a page
LARGE = 1240  # height of a full frame close up
STANDING = 440  # height of the plain picture a page shows
FULL = 0.82  # the part of the frame a grown panda fills


def to_channels(light: np.ndarray, alpha: np.ndarray) -> Image.Image:
    # Light runs on past the outline, so no dark line shows where the edge is soft.
    solid = (alpha > 0.5).astype("f4")
    near = cv2.GaussianBlur(light * solid, (0, 0), 6) / (cv2.GaussianBlur(solid, (0, 0), 6) + 1e-4)
    light = light * solid + np.clip(near, 0, 1) * (1 - solid)
    rgb = np.dstack([light, alpha, light])
    return Image.fromarray((np.clip(rgb, 0, 1) * 255).round().astype("u1"))


def scaled(light, alpha, size):
    pre = cv2.resize(light * alpha, size, interpolation=cv2.INTER_AREA)
    a = cv2.resize(alpha, size, interpolation=cv2.INTER_AREA)
    return np.clip(pre / np.maximum(a, 1e-3), 0, 1), a


def panda(job):
    path, slug = job
    image = np.asarray(Image.open(path).convert("RGBA")).astype("f4") / 255
    light, alpha = image[..., 0], image[..., 3]
    ys = np.where((alpha > 0.25).sum(1) > 8)[0]
    xs = np.where((alpha > 0.25).sum(0) > 8)[0]
    frame = image.shape[0]
    light, alpha = light[ys[0] : ys[-1] + 1, xs[0] : xs[-1] + 1], alpha[ys[0] : ys[-1] + 1, xs[0] : xs[-1] + 1]
    # White fur bright and black fur deep on every one, whatever the light of its photo.
    inside = alpha > 0.94
    low, high = np.percentile(light[inside], [4, 93])
    light = np.clip((light - low) / (high - low), 0, 1.08) * 0.93 + 0.035
    white = np.median(light[inside & (light > 0.5)])
    light = np.clip(light, 1e-4, 1) ** np.clip(np.log(0.80) / np.log(min(white, 0.97)), 0.6, 1.5)
    h, w = light.shape
    rate = min(1, LARGE / frame)
    to_channels(*scaled(light, alpha, (round(w * rate), round(h * rate)))).save(OUT / f"{slug}.jpg", quality=84, subsampling=0, optimize=True)
    ground = Image.merge("LA", [Image.fromarray((np.clip(c, 0, 1) * 255).astype("u1")) for c in scaled(light, alpha, (round(w * STANDING / h), STANDING))])
    ground.convert("RGBA").save(OUT / f"{slug}-plain.webp", quality=82, method=5)
    small = to_channels(*scaled(light, alpha, (round(w * SMALL / h), SMALL)))
    return slug, small, w / h, h / frame / FULL


def name_picture(slug: str, text: str, font_path: str) -> float:
    font = ImageFont.truetype(font_path, 300)
    left, top, right, bottom = font.getbbox(text)
    image = Image.new("L", (right - left + 8, bottom - top + 8))
    ImageDraw.Draw(image).text((4 - left, 4 - top), text, fill=255, font=font)
    if image.width > 1400:
        image = image.resize((1400, round(image.height * 1400 / image.width)), Image.LANCZOS)
    image.save(OUT / f"{slug}-name.jpg", quality=80, optimize=True)
    return image.width / image.height


def main():
    source, font = Path(sys.argv[1]), sys.argv[2]
    names = json.loads((source / "names.json").read_text("utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)
    for old in [*OUT.glob("*.jpg"), *OUT.glob("*.webp")]:
        old.unlink()
    slugs = sorted(slug for slug in names if (source / f"{slug}.png").exists())
    with ProcessPoolExecutor(6) as pool:
        made = list(pool.map(panda, [(source / f"{slug}.png", slug) for slug in slugs]))
    pages, x, y, entries = [Image.new("RGB", (PAGE, PAGE))], 0, 0, []
    for slug, small, shape, tall in made:
        if x + small.width + 4 > PAGE:
            x, y = 0, y + SMALL + 4
        if y + SMALL + 4 > PAGE:
            pages.append(Image.new("RGB", (PAGE, PAGE)))
            x = y = 0
        pages[-1].paste(small, (x + 2, y + 2))
        frame = [round(v / PAGE, 5) for v in (x + 2, y + 2, small.width, small.height)]
        x += small.width + 4
        name_shape = name_picture(slug, names[slug], font)
        entries.append(
            f'  "{slug}": {{ page: {len(pages) - 1}, frame: {json.dumps(frame)}, shape: {shape:.3f}, tall: {tall:.3f}, '
            f'close: require("../../../assets/hills/{slug}.jpg"), plain: require("../../../assets/hills/{slug}-plain.webp"), word: "{names[slug]}", '
            f'wordShape: {name_shape:.3f}, wordImage: require("../../../assets/hills/{slug}-name.jpg") }},'
        )
    for index, page in enumerate(pages):
        page.save(OUT / f"page{index}.jpg", quality=88, subsampling=0, optimize=True)
    requires = ", ".join(f'require("../../../assets/hills/page{index}.jpg")' for index in range(len(pages)))
    (ROOT / "src/features/hills/pictures.ts").write_text(
        "// Generated by scripts/hills-pictures.py. Do not edit.\n"
        'import type { Frame } from "./paint";\n\n'
        "export interface Picture {\n"
        "  page: number;\n  frame: Frame;\n  /** Width by height. */\n  shape: number;\n"
        "  /** Its height beside a usual panda's. */\n  tall: number;\n  /** Close up, for GL. */\n  close: number;\n  /** For a page. */\n  plain: number;\n"
        "  word: string;\n  wordShape: number;\n  wordImage: number;\n}\n\n"
        f"export const PAGES: readonly number[] = [{requires}];\n\n"
        "export const PICTURES: Readonly<Record<string, Picture>> = {\n" + "\n".join(entries) + "\n};\n",
        encoding="utf-8",
        newline="\n",
    )
    size = sum(f.stat().st_size for f in OUT.iterdir())
    print(f"{len(entries)} pandas, {len(pages)} pages, {size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
