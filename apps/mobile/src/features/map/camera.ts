import { type EarthPoint, MAP_EXTENTS, type MapName, toEarth, toScreen } from "@zhipanda/world-map";

/** Radians on the map: x to the east, y to the south. */
export interface Spot {
  x: number;
  y: number;
}

/** What stands in the middle of the view, and how many dots a radian takes. */
export interface Camera extends Spot {
  k: number;
}

/** The part of the screen where the map can be seen, between the words above and the cards below. */
export interface Stage {
  width: number;
  height: number;
  top: number;
  bottom: number;
}

const UNIT = { width: 0, height: 0, scale: 1, left: 0, top: 0 };

export const spotOf = (place: EarthPoint): Spot => toScreen(UNIT, place);
export const placeOf = ({ x, y }: Spot): EarthPoint => toEarth(UNIT, x, y);
export const middleOf = ({ top, bottom }: Stage): number => (top + bottom) / 2;

export function onScreen(spot: Spot, camera: Camera, stage: Stage): Spot {
  return { x: stage.width / 2 + (spot.x - camera.x) * camera.k, y: middleOf(stage) + (spot.y - camera.y) * camera.k };
}

/** Where a picture of the map lies. */
export function pictureBox(name: MapName) {
  const { west, east, north, south } = MAP_EXTENTS[name];
  const [from, to] = [spotOf({ longitude: west, latitude: north }), spotOf({ longitude: east, latitude: south })];
  return { x: from.x, y: from.y, width: to.x - from.x, height: to.y - from.y };
}

const EARTH = pictureBox("world");
const FARTHEST = 110;
const NEAREST = 1600;
/** Below this the whole earth is what one looks at. */
export const FAR = 200;

export const CHINA: Camera = { ...spotOf({ longitude: 109, latitude: 31 }), k: 430 };
export const WORLD: Camera = { ...spotOf({ longitude: 66, latitude: 22 }), k: 150 };

const between = (low: number, value: number, high: number) => Math.min(high, Math.max(low, value));

/** Keeps the edge of the map out of sight. */
export function within(camera: Camera, { width }: Stage): Camera {
  const k = between(Math.max(FARTHEST, width / EARTH.width), camera.k, NEAREST);
  const half = width / 2 / k;
  return { k, x: between(EARTH.x + half, camera.x, EARTH.x + EARTH.width - half), y: between(spotOf({ longitude: 0, latitude: 66 }).y, camera.y, spotOf({ longitude: 0, latitude: -40 }).y) };
}

/** Close enough to a home for the nearest other one to stand beside it. */
export function closeTo(home: Spot & { abroad: boolean }, homes: readonly Spot[]): Camera {
  const others = homes.map(({ x, y }) => Math.hypot(x - home.x, y - home.y)).filter((far) => far > 0);
  return { x: home.x, y: home.y, k: between(home.abroad ? 240 : 430, 74 / Math.min(...others), home.abroad ? 600 : 1500) };
}

/** Fits a few spots between the words and the cards. */
export function around(spots: readonly Spot[], { width, top, bottom }: Stage, closest: number): Camera {
  const [xs, ys] = [spots.map(({ x }) => x), spots.map(({ y }) => y)];
  const [left, right, high, low] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { x: (left + right) / 2, y: (high + low) / 2, k: Math.min(closest, (width - 100) / (right - left), (bottom - top - 90) / (low - high)) };
}

export interface Flight {
  from: Camera;
  to: Camera;
  /** On a long way it rises before it comes down. */
  dip: number;
}

export const stay = (camera: Camera): Flight => ({ from: camera, to: camera, dip: 0 });

export function flight(from: Camera, to: Camera, width: number): { flight: Flight; length: number } {
  const far = (Math.hypot(to.x - from.x, to.y - from.y) * Math.min(to.k, from.k)) / width;
  return { flight: { from, to, dip: Math.min(0.55, far * 0.12) }, length: Math.min(1.8, 1 + far * 0.25) };
}

/** Where the camera is on its way, `part` from 0 to 1. */
export function along({ from, to, dip }: Flight, part: number): Camera {
  "worklet";
  return {
    x: from.x + (to.x - from.x) * part,
    y: from.y + (to.y - from.y) * part,
    k: from.k * (to.k / from.k) ** part * (1 - dip * Math.sin(Math.PI * part)),
  };
}
