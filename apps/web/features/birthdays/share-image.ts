import type { PublicLocale } from "@/lib/locales";

import { dateCopy } from "./birthday-copy";
import { RING_DAYS, RING_EDGE, dayOfYear, parseDayKey, ringMarks, ringPath, type Birthdays } from "./birthdays";

const WIDTH = 1080;
const HEIGHT = 1440;
const MARGIN = 80;
const TEXT_SIZE = 68;
const TEXT_LINES = 3;
const RING_SCALE = 1.32;
const RING_CENTRE = 520;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image(144, 144);
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${src}`));
    image.src = src;
  });
}

/** The lines of the text at the largest size that leaves room for the logo below and no character alone on the last line. `measure` gives a width at size 1. */
export function fitText(measure: (text: string) => number, text: string, locale: PublicLocale): { size: number; lines: string[] } {
  for (let size = TEXT_SIZE; ; size -= 4) {
    const lines = wrap((line) => measure(line) * size, text, locale);
    const alone = lines.length > 1 && lines.at(-1)!.trim().length === 1;
    if ((lines.length <= TEXT_LINES && !alone) || size <= 32) return { size, lines };
  }
}

/** Breaks after any Chinese character, or between English words, and keeps closing punctuation off a line start. */
function wrap(widthOf: (text: string) => number, text: string, locale: PublicLocale): string[] {
  const pieces = locale === "zh" ? text.match(/[A-Za-z0-9' -]+|.[、，。]?/gu) ?? [] : text.split(/(?<= )/);
  const lines = [""];
  for (const piece of pieces) {
    const line = lines[lines.length - 1]! + piece;
    if (widthOf(line.trimEnd()) > WIDTH - 2 * MARGIN && lines[lines.length - 1]) lines.push(piece);
    else lines[lines.length - 1] = line;
  }
  return lines;
}

/** The visitor's day on the year ring, as a picture to keep or send. It holds no photo, so it needs no photo credit. */
export async function drawBirthdayImage({ locale, birthdays, day, marked, text }: {
  locale: PublicLocale;
  birthdays: Birthdays;
  day: string;
  /** The day whose pandas the text names: the same day, or the closest one. */
  marked: string;
  text: string;
}): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw the picture.");
  const rootStyle = getComputedStyle(document.documentElement);
  const family = rootStyle.getPropertyValue("--font-display");
  const pink = rootStyle.getPropertyValue("--pa-color-highlight");
  const { month, day: dayOfMonth } = parseDayKey(day)!;
  const date = dateCopy[locale].date(month, dayOfMonth);
  const brand = locale === "zh" ? "吱熊猫" : "ZhiPanda";
  const [mark] = await Promise.all([
    loadImage("/brand/zhipanda-mark.svg"),
    document.fonts.load(`900 ${TEXT_SIZE}px ${family}`, `${date}${text}${brand}`),
  ]);

  context.fillStyle = "#000";
  context.fillRect(0, 0, WIDTH, HEIGHT);

  context.save();
  context.translate(WIDTH / 2, RING_CENTRE);
  context.scale(RING_SCALE, RING_SCALE);
  context.rotate((-2 * Math.PI * dayOfYear(day)) / RING_DAYS);
  context.lineCap = "round";
  context.lineWidth = 4;
  context.strokeStyle = "#fff";
  context.stroke(new Path2D(ringPath(birthdays)));
  context.lineWidth = 10;
  context.strokeStyle = pink;
  context.stroke(new Path2D(ringMarks(marked, birthdays[marked]!.length)));
  context.restore();

  context.fillStyle = "#fff";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `900 ${locale === "zh" ? 108 : 124}px ${family}`;
  context.fillText(date, WIDTH / 2, RING_CENTRE);

  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  context.font = `900 ${TEXT_SIZE}px ${family}`;
  const foot = HEIGHT - MARGIN;
  const { size, lines } = fitText((line) => context.measureText(line).width / TEXT_SIZE, text, locale);
  context.font = `900 ${size}px ${family}`;
  const lineHeight = size * 1.35;
  // Below the ring, and higher where three lines would come close to the logo.
  const top = Math.min(RING_CENTRE + RING_EDGE * RING_SCALE + 110, foot - 140 - (lines.length - 1) * lineHeight);
  lines.forEach((line, index) => context.fillText(line, MARGIN, top + index * lineHeight));

  context.drawImage(mark, MARGIN - 6, foot - 76, 84, 84);
  context.font = `900 40px ${family}`;
  context.fillText(brand, MARGIN + 96, foot - 20);
  context.textAlign = "right";
  context.fillText("zhipanda.com", WIDTH - MARGIN, foot - 20);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture came out empty."))), "image/png");
  });
}
