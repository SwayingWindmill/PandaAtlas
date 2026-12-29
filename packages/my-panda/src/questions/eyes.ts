import type { FacePhoto } from "./face-photos.ts";

type Point = readonly [x: number, y: number];
export type Box = readonly [left: number, top: number, side: number];

/** The box of a photo is this many units wide wherever something is drawn on it. */
export const FACE_UNITS = 1000;

function patches({ eyes }: FacePhoto): Point[][] {
  return (eyes ?? "").split("|").filter(Boolean).map((patch) => {
    const numbers = patch.split(" ").map(Number);
    return Array.from({ length: numbers.length / 2 }, (_, at) => [numbers[2 * at]!, numbers[2 * at + 1]!] as const);
  });
}

const middle = ([ax, ay]: Point, [bx, by]: Point): Point => [(ax + bx) / 2, (ay + by) / 2];

/** The outlines as the `d` of an SVG path, rounded between the points. */
export function eyePath(photo: FacePhoto): string {
  return patches(photo).map((points) => {
    const start = middle(points.at(-1)!, points[0]!);
    return `M${start.join(" ")}${points.map((point, at) => `Q${point.join(" ")} ${middle(point, points[(at + 1) % points.length]!).join(" ")}`).join("")}Z`;
  }).join("");
}

function around(points: readonly Point[], room: number): Box {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const side = Math.max(right - left, bottom - top) * room;
  return [(left + right - side) / 2, (top + bottom - side) / 2, side];
}

/** A square around both patches, to draw them alone in. */
export function eyesBox(photo: FacePhoto): Box {
  return around(patches(photo).flat(), 1.24);
}

/** How far down in the box the patches go, or usually do. */
export function eyesFoot(photo: FacePhoto): number {
  return photo.eyes ? Math.max(...patches(photo).flat().map(([, y]) => y)) : 560;
}

/** The middle of the patch that is seen best, in units of the box. */
export function eyeAt(photo: FacePhoto): Point {
  const [left, top, side] = patches(photo).map((patch) => around(patch, 1)).sort((a, b) => b[2] - a[2])[0]!;
  return [left + side / 2, top + side / 2];
}
