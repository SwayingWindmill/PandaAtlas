import { FACE_UNITS, eyeAt, eyesBox, eyesFoot } from "./eyes.ts";
import type { FacePhoto } from "./face-photos.ts";

/** Where something lies, in dots of what it lies in. */
export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The whole photo drawn at `scale` with one point of it at `to`, moved as far as it takes to leave no edge open. */
function laid({ size: [w, h] }: FacePhoto, scale: number, [x, y]: readonly [number, number], to: readonly [number, number], width: number, height: number): Rect {
  const within = (at: number, room: number) => Math.min(0, Math.max(room, at));
  return { left: within(to[0] - x * scale, width - w * scale), top: within(to[1] - y * scale, height - h * scale), width: w * scale, height: h * scale };
}

const filling = ({ size: [w, h] }: FacePhoto, width: number, height: number) => Math.max(width / w, height / h);

/** Point of the photo that a point of the box stands for. */
function onPhoto({ box: [x, y, half] }: FacePhoto, [bx, by]: readonly [number, number]): readonly [number, number] {
  const unit = (2 * half) / FACE_UNITS;
  return [x - half + bx * unit, y - half + by * unit];
}

/** A little wider than what it lies in: the face fills it from side to side. */
const HEAD = 1.12;
/** No head is higher than this much of what it lies in. */
const HIGH = 0.56;

/** Where the eyes are in most photos, for those that were not traced. */
const USUAL = { middle: [500, 440], across: 620 } as const;

/** The middle between the eyes, in the box. */
function eyesMiddle(photo: FacePhoto): readonly [number, number] {
  if (!photo.eyes) return USUAL.middle;
  const [left, top, side] = eyesBox(photo);
  return [left + side / 2, top + side / 2];
}

/** Lays a photo so that the head fills what it lies in. */
export function headIn(photo: FacePhoto, width: number, height: number): Rect {
  const [x, y, half] = photo.box;
  const head = Math.max(Math.min(width * HEAD, height * HIGH), Math.min(width, height) * 0.9);
  const scale = Math.max(head / (2 * half), filling(photo, width, height));
  // Where only a part of the head has room, that is the part with the eyes.
  const middle = 2 * half * scale > width * 1.3 ? onPhoto(photo, eyesMiddle(photo))[0] : x;
  return laid(photo, scale, [middle, y], [width / 2, height / 2], width, height);
}

/** The same, seen `near` times as close, with the eye patch that is seen best at `at` of the height. */
export function eyeIn(photo: FacePhoto, width: number, height: number, near: number, at: number): Rect {
  const far = headIn(photo, width, height);
  if (near === 1) return far;
  return laid(photo, (far.width / photo.size[0]) * near, onPhoto(photo, photo.eyes ? eyeAt(photo) : [FACE_UNITS / 2, FACE_UNITS / 2]), [width / 2, height * at], width, height);
}

/** Lays a photo so that the two eye patches take `share` of the width. */
export function eyesIn(photo: FacePhoto, width: number, height: number, share: number): Rect {
  // The box around them has some room to each side.
  const across = photo.eyes ? eyesBox(photo)[2] / 1.24 : USUAL.across;
  const scale = (share * width) / ((across * 2 * photo.box[2]) / FACE_UNITS);
  return laid(photo, Math.max(scale, filling(photo, width, height)), onPhoto(photo, eyesMiddle(photo)), [width / 2, height / 2], width, height);
}

/** The square around the head that outlines are drawn in, where the photo lies at `rect`. */
export function boxIn({ box: [x, y, half], size: [w] }: FacePhoto, rect: Rect): Rect {
  const scale = rect.width / w;
  return { left: rect.left + (x - half) * scale, top: rect.top + (y - half) * scale, width: 2 * half * scale, height: 2 * half * scale };
}

/** Moves a photo up so that words below `foot` do not cover its eyes, by no more than `most`. That may leave room open below it. */
export function eyesAbove(photo: FacePhoto, rect: Rect, foot: number, most: number): Rect {
  const box = boxIn(photo, rect);
  const over = box.top + (eyesFoot(photo) / FACE_UNITS) * box.height - foot;
  return { ...rect, top: rect.top - Math.max(0, Math.min(over, most)) };
}
