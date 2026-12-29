import type { Widget } from "expo-widgets";

import type { CountProps, TileProps } from "./tile";

/** The widgets there are on this phone, by their names in app.json. None on the web. */
export const TILES: Readonly<Record<string, Widget<TileProps>>> = {};
export const COUNT: Widget<CountProps> | null = null;
export const HAS_WIDGETS = false;
