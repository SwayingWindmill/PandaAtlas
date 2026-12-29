"""Makes assets/heroes/ and src/features/portraits/heroes.ts: photos of pandas that stand in front of their own name.

Each photo is laid out so that the top of the head is at the same height in all of them. Where it does not reach far
enough up, the wall behind goes on, out of focus; where that wall is too light for a white name, it is made darker. The
panda itself is not redrawn: the photo as a whole is resized, and sharpened where it was small.

  python hero-photos.py <originals> <model.onnx> [slug ...]

<originals> holds one photo for every line of PHOTOS, by the name given there: the originals are not in the repository.
The model is any BiRefNet that cuts out what is in front (https://github.com/ZhengPeng7/BiRefNet, MIT) as ONNX, 1024 x 1024.
Needs onnxruntime, opencv-contrib-python-headless, numpy and pillow.
"""

import json
import sys
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image

WIDTH, HEIGHT, CROWN, FRONT = 1170, 1740, 690, 960
WHOLE = (780, 1160)
# Over so many dots its sides fade out.
SIDE = 64

# slug: file, middle of the face across, top of the head down, half the width of the head (parts of the photo's width,
# height, width), half the width it gets here, and who took it: with the licence, and that it was changed, where that is
# asked for.
PHOTOS = {
    "an-an-hk-2019": ("place/an-an-hk-2019.png", 0.515, 0.14, 0.128, 0.36, "Eugene Lee / SCMP"),
    "bai-yun": ("new/bai-yun.png", 0.44, 0.195, 0.232, 0.378, "mliu92，Wikimedia Commons，CC BY-SA 2.0，背景改过"),
    "bao-bao": ("hio/0.jpg", 0.57, 0.2, 0.3, 0.378, "Amaury Laporte，Wikimedia Commons，CC BY 2.0，背景改过"),
    "bao-li": ("gal3/e187c2602bf588ab2f42d09a4d29079cee943930457fa23e452943a649d9351f.webp", 0.7, 0.125, 0.172, 0.378, "Smithsonian's National Zoo and Conservation Biology Institute"),
    "bao-yuan-urumqi": ("place/bao-yuan-urumqi.png", 0.545, 0.175, 0.1, 0.26, "China Daily"),
    "bei-bei": ("hio/154.jpg", 0.485, 0.17, 0.19, 0.378, "Ron Cogswell，Wikimedia Commons，CC BY 2.0，背景改过"),
    "chen-xing-malaysia": ("place/chen-xing-malaysia.png", 0.33, 0.03, 0.2, 0.36, "Chong Voon Chung / Xinhua"),
    "fu-bao": ("gal3/ccd785573084c6601e409dd7e80198711c5111d7b952afc294c742e5f3f6316b.webp", 0.46, 0.235, 0.11, 0.27, "Xue Chen / Xinhua"),
    "fu-shuang-atlanta": ("place/fu-shuang-atlanta.png", 0.575, 0.1, 0.17, 0.36, "AP"),
    "he-feng-shanghai-1028": ("big/he-feng-shanghai-1028.webp", 0.475, 0.11, 0.235, 0.378, "《看熊猫》/ 读者报"),
    "he-hua-chengdu": ("new/he-hua.png", 0.735, 0.226, 0.19, 0.378, "iPanda via Caixin Global"),
    "hua-meng-meng-wuhan-2019": ("place/hua-meng-meng-wuhan-2019.png", 0.555, 0.255, 0.155, 0.34, "Du Zixuan / Xinhua"),
    "huanlili": ("big/huanlili.webp", 0.38, 0.215, 0.24, 0.378, "ZooParc de Beauval"),
    "hui-bao": ("new/hui-bao.png", 0.345, 0.07, 0.165, 0.36, "Samsung C&T / Everland"),
    "kai-kai-singapore": ("new/kai-kai-singapore.png", 0.59, 0.08, 0.16, 0.29, "Actuall7，Wikimedia Commons，CC BY 4.0，背景改过"),
    "katyusha": ("pop/katyusha.webp", 0.6, 0.26, 0.17, 0.36, "Xinhua"),
    "lan-yun-vienna": ("new/lan-yun-vienna.png", 0.5, 0.03, 0.148, 0.28, "CCRCGP via ORF"),
    "le-bao": ("gal3/ae523efb9b776d5382cb809ab80fa04afb29f59398726298d3e1d75c104557a2.webp", 0.46, 0.28, 0.165, 0.28, "Samsung C&T / Everland"),
    "lei-lei": ("big/lei-lei.webp", 0.655, 0.09, 0.18, 0.378, "Tokyo Zoological Park Society / Ueno Zoo"),
    "lun-lun": ("big/lun-lun.webp", 0.4, 0.04, 0.2, 0.378, "O01326，Wikimedia Commons，CC BY-SA 4.0，背景改过"),
    "mei-lan": ("big/mei-lan.webp", 0.67, 0.09, 0.21, 0.378, "Rob，Wikimedia Commons，CC BY 2.0，背景改过"),
    "mei-xiang": ("hio/143.jpg", 0.645, 0.2, 0.085, 0.27, "angela n.，Wikimedia Commons，CC BY 2.0，背景改过"),
    "meng-lan": ("new/meng-lan-b.png", 0.7, 0.215, 0.135, 0.3, "Han Haidan / China News Service"),
    "nian-nian-yangzhou-expo-2018": ("big/nian-nian-yangzhou-expo-2018.webp", 0.555, 0.13, 0.22, 0.378, "仪征市融媒体中心 / 看熊猫杂志"),
    "qi-cheng-fuzhou": ("pop/qi-cheng-fuzhou.webp", 0.545, 0.14, 0.1, 0.26, "Fuzhou Panda World via Fuzhou News"),
    "qing-bao": ("gal3/6f12104ffa2b01ab1977cdba692f91307683fdfd57b0716a21b257e9d0685aa1.webp", 0.485, 0.17, 0.195, 0.378, "CCRCGP via Xinhua"),
    "qizai-qinling": ("new/qizai-qinling.png", 0.4, 0.13, 0.29, 0.378, "Xinhua"),
    "rauhin-shirahama": ("new/rauhin-shirahama.png", 0.505, 0.177, 0.1, 0.26, "Adventure World via るるぶ"),
    "ri-ri": ("big/ri-ri.webp", 0.405, 0.15, 0.2, 0.378, "Tokyo Zoological Park Society / Ueno Zoo"),
    "rui-bao": ("new/rui-bao.png", 0.592, 0.14, 0.113, 0.378, "Samsung C&T / Everland"),
    "saihin-shirahama": ("new/saihin-shirahama.png", 0.5, 0.1, 0.145, 0.34, "Adventure World via るるぶ"),
    "shin-shin": ("hio/129.jpg", 0.47, 0.115, 0.25, 0.378, "江戸村のとくぞう，Wikimedia Commons，CC BY-SA 4.0，背景改过"),
    "tai-shan": ("new/tai-shan.png", 0.61, 0.068, 0.17, 0.33, "Pandora_60，Wikimedia Commons，CC BY-SA 2.0，背景改过"),
    "tian-tian": ("hio/163.jpg", 0.495, 0.225, 0.11, 0.33, "O01326，Wikimedia Commons，CC BY-SA 4.0，背景改过"),
    "wang-wang": ("big/wang-wang.webp", 0.51, 0.08, 0.31, 0.378, "Manyman，Wikimedia Commons，CC BY-SA 3.0，背景改过"),
    "xiang-xiang": ("big/xiang-xiang.webp", 0.51, 0.095, 0.18, 0.378, "Tokyo Zoological Park Society / Ueno Zoo"),
    "xiao-qi-ji": ("hio/144.jpg", 0.462, 0.085, 0.262, 0.378, "angela n.，Wikimedia Commons，CC BY 2.0，背景改过"),
    "xiao-xiao": ("big/xiao-xiao.webp", 0.45, 0.085, 0.18, 0.378, "Tokyo Zoological Park Society / Ueno Zoo"),
    "xin-bao": ("big/xin-bao.webp", 0.45, 0.2, 0.267, 0.378, "San Diego Zoo Wildlife Alliance"),
    "xing-hui": ("big/xing-hui.webp", 0.51, 0.125, 0.33, 0.378, "Pairi Daiza"),
    "xing-qiu": ("pop/xing-qiu.webp", 0.53, 0.14, 0.175, 0.31, "Adelaide Zoo / Zoos SA"),
    "xiu-qiu-youyou-mother": ("big/xiu-qiu-youyou-mother.webp", 0.47, 0.32, 0.18, 0.378, "读者报 / 看熊猫"),
    "yang-guang": ("big/yang-guang.webp", 0.46, 0.17, 0.172, 0.378, "Edinburgh Zoo / RZSS"),
    "you-you-madrid": ("place/you-you-madrid.png", 0.55, 0.115, 0.195, 0.36, "Guangzhou Zoo via Newsgd"),
    "yuan-yuan-1294": ("big/yuan-yuan-1294.webp", 0.555, 0.22, 0.165, 0.378, "华声在线 / 新湖南"),
    "yun-zi": ("hio/42.jpg", 0.545, 0.15, 0.165, 0.378, "Mike Lee，Wikimedia Commons，CC BY 3.0，背景改过"),
    "zhen-zhen": ("big/zhen-zhen.webp", 0.39, 0.14, 0.205, 0.378, "San Diego Zoo Wildlife Alliance"),
    "zhi-shi": ("place/zhi-shi.png", 0.53, 0.195, 0.105, 0.27, "赵宇航 / 中新社"),
    "zhu-yu-madrid": ("new/zhu-yu.png", 0.53, 0.073, 0.17, 0.378, "CMG"),
}
# The middle of the face, down the photo, where it is lower than reckoned from the top: the back stands higher than the
# head, or the head hangs.
LOW_FACES = {"kai-kai-singapore": 0.31, "lan-yun-vienna": 0.42, "tai-shan": 0.36}
# The model only finds both ears of these in a photo of the head alone.
CLOSER = {"zhi-shi"}
# Ears as dark as the wall behind them, which the model does not find: their outlines, in parts of the photo.
EARS = {
    "an-an-hk-2019": [
        [(0.4024, 0.1833), (0.4059, 0.201), (0.4162, 0.2111), (0.4324, 0.1943), (0.4676, 0.1524), (0.4653, 0.1405), (0.4574, 0.129), (0.4471, 0.1246), (0.4353, 0.1281), (0.4265, 0.1391), (0.4162, 0.1524), (0.4103, 0.1701)],
        [(0.5624, 0.1612), (0.5612, 0.148), (0.5662, 0.1396), (0.5765, 0.1387), (0.5941, 0.1436), (0.6059, 0.1524), (0.6147, 0.1656), (0.6221, 0.1811), (0.6235, 0.2032), (0.62, 0.2275), (0.6132, 0.2341), (0.6, 0.1988)],
    ],
}

APP = Path(__file__).resolve().parent.parent
OUT = APP / "assets/heroes"


def blur(image, sigma):
    return cv2.GaussianBlur(image, (0, 0), sigma)


def cut_out(session, image):
    """How much of each dot belongs to the panda."""
    height, width = image.shape[:2]
    small = cv2.resize(image, (1024, 1024), interpolation=cv2.INTER_AREA)[..., ::-1].astype("f4") / 255
    small = (small - np.array([0.485, 0.456, 0.406], "f4")) / np.array([0.229, 0.224, 0.225], "f4")
    seen = session.run(None, {session.get_inputs()[0].name: small.transpose(2, 0, 1)[None].astype("f4")})[-1][0, 0]
    if seen.min() < -0.01 or seen.max() > 1.01:
        seen = 1 / (1 + np.exp(-seen))
    return cv2.resize(seen.astype("f4"), (width, height), interpolation=cv2.INTER_CUBIC).clip(0, 1)


def panda_in(session, slug, image):
    height, width = image.shape[:2]
    _, across, crown, half, _, _ = PHOTOS[slug]
    panda = cut_out(session, image)
    if slug in CLOSER:
        reach = half * width
        left, right = max(0, int(across * width - 1.5 * reach)), int(across * width + 1.5 * reach)
        top, foot = max(0, int(crown * height - 0.7 * reach)), int(crown * height + 1.9 * reach)
        # Lower down, the closer photo cuts through the body: it counts for less and less there.
        less = np.interp(np.arange(top, foot), [crown * height + 0.5 * reach, crown * height + reach], [1, 0])[:, None]
        closer = cut_out(session, image[top:foot, left:right]) * less
        panda[top:foot, left:right] = np.maximum(panda[top:foot, left:right], closer.astype("f4"))
    for ear in EARS.get(slug, []):
        outline = np.zeros((height, width), "f4")
        cv2.fillPoly(outline, [np.round(np.array(ear) * (width, height)).astype("i4")], 1)
        panda = np.maximum(panda, blur(outline, width / 700))
    return panda


def lay_out(image, panda, across, crown, half, big):
    """The photo at its place, and which part of it is the panda; also where the face is across."""
    zoom = big * WIDTH / (half * image.shape[1])
    image = cv2.resize(image, None, fx=zoom, fy=zoom, interpolation=cv2.INTER_AREA if zoom < 1 else cv2.INTER_LANCZOS4)
    panda = cv2.resize(panda, (image.shape[1], image.shape[0]))
    if zoom > 1.4:
        image = cv2.addWeighted(image, 1.5, blur(image, zoom * 0.7), -0.5, 0)
    left = max(0, min(round(across * image.shape[1] - WIDTH / 2), image.shape[1] - WIDTH))
    face = (across * image.shape[1] - left) / WIDTH
    image, panda = image[:, left : left + WIDTH], panda[:, left : left + WIDTH]
    top = round(CROWN - crown * image.shape[0])
    skip, start = max(0, -top), max(0, top)
    rows = min(image.shape[0] - skip, HEIGHT - start)
    page, mask = np.zeros((HEIGHT, WIDTH, 3), "f4"), np.zeros((HEIGHT, WIDTH), "f4")
    wall, inside = image[skip : skip + rows].astype("f4"), panda[skip : skip + rows]
    page[start : start + rows], mask[start : start + rows] = wall, inside
    if start > 0:
        behind = (inside < 0.02).astype("f4")
        fill = blur(wall * behind[..., None], 60) / (blur(behind, 60)[..., None] + 1e-3)
        above = blur(cv2.resize(fill[:50].mean(0, keepdims=True).astype("f4"), (WIDTH, 1)), 80)
        above = above * 0.35 + above.mean((0, 1)) * 0.65
        page[:start] = above * (0.6 + 0.4 * np.linspace(0, 1, start)[:, None, None] ** 0.8)
        ramp = np.linspace(0, 1, min(240, rows))[:, None, None]
        ramp = ramp * ramp * (3 - 2 * ramp)
        near, body = len(ramp), inside[: len(ramp), :, None]
        page[start : start + near] = (above * (1 - ramp) + wall[:near] * ramp) * (1 - body) + wall[:near] * body
    if start + rows < HEIGHT:
        page[start + rows :] = page[start + rows - 1].mean(0)
    page += np.random.default_rng(1).normal(0, 1.6, (HEIGHT, WIDTH, 1))
    # A white name has to be read on what is behind the panda.
    name = page[340:760] @ np.array([0.114, 0.587, 0.299], "f4")
    dim = min(1, 118 / name[mask[340:760] < 0.3].mean())
    page *= (1 - (1 - dim) * (1 - mask))[..., None]
    return page.clip(0, 255).astype("u1")[..., ::-1], mask, face


# Something in front of the panda or beside it got cut out with it. That only shows on another ground than that of the photo.
HOLES = {
    "bao-bao",
    "bei-bei",
    "chen-xing-malaysia",
    "hua-meng-meng-wuhan-2019",
    "hui-bao",
    "katyusha",
    "lun-lun",
    "mei-lan",
    "tai-shan",
    "xiu-qiu-youyou-mother",
    "zhen-zhen",
    "zhi-shi",
}


def whole_of(photo, mask):
    """The whole panda without the wall behind it, for the tiles of the home screen: its soft edge takes the colour of its fur."""
    solid = (mask > 0.95).astype("f4")
    near = blur(solid, 6)
    fur = blur(photo.astype("f4") * solid[..., None], 6) / (near[..., None] + 1e-4)
    edge = (((1 - mask) * 1.6).clip(0, 1) * (near > 0.02))[..., None]
    whole = np.dstack([photo * (1 - edge) + fur * edge, mask * 255]).clip(0, 255).astype("u1")
    whole = cv2.resize(whole, WHOLE, interpolation=cv2.INTER_AREA)
    # Where the panda goes on beyond the photo, it fades out instead of ending in a straight line.
    inside = np.minimum(np.arange(WHOLE[0]), np.arange(WHOLE[0])[::-1]) / SIDE
    whole[..., 3] = whole[..., 3] * np.clip(inside, 0, 1) ** 1.5
    whole[whole[..., 3] < 3] = 0
    return whole


def ground_of(photo, mask):
    """The colour behind the panda, dark enough for white words. The same measure as in photo-looks.mjs."""
    small = np.array(Image.fromarray(photo).resize((117, 174))).reshape(-1, 3) / 255
    small = small[cv2.resize(mask, (117, 174)).reshape(-1) < 0.5]
    linear = np.where(small <= 0.04045, small / 12.92, ((small + 0.055) / 1.055) ** 2.4)
    lms = np.cbrt(linear @ np.array([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]]).T)
    lab = lms @ np.array([[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]]).T
    weight = np.hypot(lab[:, 1], lab[:, 2]) + 0.004
    a, b = (lab[:, 1:] * weight[:, None]).sum(0) / weight.sum()
    keep = min(1, 0.058 / np.hypot(a, b))
    a, b, light = a * keep, b * keep, 0.36
    lms = np.array([light + 0.3963377774 * a + 0.2158037573 * b, light - 0.1055613458 * a - 0.0638541728 * b, light - 0.0894841775 * a - 1.291485548 * b]) ** 3
    linear = np.clip(np.array([[4.0767416621, -3.3077115913, 0.2309699292], [-1.2684380046, 2.6097574011, -0.3413193965], [-0.0041960863, -0.7034186147, 1.707614701]]) @ lms, 0, 1)
    return "#" + "".join(f"{round(c * 255):02x}" for c in np.where(linear <= 0.0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - 0.055))


HEAD = """/** Photos where the panda stands in front of its own name: the photo, and the panda in it once more, cut out. */
export interface HeroPhoto {
  photo: number;
  front: number;
  /** All of the panda, cut out, at two thirds of the size. */
  whole: number;
  /** The cut-out has holes that show where the photo is not behind it. */
  holes?: true;
  /** The dark colour the page goes on in below it. */
  ground: string;
  face: readonly [x: number, y: number, half: number];
  /** Who took it, and what else its licence asks to be said. */
  by: string;
}

export const HERO_SIZE = { width: 1170, height: 1740 } as const;
/** How far down the top of the head is in all of them. */
export const CROWN = 690;
/** The cut-out only goes down to here: the name is above it. */
export const HERO_FRONT = 960;

/** Made by scripts/hero-photos.py. */
export const HEROES: Readonly<Record<string, HeroPhoto>> = {
"""


def entry(slug, ground, face, down, big, by):
    lines = [
        f'photo: require("../../../assets/heroes/{slug}.webp")',
        f'front: require("../../../assets/heroes/{slug}-front.webp")',
        f'whole: require("../../../assets/heroes/{slug}-whole.webp")',
        *(["holes: true"] if slug in HOLES else []),
        f'ground: "{ground}"',
        f"face: [{round(face, 3)}, {round(down / HEIGHT, 3)}, {big}]",
        f"by: {json.dumps(by, ensure_ascii=False)}",
    ]
    return f'  "{slug}": {{\n' + "".join(f"    {line},\n" for line in lines) + "  },\n"


def main(originals, model, *only):
    options = ort.SessionOptions()
    options.log_severity_level = 3
    options.enable_cpu_mem_arena = False
    options.intra_op_num_threads = 6
    session = ort.InferenceSession(model, options, providers=["CPUExecutionProvider"])
    OUT.mkdir(parents=True, exist_ok=True)
    entries = []
    for slug, (file, across, crown, half, big, by) in sorted(PHOTOS.items()):
        if only and slug not in only:
            continue
        image = cv2.imread(str(Path(originals) / file))
        if image.shape[1] > 3400:
            image = cv2.resize(image, None, fx=3400 / image.shape[1], fy=3400 / image.shape[1], interpolation=cv2.INTER_AREA)
        photo, mask, face = lay_out(image, panda_in(session, slug, image), across, crown, half, big)
        Image.fromarray(photo).save(OUT / f"{slug}.webp", quality=84, method=4)
        front = np.dstack([photo, (mask * 255).astype("u1")])[:FRONT].copy()
        front[front[..., 3] < 3] = 0
        Image.fromarray(front).save(OUT / f"{slug}-front.webp", quality=84, alpha_quality=92, method=4)
        Image.fromarray(whole_of(photo, mask)).save(OUT / f"{slug}-whole.webp", quality=80, alpha_quality=90, method=4)
        height = big * WIDTH / half * image.shape[0] / image.shape[1]
        down = CROWN + ((LOW_FACES[slug] - crown) * height if slug in LOW_FACES else big * WIDTH * 0.92)
        entries.append(entry(slug, ground_of(photo, mask), face, down, big, by))
        print(slug, flush=True)
    # With some of them picked out, heroes.ts stays as it is and only their pictures are made again.
    if not only:
        (APP / "src/features/portraits/heroes.ts").write_text(HEAD + "".join(entries) + "};\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main(*sys.argv[1:])
