/** A place on the earth, in degrees. */
export interface EarthPoint {
  latitude: number;
  longitude: number;
}

/** What one relief picture shows, in degrees. The pictures are in the Miller projection. */
export interface MapExtent {
  west: number;
  east: number;
  north: number;
  south: number;
}

/** build-map-relief.py in apps/web/scripts cuts the pictures to these. */
export const MAP_EXTENTS = {
  world: { west: -135, east: 172, north: 80, south: -56 },
  china: { west: 69, east: 157, north: 55, south: 12 },
} as const satisfies Record<string, MapExtent>;

export type MapName = keyof typeof MAP_EXTENTS;

/** The part of a map that fills a box on the screen. `left` and `top` are in the projection's own units. */
export interface MapFrame {
  width: number;
  height: number;
  /** Pixels for each unit of the projection. */
  scale: number;
  left: number;
  top: number;
}

const RAD = Math.PI / 180;
const miller = (latitude: number) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * latitude * RAD));
const inverseMiller = (y: number) => (2.5 * (Math.atan(Math.exp(0.8 * y)) - Math.PI / 4)) / RAD;

/** Fits a map to a box. The world is shown from side to side; China leaves the sea on its right to whatever lies there. */
export function frameMap(name: MapName, width: number, height: number, narrow: boolean): MapFrame {
  const { west, east, north, south } = MAP_EXTENTS[name];
  const tall = miller(north) - miller(south);
  if (name === "world") {
    const scale = Math.max(width / ((east - west) * RAD), height / tall);
    // What does not fit is mostly cut from the south, where no panda lives.
    return { width, height, scale, left: west * RAD, top: miller(north) - (tall - height / scale) * 0.35 };
  }
  if (narrow) return { width, height, scale: Math.min(width / (52 * RAD), height / 0.6), left: 81 * RAD, top: 0.94 };
  const top = 0.95;
  return { width, height, scale: Math.max(width / (66 * RAD), height / (top - miller(south))), left: 83 * RAD, top };
}

export function toScreen(frame: MapFrame, { latitude, longitude }: EarthPoint): { x: number; y: number } {
  return { x: (longitude * RAD - frame.left) * frame.scale, y: (frame.top - miller(latitude)) * frame.scale };
}

export function toEarth(frame: MapFrame, x: number, y: number): EarthPoint {
  return { latitude: inverseMiller(frame.top - y / frame.scale), longitude: (frame.left + x / frame.scale) / RAD };
}

/** The part of a relief picture that a frame shows, in the picture's pixels. */
export function pictureCrop(name: MapName, frame: MapFrame, pictureWidth: number) {
  const { west, east, north } = MAP_EXTENTS[name];
  const scale = pictureWidth / ((east - west) * RAD);
  return {
    x: (frame.left - west * RAD) * scale,
    y: (miller(north) - frame.top) * scale,
    width: (frame.width / frame.scale) * scale,
    height: (frame.height / frame.scale) * scale,
  };
}

/** Kilometres along the surface. */
export function kilometresBetween(from: EarthPoint, to: EarthPoint): number {
  const across = Math.sin(((to.longitude - from.longitude) * RAD) / 2);
  const up = Math.sin(((to.latitude - from.latitude) * RAD) / 2);
  return 12_742 * Math.asin(Math.sqrt(up ** 2 + Math.cos(from.latitude * RAD) * Math.cos(to.latitude * RAD) * across ** 2));
}
