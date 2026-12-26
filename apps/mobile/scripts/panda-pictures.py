"""Makes the pandas' pictures and traces their faces: assets/pandas/ and src/features/portraits/pictures.ts.

    uv run --with pillow --with numpy --with opencv-python-headless python scripts/panda-pictures.py <cutouts>

<cutouts> holds one <slug>.png per panda (in colour, clear ground, every panda painted in the same pose and at the
same scale in a square frame). moving/<slug>.webp is the same panda moving, on clear ground in the whole frame, which may be
higher above its head; its first and last picture are the same as the cutout.
eyes.json beside them may name the middles of two patches the search gets wrong, as parts
of the frame: {slug: [[x, y], [x, y]]}.
"""

import json
import math
import re
import shutil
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
ALIKE = 13  # faces this near to each other, in the units of a drawn face, are the same to a fan
FRONT = 0.7  # a face turned aside shows one patch much smaller than the other, and is no mark to know a panda by
LUMA = np.array([0.299, 0.587, 0.114], "f4")
APART = 100  # a drawn face is level and has its eyes this far apart, around 0, 0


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


def outline(mask, waves_kept, points=24):
    """Its edge as a few even points. The fewer waves are kept, the rounder it gets."""
    ring = max(cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)[:, 0].astype(float)
    waves = np.fft.fft(ring[:, 0] + 1j * ring[:, 1]) / len(ring)
    which = np.fft.fftfreq(len(ring)) * len(ring)
    kept = np.abs(which) <= waves_kept
    smooth = np.exp(2j * np.pi * np.outer(np.arange(points) / points, which[kept])) @ waves[kept]
    return np.c_[smooth.real, smooth.imag]


def ellipse(size):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(size) | 1,) * 2)


def head(white, eyes, ears, across, down, apart):
    """The white of the head without ears, neck and shoulders, rounded over what they cover."""
    muzzle = np.hypot(across, down - 0.85) < 0.42
    face = (white & (np.hypot(across, down - 0.3) < 2.1)) | muzzle
    for shape in (*eyes, *ears):
        face |= shape > 0
    face = cv2.morphologyEx(face.astype("u1"), cv2.MORPH_CLOSE, ellipse(apart * 0.12))
    face = cv2.morphologyEx(face, cv2.MORPH_OPEN, ellipse(apart * 1.7))
    face &= (np.hypot(across / 1.5, (down - 0.1) / 1.55) < 1).astype("u1")
    if not face.any():
        return None
    whole = np.zeros_like(face)
    cv2.fillPoly(whole, [cv2.convexHull(np.argwhere(face)[:, ::-1].astype("i4"))], 1)
    return whole


def upright(ring):
    """The outline as it is seen from straight in front: each side takes the middle between the two."""
    x, y = ring.T
    centre = np.array([(x.min() + x.max()) / 2, (y.min() + y.max()) / 2])
    dx, dy = (ring - centre).T
    around = np.arctan2(dy, dx)
    order = np.argsort(around)
    angles = np.arange(len(ring)) / len(ring) * 2 * np.pi - np.pi / 2
    far = lambda a: np.interp((a + np.pi) % (2 * np.pi) - np.pi, around[order], np.hypot(dx, dy)[order], period=2 * np.pi)
    reach = (far(angles) + far(np.pi - angles)) / 2
    return np.c_[np.cos(angles), np.sin(angles)] * reach[:, None] + centre


def ear(fur, alpha, side, across, down, apart):
    """The roundest dark spot where an ear should be. Against a dark back only its darkest part stands apart."""
    best, found = -1, None
    around = (alpha > 0.5) & (down < -0.25) & (np.hypot(across - side * 1.15, down + 1.05) < 0.95)
    for darkness in (0.42, 0.34, 0.26, 0.2, 0.15):
        dark = cv2.morphologyEx(((fur < darkness) & around).astype("u1"), cv2.MORPH_OPEN, ellipse(apart * 0.22))
        count, labels, stats, _ = cv2.connectedComponentsWithStats(dark)
        for i in range(1, count):
            spot = labels == i
            away = math.hypot(across[spot].mean() - side * 1.15, down[spot].mean() + 1.05)
            if not 0.15 < stats[i, 4] / apart**2 < 0.75 or away > 0.6:
                continue
            solid = stats[i, 4] / cv2.contourArea(cv2.convexHull(np.argwhere(spot)[:, ::-1].astype("i4")))
            if solid - away / 2 > best + 0.03:
                best, found = solid - away / 2, spot.astype("u1")
    return found


def nose(fur, across, down):
    dark = ((fur < 0.4) & (np.hypot(across, down - 0.7) < 0.4)).astype("u1")
    count, labels, stats, _ = cv2.connectedComponentsWithStats(dark)
    if count < 2:
        return [0, 65]
    spot = labels == 1 + int(np.argmax(stats[1:, 4]))
    return [round(float(axis[spot].mean()) * APART) for axis in (across, down)]


def face(light, alpha, given):
    """Its head, ears and eye patches as flat shapes, and where they lie on the picture; or what is wrong with it."""
    # On a face in shade the patches run into the nose and the body until only the darkest fur counts.
    masks = next((found for darkness in (0.44, 0.36, 0.28, 0.2) if (found := patches(light, alpha, given, darkness))), None)
    if masks is None:
        return "no two eye patches found, name them in eyes.json"
    small, big = sorted(int(mask.sum()) for mask in masks)
    if small < FRONT * big:
        return "seen from the side"
    h, w = light.shape
    left, right = (np.argwhere(mask).mean(0)[::-1] for mask in masks)
    middle, apart = (left + right) / 2, math.dist(left, right)
    turn = math.atan2(right[1] - left[1], right[0] - left[0])
    level = np.array([[math.cos(turn), math.sin(turn)], [-math.sin(turn), math.cos(turn)]])
    y, x = np.mgrid[:h, :w]
    across, down = ((x - middle[0]) * level[i, 0] + (y - middle[1]) * level[i, 1] for i in (0, 1))
    across, down = across / apart, down / apart
    fur = cv2.GaussianBlur((light * alpha).astype("f4"), (0, 0), w / 200)
    ears = [ear(fur, alpha, side, across, down, apart) for side in (-1, 1)]
    if any(found is None for found in ears):
        return "its two ears do not stand apart"

    whole = head((fur > 0.42) & (alpha > 0.5), masks, ears, across, down, apart)
    if whole is None:
        return "its head does not stand apart"

    def path(shapes, waves_kept, even=False):
        drawn = ""
        for shape in shapes:
            p = (outline(shape, waves_kept) - middle) @ level.T * APART / apart
            p = (upright(p) if even else p).round(1)
            n = len(p)
            drawn += "M%.1f %.1f" % tuple(p[0])
            for i in range(n):
                before, a, b, after = p[i - 1], p[i], p[(i + 1) % n], p[(i + 2) % n]
                drawn += "C%.1f %.1f %.1f %.1f %.1f %.1f" % (*(a + (b - before) / 6), *(b - (after - a) / 6), *b)
            drawn += "Z"
        return re.sub(r"\.0\b", "", drawn)

    return dict(
        head=path([whole], 3, even=True),
        ears=path(ears, 4),
        eyes=path(masks, 4),
        nose=nose(fur, across, down),
        x=round(middle[0] / w, 4),
        y=round(middle[1] / h, 4),
        apart=round(apart / h, 4),
        turn=round(math.degrees(turn), 1),
    )


def points(path):
    return np.array([[float(x), float(y)] for x, y in re.findall(r"(-?[\d.]+) (-?[\d.]+)(?=[CZ])", path)])


def difference(a, b):
    """How far the ears, the head and the eyes of two drawn faces lie apart, taken together."""
    total = 0
    for part, weight in (("ears", 1), ("head", 1), ("eyes", 2)):
        p, q = points(a[part]), points(b[part])
        apart = np.hypot(*(p[:, None] - q[None]).transpose(2, 0, 1))
        total += weight * (apart.min(0).mean() + apart.min(1).mean()) / 2
    return total


def panda(job):
    path, slug, given = job
    image = np.asarray(Image.open(path).convert("RGBA")).astype("f4") / 255
    colour, alpha, frame = image[..., :3], image[..., 3], image.shape[0]
    light = colour @ LUMA
    ys = np.where((alpha > 0.25).sum(1) > 8)[0]
    xs = np.where((alpha > 0.25).sum(0) > 8)[0]
    top, left = ys[0], xs[0]
    whole = np.s_[top : ys[-1] + 1, left : xs[-1] + 1]
    light, alpha, colour = light[whole], alpha[whole], colour[whole]
    # What the fur adds to grey: cream on the white, brown on the black. Kept while light and dark are evened out below.
    tint = np.clip(colour / np.maximum(light, 0.05)[..., None], 0.75, 1.3)
    # White fur bright and black fur deep on every one, whatever the light of its photo.
    inside = alpha > 0.94
    low, high = np.percentile(light[inside], [4, 93])
    light = np.clip((light - low) / (high - low), 0, None) * 0.93 + 0.035
    white = np.median(light[inside & (light > 0.5)])
    light = np.maximum(light, 1e-4) ** np.clip(np.log(0.80) / np.log(min(white, 0.97)), 0.6, 1.5)
    # The brightest fur keeps its hairs instead of running into plain white.
    solid = (alpha > 0.5).astype("f4")
    around = cv2.GaussianBlur(light * solid, (0, 0), light.shape[1] / 90) / (cv2.GaussianBlur(solid, (0, 0), light.shape[1] / 90) + 1e-4)
    away_from_edge = cv2.GaussianBlur(cv2.erode(solid, ellipse(light.shape[1] / 45)), (0, 0), light.shape[1] / 180)
    light = light + (light - around) * 0.7 * np.clip((around - 0.7) / 0.25, 0, 1) * away_from_edge
    light = np.where(light > 0.74, 0.74 + 0.25 * np.tanh((light - 0.74) / 0.25), light)
    # Light runs on past the outline, so no dark line shows where the edge is soft.
    near = cv2.GaussianBlur(light * solid, (0, 0), 6) / (cv2.GaussianBlur(solid, (0, 0), 6) + 1e-4)
    light = light * solid + np.clip(near, 0, 1) * (1 - solid)
    h, w = light.shape
    soft = cv2.GaussianBlur(tint * solid[..., None], (0, 0), 5) / (cv2.GaussianBlur(solid, (0, 0), 5) + 1e-4)[..., None]
    tint = np.where(alpha[..., None] > 0.9, tint, np.clip(soft, 0.75, 1.3))
    made_of = np.dstack([light[..., None] * tint, alpha])
    drawn = Image.fromarray((np.clip(made_of, 0, 1) * 255).round().astype("u1"), "RGBA")
    for height, name in ((LARGE, f"{slug}.webp"), (SMALL, f"{slug}-small.webp")):
        made = drawn.resize((round(w * height / h), height), Image.LANCZOS)
        made.save(OUT / name, quality=84, method=5)
    spots = given and [(x * frame - left, y * frame - top) for x, y in given]
    return slug, w / h, h / frame / FULL, face(light, alpha, spots), (left / h, top / h, frame / h)


def main():
    source = Path(sys.argv[1])
    given = json.loads((source / "eyes.json").read_text("utf-8")) if (source / "eyes.json").exists() else {}
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.webp"):
        old.unlink()
    with ProcessPoolExecutor(4) as pool:
        made = list(pool.map(panda, [(path, path.stem, given.get(path.stem)) for path in sorted(source.glob("*.png"))]))
    entries = []
    faces = {slug: found for slug, _, _, found, _ in made if not isinstance(found, str)}
    for slug, shape, tall, found, (left, top, size) in made:
        if isinstance(found, str):
            print(f"left out {slug}: {found}")
            for file in OUT.glob(f"{slug}*.webp"):
                file.unlink()
            continue
        alike = [other for other, its in faces.items() if other != slug and difference(found, its) < ALIKE]
        if alike:
            print(f"{slug} looks like {', '.join(alike)}")
        moving = ""
        if (source / "moving" / f"{slug}.webp").exists():
            shutil.copy(source / "moving" / f"{slug}.webp", OUT / f"{slug}-moving.webp")
            across, high = Image.open(source / "moving" / f"{slug}.webp").size
            top += (high / across - 1) * size
            moving = f'moving: {{ source: require("../../../assets/pandas/{slug}-moving.webp"), left: {left:.4f}, top: {top:.4f}, width: {size:.4f}, height: {size * high / across:.4f} }}, '
        entries.append(
            f'  "{slug}": {{ large: require("../../../assets/pandas/{slug}.webp"), small: require("../../../assets/pandas/{slug}-small.webp"), '
            f'{moving}shape: {shape:.3f}, tall: {tall:.3f}, alike: {json.dumps(alike)}, face: {json.dumps(found)} }},'
        )
    (ROOT / "src/features/portraits/pictures.ts").write_text(
        "// Generated by scripts/panda-pictures.py. Do not edit.\n"
        f"/** Its own face in flat shapes: level, the eyes {APART} apart around 0, 0. */\n"
        "export interface Face {\n  head: string;\n  ears: string;\n  eyes: string;\n  /** The middle of its nose. */\n  nose: readonly [number, number];\n"
        "  /** The middle between the eyes, as parts of the picture's width and height. */\n  x: number;\n  y: number;\n"
        "  /** How far apart they are, as a part of the picture's height. */\n  apart: number;\n"
        "  /** How far the head leans, in degrees. */\n  turn: number;\n}\n\n"
        "export interface Picture {\n  large: number;\n  small: number;\n  /** The same panda moving, in a frame this big that begins this far left of and above the picture: parts of its height. */\n  moving?: { source: number; left: number; top: number; width: number; height: number };\n  /** Width by height. */\n  shape: number;\n"
        "  /** Its height beside a usual panda's. */\n  tall: number;\n  /** Pandas whose drawn face can hardly be told from this one. */\n  alike: readonly string[];\n  face: Face;\n}\n\n"
        "export const PICTURES: Readonly<Record<string, Picture>> = {\n" + "\n".join(entries) + "\n};\n",
        encoding="utf-8",
        newline="\n",
    )
    print(f"{len(entries)} pandas, {sum(f.stat().st_size for f in OUT.iterdir()) / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
