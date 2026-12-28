// Writes packages/my-panda/src/photos/photo-looks.ts: for every published cover photo a tiny blurred stand-in, shown while the photo
// itself is still on its way, the dark colour its page goes on in, and its size. Run it again when covers were added; one
// that is missing gets no blur and a grey page.
//   node apps/mobile/scripts/photo-looks.mjs
import { Buffer } from "node:buffer";
import { writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

const API = "https://api.zhipanda.com/api/v2";
const OUT = path.resolve(import.meta.dirname, "../../../packages/my-panda/src/photos/photo-looks.ts");
const AT_ONCE = 8;

async function get(url) {
  for (let left = 3; ; left -= 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      return response;
    } catch (error) {
      if (left === 0) throw error;
    }
  }
}

/** ThumbHash by Evan Wallace (MIT, https://evanw.github.io/thumbhash/), for pictures without transparency. */
function thumbHash(w, h, rgb) {
  const [l, p, q] = [[], [], []];
  for (let i = 0; i < w * h; i += 1) {
    const [r, g, b] = [rgb[i * 3] / 255, rgb[i * 3 + 1] / 255, rgb[i * 3 + 2] / 255];
    l.push((r + g + b) / 3);
    p.push((r + g) / 2 - b);
    q.push(r - g);
  }
  const longest = Math.max(w, h);
  const channel = (values, nx, ny) => {
    let dc = 0;
    let scale = 0;
    const ac = [];
    for (let cy = 0; cy < ny; cy += 1) {
      for (let cx = 0; cx * ny < nx * (ny - cy); cx += 1) {
        let f = 0;
        for (let y = 0; y < h; y += 1) {
          const fy = Math.cos((Math.PI / h) * cy * (y + 0.5));
          for (let x = 0; x < w; x += 1) f += values[x + y * w] * Math.cos((Math.PI / w) * cx * (x + 0.5)) * fy;
        }
        f /= w * h;
        if (cx || cy) {
          ac.push(f);
          scale = Math.max(scale, Math.abs(f));
        } else dc = f;
      }
    }
    return [dc, scale ? ac.map((f) => 0.5 + (0.5 / scale) * f) : ac, scale];
  };
  const [lx, ly] = [w, h].map((side) => Math.max(1, Math.round((7 * side) / longest)));
  const [lDc, lAc, lScale] = channel(l, Math.max(3, lx), Math.max(3, ly));
  const [pDc, pAc, pScale] = channel(p, 3, 3);
  const [qDc, qAc, qScale] = channel(q, 3, 3);
  const landscape = w > h;
  const header24 = Math.round(63 * lDc) | (Math.round(31.5 + 31.5 * pDc) << 6) | (Math.round(31.5 + 31.5 * qDc) << 12) | (Math.round(31 * lScale) << 18);
  const header16 = (landscape ? ly : lx) | (Math.round(63 * pScale) << 3) | (Math.round(63 * qScale) << 9) | (Number(landscape) << 15);
  const bytes = [header24 & 255, (header24 >> 8) & 255, header24 >> 16, header16 & 255, header16 >> 8];
  let index = 0;
  for (const ac of [lAc, pAc, qAc]) {
    for (const f of ac) {
      const at = 5 + (index >> 1);
      bytes[at] = (bytes[at] ?? 0) | (Math.round(15 * f) << ((index & 1) << 2));
      index += 1;
    }
  }
  return Buffer.from(bytes).toString("base64").replace(/=+$/, "");
}

/** The colour that is strongest in a photo, as dark as white words need it. Fur has next to no colour, so it hardly counts. */
function groundOf(rgb) {
  const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  let [a, b, weight] = [0, 0, 0];
  for (let i = 0; i < rgb.length; i += 3) {
    const [r, g, bl] = [linear(rgb[i] / 255), linear(rgb[i + 1] / 255), linear(rgb[i + 2] / 255)];
    const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * bl, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * bl, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * bl].map(Math.cbrt);
    const [pa, pb] = [1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
    const w = Math.hypot(pa, pb) ** 1.5;
    a += pa * w;
    b += pb * w;
    weight += w;
  }
  [a, b] = weight > 0 ? [a / weight, b / weight] : [0, 0];
  const chroma = Math.hypot(a, b);
  const scale = chroma > 0 ? Math.min(0.058, chroma * 0.8) / chroma : 0;
  const L = 0.37;
  const [l, m, s] = [L + 0.3963377774 * a * scale + 0.2158037573 * b * scale, L - 0.1055613458 * a * scale - 0.0638541728 * b * scale, L - 0.0894841775 * a * scale - 1.291485548 * b * scale].map((v) => v ** 3);
  const channels = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return `#${channels.map((v) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))).toString(16).padStart(2, "0")).join("")}`;
}

const { items: pandas } = await (await get(`${API}/pandas`)).json();
const covers = [];
for (let start = 0; start < pandas.length; start += 50) {
  const ids = pandas.slice(start, start + 50).map(({ pandaId }) => pandaId);
  covers.push(...(await (await get(`${API}/panda-covers?ids=${ids.join(",")}`)).json()).items);
}
const urls = [...new Set(covers.map(({ objectKey }) => objectKey))];
const looks = new Map();
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let url = urls.pop(); url; url = urls.pop()) {
      try {
        const photo = sharp(Buffer.from(await (await get(url)).arrayBuffer()));
        const { width, height } = await photo.metadata();
        const { data, info } = await photo.resize(64, 64, { fit: "inside" }).flatten().toColourspace("srgb").removeAlpha().raw().toBuffer({ resolveWithObject: true });
        looks.set(path.basename(url).slice(0, 10), [thumbHash(info.width, info.height, data), groundOf(data), width, height]);
      } catch (error) {
        console.error(`left out ${url}: ${error.message}`);
      }
    }
  }),
);
const lines = [...looks].sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, look]) => `  "${key}": ${JSON.stringify(look)},`);
await writeFile(OUT, `// Generated by apps/mobile/scripts/photo-looks.mjs. Do not edit.\n/** ThumbHash, dark colour, width and height of each cover photo, by the first letters of its file name. */\nexport const LOOKS: Readonly<Record<string, readonly [blur: string, ground: string, width: number, height: number]>> = {\n${lines.join("\n")}\n};\n`);
console.log(`${looks.size} of ${covers.length}`);
