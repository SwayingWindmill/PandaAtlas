"""Makes the pandas' pictures and traces their eye patches: assets/pandas/ and src/features/portraits/pictures.ts.

    uv run --with pillow --with numpy --with opencv-python-headless python scripts/panda-pictures.py <cutouts>

<cutouts> holds one <slug>.png per panda (black and white, clear ground, every panda painted in the same pose and at the
same scale in a square frame). eyes.json beside them may name the middles of two patches the search gets wrong, as parts
of the frame: {slug: [[x, y], [x, y]]}.
"""

import json
import math
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/pandas"
LARGE, SMALL = 1080, 330  # heights in pixels: one panda on a screen, many on a page
FULL = 0.82  # the part of the frame a grown panda fills
FRONT = 0.7  # a face turned aside shows one patch much smaller than the other, and is no mark to know a panda by
APART = 92  # eyes this far apart in the 200 by 120 field their path is drawn in


def patches(light, alpha, given, darkness):
    """The two eye patches as filled masks, left one first. None when they do not stand apart at this darkness."""
    h, w = light.shape
    on_white = cv2.GaussianBlur((light * alpha + (1 - alpha)).astype("f4"), (0, 0), w / 260)
    dark = (on_white < darkness).astype("u1")
    close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (w // 90 | 1,) * 2)
    opened = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (w // 48 | 1,) * 2)
    dark = cv2.morphologyEx(cv2.morphologyEx(dark, cv2.MORPH_CLOSE, close), cv2.MORPH_OPEN, opened)
    count, labels, stats, middles = cv2.connectedComponentsWithStats(dark)
    if given:
        picked = [min(range(1, count), key=lambda i: math.dist(middles[i], (x, y))) for x, y in given]
    else:
        # Ears and body reach the outline, or stand higher; the nose stands alone. So: the lowest two spots of a size, side by side.
        outside = cv2.dilate((alpha < 0.5).astype("u1"), np.ones((w // 150 | 1,) * 2, "u1"))
        spots = [i for i in range(1, count) if 0.0006 < stats[i, 4] / (h * w) < 0.02 and middles[i][1] < 0.45 * h and not (outside[labels == i]).any()]
        best = None
        for i in spots:
            for j in spots:
                (xi, yi), (xj, yj) = middles[i], middles[j]
                apart, areas = xj - xi, sorted((stats[i, 4], stats[j, 4]))
                level = 0.06 * w < apart < 0.3 * w and abs(yj - yi) < 0.5 * apart and areas[0] > 0.25 * areas[1]
                if level and on_white[int((yi + yj) / 2), int((xi + xj) / 2)] > 0.55 and (best is None or yi + yj > best[0]):
                    best = (yi + yj, i, j)
        if best is None:
            return None
        picked = best[1:]
    return [(labels == i).astype("u1") for i in picked]


def outline(mask):
    ring = max(cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)[:, 0].astype(float)
    waves = np.fft.fft(ring[:, 0] + 1j * ring[:, 1])
    waves[np.abs(np.fft.fftfreq(len(ring)) * len(ring)) > 7] = 0
    smooth = np.fft.ifft(waves)[:: max(1, len(ring) // 26)]
    return np.c_[smooth.real, smooth.imag]


def eyes(light, alpha, given):
    """Their path, level in a field of 200 by 120, and where that field lies on the picture; or what is wrong with it."""
    # On a face in shade the patches run into the nose and the body until only the darkest fur counts.
    masks = next((found for darkness in (0.44, 0.36, 0.28, 0.2) if (found := patches(light, alpha, given, darkness))), None)
    if masks is None:
        return "no two eye patches found, name them in eyes.json"
    small, big = sorted(int(mask.sum()) for mask in masks)
    if small < FRONT * big:
        return "seen from the side"
    rings = [outline(mask) for mask in masks]
    left, right = (ring.mean(0) for ring in rings)
    middle, apart = (left + right) / 2, math.dist(left, right)
    turn = math.atan2(right[1] - left[1], right[0] - left[0])
    level = np.array([[math.cos(turn), math.sin(turn)], [-math.sin(turn), math.cos(turn)]])
    path = ""
    for ring in rings:
        p = (ring - middle) @ level.T * APART / apart + [100, 60]
        n = len(p)
        path += "M%.1f %.1f" % tuple(p[0])
        for i in range(n):
            before, a, b, after = p[i - 1], p[i], p[(i + 1) % n], p[(i + 2) % n]
            path += "C%.1f %.1f %.1f %.1f %.1f %.1f" % (*(a + (b - before) / 6), *(b - (after - a) / 6), *b)
        path += "Z"
    h, w = light.shape
    return dict(path=path, x=round(middle[0] / w, 4), y=round(middle[1] / h, 4), apart=round(apart / h, 4), turn=round(math.degrees(turn), 1))


def panda(job):
    path, slug, given = job
    image = np.asarray(Image.open(path).convert("RGBA")).astype("f4") / 255
    light, alpha, frame = image[..., 0], image[..., 3], image.shape[0]
    ys = np.where((alpha > 0.25).sum(1) > 8)[0]
    xs = np.where((alpha > 0.25).sum(0) > 8)[0]
    top, left = ys[0], xs[0]
    light, alpha = light[top : ys[-1] + 1, left : xs[-1] + 1], alpha[top : ys[-1] + 1, left : xs[-1] + 1]
    # White fur bright and black fur deep on every one, whatever the light of its photo.
    inside = alpha > 0.94
    low, high = np.percentile(light[inside], [4, 93])
    light = np.clip((light - low) / (high - low), 0, 1.08) * 0.93 + 0.035
    white = np.median(light[inside & (light > 0.5)])
    light = np.clip(light, 1e-4, 1) ** np.clip(np.log(0.80) / np.log(min(white, 0.97)), 0.6, 1.5)
    # Light runs on past the outline, so no dark line shows where the edge is soft.
    solid = (alpha > 0.5).astype("f4")
    near = cv2.GaussianBlur(light * solid, (0, 0), 6) / (cv2.GaussianBlur(solid, (0, 0), 6) + 1e-4)
    light = light * solid + np.clip(near, 0, 1) * (1 - solid)
    h, w = light.shape
    bands = [Image.fromarray((np.clip(band, 0, 1) * 255).round().astype("u1")) for band in (light, alpha)]
    for height, name in ((LARGE, f"{slug}.webp"), (SMALL, f"{slug}-small.webp")):
        made = Image.merge("LA", bands).convert("RGBA").resize((round(w * height / h), height), Image.LANCZOS)
        made.save(OUT / name, quality=84, method=5)
    spots = given and [(x * frame - left, y * frame - top) for x, y in given]
    return slug, w / h, h / frame / FULL, eyes(light, alpha, spots)


def main():
    source = Path(sys.argv[1])
    given = json.loads((source / "eyes.json").read_text("utf-8")) if (source / "eyes.json").exists() else {}
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.webp"):
        old.unlink()
    with ProcessPoolExecutor(6) as pool:
        made = list(pool.map(panda, [(path, path.stem, given.get(path.stem)) for path in sorted(source.glob("*.png"))]))
    entries = []
    for slug, shape, tall, found in made:
        if isinstance(found, str):
            print(f"left out {slug}: {found}")
            for file in OUT.glob(f"{slug}*.webp"):
                file.unlink()
            continue
        entries.append(
            f'  "{slug}": {{ large: require("../../../assets/pandas/{slug}.webp"), small: require("../../../assets/pandas/{slug}-small.webp"), '
            f'shape: {shape:.3f}, tall: {tall:.3f}, eyes: {json.dumps(found)} }},'
        )
    (ROOT / "src/features/portraits/pictures.ts").write_text(
        "// Generated by scripts/panda-pictures.py. Do not edit.\n"
        "export interface Eyes {\n"
        f"  /** Both patches, level, {APART} apart around the middle of a field of 200 by 120. */\n  path: string;\n"
        "  /** The middle between them, as parts of the picture's width and height. */\n  x: number;\n  y: number;\n"
        "  /** How far apart they are, as a part of the picture's height. */\n  apart: number;\n"
        "  /** How far the head leans, in degrees. */\n  turn: number;\n}\n\n"
        "export interface Picture {\n  large: number;\n  small: number;\n  /** Width by height. */\n  shape: number;\n"
        "  /** Its height beside a usual panda's. */\n  tall: number;\n  eyes: Eyes;\n}\n\n"
        "export const PICTURES: Readonly<Record<string, Picture>> = {\n" + "\n".join(entries) + "\n};\n",
        encoding="utf-8",
        newline="\n",
    )
    print(f"{len(entries)} pandas, {sum(f.stat().st_size for f in OUT.iterdir()) / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
