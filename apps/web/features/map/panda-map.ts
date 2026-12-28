import type { PhotoFocus } from "@zhipanda/my-panda";
import type { EarthPoint } from "@zhipanda/world-map";

export interface MapFace {
  slug: string;
  name: string;
  photo: string | null;
  focus: PhotoFocus | null;
}

export interface MapHome {
  slug: string;
  name: string;
  /** The one word beside it on the map. */
  mark: string;
  position: EarthPoint;
  timeZone: string | null;
  /** Drawn on the map of China. */
  near: boolean;
  count: number;
  /** The best known first, no more than a card shows. */
  residents: MapFace[];
  /** A large photo of one of them. */
  lead: (MapFace & { photo: string; credit: string | null }) | null;
}

export interface MoveEnd {
  /** With its country, when that is not China. */
  name: string;
  position: EarthPoint;
  near: boolean;
}

export interface PandaMove {
  /** The day they arrived. */
  on: string;
  pandas: MapFace[];
  from: MoveEnd | null;
  to: MoveEnd;
}

export interface PandaMapData {
  homes: MapHome[];
  moves: PandaMove[];
  /** Whether the moves are those of this calendar year, and not of the past twelve months. */
  thisYear: boolean;
}
