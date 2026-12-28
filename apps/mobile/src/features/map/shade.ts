import { sunAt, sunHeight } from "@zhipanda/my-panda";

import { pictureBox, placeOf } from "./camera";

export const COLUMNS = 96;
const WORLD = pictureBox("world");
const ROWS = Math.round((COLUMNS * WORLD.height) / WORLD.width);
/** How dark the night is. */
const DARKEST = 0.86;
/** The sky is dark when the sun is this far below the horizon, and bright this many degrees later. */
const DUSK = -9;
const TWILIGHT = 15;

/** How much of the ground is hidden by the night, from 0 to 255, over the picture of the world. */
export function nightOver(now: Date): Uint8Array {
  const sun = sunAt(now);
  const dark = new Uint8Array(COLUMNS * ROWS);
  for (let row = 0; row < ROWS; row += 1) {
    for (let column = 0; column < COLUMNS; column += 1) {
      const place = placeOf({ x: WORLD.x + ((column + 0.5) / COLUMNS) * WORLD.width, y: WORLD.y + ((row + 0.5) / ROWS) * WORLD.height });
      const light = Math.min(1, Math.max(0, (sunHeight(sun, place) - DUSK) / TWILIGHT));
      dark[row * COLUMNS + column] = Math.round(255 * DARKEST * (1 - light * light * (3 - 2 * light)));
    }
  }
  return dark;
}

const CRC = Uint32Array.from({ length: 256 }, (_, byte) => {
  let value = byte;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value;
});

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length + 12);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let at = 0; at < 4; at += 1) out[4 + at] = type.charCodeAt(at);
  out.set(data, 8);
  let crc = 0xffffffff;
  for (const byte of out.subarray(4, data.length + 8)) crc = CRC[(crc ^ byte) & 255]! ^ (crc >>> 8);
  view.setUint32(data.length + 8, ~crc >>> 0);
  return out;
}

/** The bytes as they are, in the wrapping a PNG wants. All of them fit in one block. */
function stored(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(bytes.length + 11);
  const view = new DataView(out.buffer);
  out.set([0x78, 0x01, 1]);
  view.setUint16(3, bytes.length, true);
  view.setUint16(5, ~bytes.length & 0xffff, true);
  out.set(bytes, 7);
  let [a, b] = [1, 0];
  for (const byte of bytes) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  view.setUint32(bytes.length + 7, ((b << 16) | a) >>> 0);
  return out;
}

/** A picture of one colour that lets through less the higher the value of a dot is. */
export function shadePng(values: Uint8Array, colour: readonly [number, number, number]): Uint8Array {
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, COLUMNS);
  view.setUint32(4, ROWS);
  // Eight bits for each dot, which name one of 256 colours.
  header.set([8, 3], 8);
  const lines = new Uint8Array((COLUMNS + 1) * ROWS);
  for (let row = 0; row < ROWS; row += 1) lines.set(values.subarray(row * COLUMNS, (row + 1) * COLUMNS), row * (COLUMNS + 1) + 1);
  const parts = [
    Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
    chunk("IHDR", header),
    chunk("PLTE", Uint8Array.from({ length: 768 }, (_, at) => colour[at % 3]!)),
    chunk("tRNS", Uint8Array.from({ length: 256 }, (_, at) => at)),
    chunk("IDAT", stored(lines)),
    chunk("IEND", new Uint8Array()),
  ];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

const rgb = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as [number, number, number];

/** The night at this time, to be laid over the picture of the world. */
export function nightPicture(now: Date, colour: string): string {
  let bytes = "";
  for (const byte of shadePng(nightOver(now), rgb(colour))) bytes += String.fromCharCode(byte);
  return `data:image/png;base64,${btoa(bytes)}`;
}
