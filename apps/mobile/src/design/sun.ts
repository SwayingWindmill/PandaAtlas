import { EVENING, MORNING } from "./hill-light.ts";

// The colour of a place is the height of the sun there. Colours are OKLab, so blends keep their strength.

export type Lab = readonly [l: number, a: number, b: number];
export type Rgb = readonly [r: number, g: number, b: number];

export interface Spot {
  lat: number;
  lng: number;
}

/** Where most pandas in human care live: the light when no one home is meant. */
export const CHENGDU: Spot = { lat: 30.7, lng: 104 };

export interface Light {
  sky: Lab;
  hill: Lab;
  dark: boolean;
}

const RAD = Math.PI / 180;
const sin = (degrees: number) => Math.sin(degrees * RAD);
const cos = (degrees: number) => Math.cos(degrees * RAD);
/** Into −180…180. */
const half = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;
const sinceEpoch = (ms: number) => ms / 86_400_000 - 10957.5;

function hexToRgb(hex: string): Rgb {
  const part = (start: number) => parseInt(hex.slice(start, start + 2), 16) / 255;
  return [part(1), part(3), part(5)];
}
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (value: number) => {
  const c = Math.min(1, Math.max(0, value));
  return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
};

export function toLab(rgb: Rgb): Lab {
  const [r, g, b] = [toLinear(rgb[0]), toLinear(rgb[1]), toLinear(rgb[2])];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function toRgb([L, a, b]: Lab): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

export function toHex(lab: Lab): string {
  return `#${toRgb(lab).map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("")}`;
}

export function blend(from: Lab, to: Lab, t: number): Lab {
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
}

/** Blends round the colour circle. A straight blend from blue to orange would pass through grey. */
export function turn(from: Lab, to: Lab, t: number): Lab {
  const [strengthFrom, strengthTo] = [Math.hypot(from[1], from[2]), Math.hypot(to[1], to[2])];
  if (strengthFrom < 0.02 || strengthTo < 0.02) return blend(from, to, t);
  const start = Math.atan2(from[2], from[1]);
  const way = Math.atan2(to[2], to[1]) - start;
  const angle = start + (way - Math.round(way / (2 * Math.PI)) * 2 * Math.PI) * t;
  const strength = strengthFrom + (strengthTo - strengthFrom) * t;
  return [from[0] + (to[0] - from[0]) * t, strength * Math.cos(angle), strength * Math.sin(angle)];
}

type Stop = readonly [height: number, sky: Lab, hill: Lab];
const stops = (list: typeof MORNING): Stop[] => list.map(([height, sky, hill]) => [height, toLab(hexToRgb(sky)), toLab(hexToRgb(hill))]);
const BEFORE_NOON = stops(MORNING);
const AFTER_NOON = stops(EVENING);

/** Height above the horizon and hour angle, both in degrees. Before its highest point the hour angle is negative. */
export interface Height {
  height: number;
  hour: number;
}

function seen(ms: number, { lat, lng }: Spot, ascension: number, declination: number): Height {
  const hour = half(280.46062 + 360.98564737 * sinceEpoch(ms) + lng - ascension);
  return { height: Math.asin(sin(lat) * sin(declination) + cos(lat) * cos(declination) * cos(hour)) / RAD, hour };
}

// Low-precision Sun and Moon of the Astronomical Almanac, good to about half a degree.
export function sunAt(ms: number, spot: Spot): Height {
  const days = sinceEpoch(ms);
  const anomaly = 357.529 + 0.98560028 * days;
  const longitude = 280.459 + 0.98564736 * days + 1.915 * sin(anomaly) + 0.02 * sin(2 * anomaly);
  const ascension = Math.atan2(cos(23.439) * sin(longitude), cos(longitude)) / RAD;
  return seen(ms, spot, ascension, Math.asin(sin(23.439) * sin(longitude)) / RAD);
}

/** `phase` is 0 at new moon and 180 at full moon. */
export function moonAt(ms: number, spot: Spot): Height & { phase: number } {
  const T = sinceEpoch(ms) / 36525;
  const longitude =
    218.32 + 481267.881 * T + 6.29 * sin(135 + 477198.87 * T) - 1.27 * sin(259.3 - 413335.36 * T) + 0.66 * sin(235.7 + 890534.22 * T)
    + 0.21 * sin(269.9 + 954397.74 * T) - 0.19 * sin(357.5 + 35999.05 * T) - 0.11 * sin(186.5 + 966404.03 * T);
  const latitude =
    5.13 * sin(93.3 + 483202.02 * T) + 0.28 * sin(228.2 + 960400.89 * T) - 0.28 * sin(318.3 + 6003.15 * T) - 0.17 * sin(217.6 - 407332.21 * T);
  const x = cos(latitude) * cos(longitude);
  const y = 0.9175 * cos(latitude) * sin(longitude) - 0.3978 * sin(latitude);
  const z = 0.3978 * cos(latitude) * sin(longitude) + 0.9175 * sin(latitude);
  const sunLongitude = 280.46 + 36000.77 * T + 1.915 * sin(357.53 + 35999.05 * T);
  return { ...seen(ms, spot, Math.atan2(y, x) / RAD, Math.asin(z) / RAD), phase: half(longitude - sunLongitude - 180) + 180 };
}

export function lightAt(ms: number, spot: Spot): Light {
  const { height, hour } = sunAt(ms, spot);
  const list = hour < 0 ? BEFORE_NOON : AFTER_NOON;
  const above = list.findIndex(([at], index) => index > 0 && height <= at);
  const next = above === -1 ? list.length - 1 : above;
  const from = list[next - 1]!;
  const to = list[next]!;
  const t = Math.min(1, Math.max(0, (height - from[0]) / (to[0] - from[0])));
  return { sky: blend(from[1], to[1], t), hill: blend(from[2], to[2], t), dark: height < -4 };
}
