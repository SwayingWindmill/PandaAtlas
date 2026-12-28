"use client";

import { useEffect, useRef } from "react";

import { sunAt, sunHeight } from "@zhipanda/my-panda";
import { pictureCrop, toEarth, type MapFrame, type MapName } from "@zhipanda/world-map";

import styles from "./map-page.module.css";

const pictures = new Map<string, Promise<HTMLImageElement>>();

export const reliefSource = (name: MapName, time: "day" | "night") => `/relief/${name}-${time}.webp`;

function loadPicture(source: string): Promise<HTMLImageElement> {
  let picture = pictures.get(source);
  if (!picture) {
    const image = new Image();
    image.src = source;
    picture = image.decode().then(() => image);
    // A picture that did not load is asked for again next time.
    picture.catch(() => pictures.delete(source));
    pictures.set(source, picture);
  }
  return picture;
}

/** How far each spot of the map is into the day, as a small picture that is black with more or less of it let through. */
function daylight(frame: MapFrame, now: Date): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = Math.max(8, Math.round((160 * frame.height) / frame.width));
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(canvas.width, canvas.height);
  const sun = sunAt(now);
  for (let row = 0; row < canvas.height; row += 1) {
    for (let column = 0; column < canvas.width; column += 1) {
      const spot = toEarth(frame, ((column + 0.5) / canvas.width) * frame.width, ((row + 0.5) / canvas.height) * frame.height);
      // Dusk runs from the sun 6 degrees up to 9 degrees below the horizon.
      const day = Math.min(1, Math.max(0, (sunHeight(sun, spot) + 9) / 15));
      image.data[(row * canvas.width + column) * 4 + 3] = 255 * day * day * (3 - 2 * day);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

/** The ground: bright where the sun is up, with its lamps on where it is not. */
export function MapRelief({ name, frame, now }: { name: MapName; frame: MapFrame; now: Date }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let current = true;
    void Promise.all([loadPicture(reliefSource(name, "day")), loadPicture(reliefSource(name, "night"))]).then(([day, night]) => {
      const target = canvas.current;
      if (!current || !target) return;
      const density = Math.min(2, window.devicePixelRatio);
      const [width, height] = [Math.round(frame.width * density), Math.round(frame.height * density)];
      if (target.width !== width || target.height !== height) {
        target.width = width;
        target.height = height;
      }
      const crop = pictureCrop(name, frame, day.width);
      const lit = document.createElement("canvas");
      lit.width = width;
      lit.height = height;
      const layer = lit.getContext("2d")!;
      layer.imageSmoothingQuality = "high";
      layer.drawImage(daylight(frame, now), 0, 0, width, height);
      layer.globalCompositeOperation = "source-in";
      layer.drawImage(day, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
      const context = target.getContext("2d")!;
      context.drawImage(night, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
      context.drawImage(lit, 0, 0);
      // The places can still be read off without the ground under them.
    }).catch(() => undefined);
    return () => {
      current = false;
    };
  }, [name, frame, now]);

  return <canvas ref={canvas} className={styles.relief} aria-hidden="true" />;
}
