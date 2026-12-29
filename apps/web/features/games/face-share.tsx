/* eslint-disable @next/next/no-img-element -- the picture is drawn in this browser. */
"use client";

import { eyeAt, FACE_UNITS, type FacePhoto } from "@zhipanda/my-panda/questions";
import { useEffect, useRef, useState } from "react";

import page from "@/components/ui/full-page.module.css";
import { PandaIcon } from "@/components/ui/panda-icon";
import type { PublicLocale } from "@/lib/locales";

import type { FaceCopy } from "./face-copy";
import { ownPhotoUrl } from "./face-photo";
import styles from "./face-share.module.css";

const WIDTH = 900;
const HEIGHT = 1290;
const MARGIN = 68;
/** As near as the first look in the game, in units of the head. */
const NEAR = 420;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${src}`));
    image.src = src;
  });
}

/** A picture with nothing but the eye on it. */
async function draw({ slug, photo, title, line, brand }: { slug: string; photo: FacePhoto; title: string; line: string; brand: string }): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw the picture.");
  const styleOf = getComputedStyle(document.documentElement);
  const [display, body] = [styleOf.getPropertyValue("--font-display"), styleOf.getPropertyValue("--font-body")];
  const [panda, mark] = await Promise.all([loadImage(ownPhotoUrl(slug, photo)), loadImage("/brand/zhipanda-mark.svg"), document.fonts.load(`900 100px ${display}`, `${title}${brand}`)]);
  const [x, y, half] = photo.box;
  const [atX, atY] = photo.eyes ? eyeAt(photo) : [FACE_UNITS / 2, FACE_UNITS / 2];
  const unit = (2 * half) / FACE_UNITS;
  const side = NEAR * unit;
  const within = (at: number, size: number) => Math.max(0, Math.min(size - side, at));

  context.fillStyle = "#000";
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.drawImage(panda, within(x - half + atX * unit - side / 2, panda.naturalWidth), within(y - half + atY * unit - side / 2, panda.naturalHeight), side, side, 0, 0, WIDTH, WIDTH);
  context.fillStyle = "#fff";
  context.font = `900 104px ${display}`;
  context.fillText(title, MARGIN, WIDTH + 142, WIDTH - 2 * MARGIN);
  context.font = `400 46px ${body}`;
  context.fillText(line, MARGIN, WIDTH + 216, WIDTH - 2 * MARGIN);
  context.drawImage(mark, MARGIN - 6, HEIGHT - 122, 76, 76);
  context.font = `900 52px ${display}`;
  context.fillText(brand, MARGIN + 88, HEIGHT - 66);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The picture came out empty.");
  return new File([blob], "zhipanda.png", { type: "image/png" });
}

/** The picture to be sent to a friend, and the ways to send it that this browser has. */
export function FaceShare({ slug, photo, looks, locale, t, onClose }: { slug: string; photo: FacePhoto; looks: number | null; locale: PublicLocale; t: FaceCopy; onClose: () => void }) {
  const [picture, setPicture] = useState<{ file: File; url: string } | "failed" | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opened = dialog.current;
    opened?.showModal();
    return () => opened?.close();
  }, []);
  const line = looks === null ? t.shareAsk : t.shareLooks[looks]!;
  useEffect(() => {
    let url: string | null = null;
    let left = false;
    draw({ slug, photo, title: t.shareWho, line, brand: locale === "zh" ? "吱熊猫" : "ZhiPanda" }).then(
      (file) => {
        if (left) return;
        url = URL.createObjectURL(file);
        setPicture({ file, url });
      },
      () => { if (!left) setPicture("failed"); },
    );
    return () => {
      left = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [slug, photo, line, locale, t]);

  const ready = picture !== null && picture !== "failed" ? picture : null;
  const canSend = ready && typeof navigator.canShare === "function" && navigator.canShare({ files: [ready.file] });
  return (
    <dialog ref={dialog} className={styles.dialog} aria-label={t.share} onClose={onClose} onClick={(event) => (event.target === event.currentTarget ? onClose() : undefined)}>
      <div className={styles.picture} style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}>
        {ready ? <img src={ready.url} alt={t.sharePicture} /> : <p role="status">{picture === "failed" ? t.shareFailed : t.drawing}</p>}
      </div>
      {ready ? (
        <div className={styles.actions}>
          {canSend ? <button type="button" className={page.primary} onClick={() => void navigator.share({ files: [ready.file] }).catch(() => undefined)}><PandaIcon name="share" />{t.send}</button> : null}
          <a className={canSend ? page.quiet : page.primary} href={ready.url} download="zhipanda.png"><PandaIcon name="download" />{t.save}</a>
        </div>
      ) : null}
      <button type="button" className={styles.close} onClick={onClose}>{t.close}</button>
    </dialog>
  );
}
