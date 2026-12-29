/** A question, which of the photos is the right one, and who that is. `id` is the day and the three pandas: an answer counts for no other three. */
export interface Asks { id: string; right: number; name: string; slug: string }

/** What a widget shows from one moment on. */
export interface Frame {
  /** Milliseconds, as a widget is only given JSON. */
  at: number;
  /** The pictures, by the size of the widget. For a question, each choice that was wrong is added to the name: "medium", "medium0", "medium02", and "mediumRight" at the end. */
  files: Readonly<Record<string, string>>;
  /** What a screen reader says. */
  said: string;
  /** The page of the app it opens. */
  to: string;
  /** For the lock screen of an iPhone, which shows no photos: one line, and what is large below it. */
  words?: readonly [line: string, large: string];
  asks?: Asks;
}

export type TileSize = "small" | "medium" | "large";

export interface TileProps {
  /** The first one first. The one that has begun last is shown. */
  frames: Frame[];
  /** The choices that were made, by the question. */
  picks: Record<string, number[]>;
  /** How wide the widget is on Android, where its parts have to be measured out. */
  width: number;
  /** Shown on Android before the app has made a picture: the name of a drawable. */
  empty: string;
  size: TileSize;
}

/** The number of faces a fan knows, for the lock screen. `eyes` is a picture. */
export interface CountProps { known: number; eyes: string }

/** Has to be `scheme` in app.json. */
export const OPENS = "zhipanda:/";
