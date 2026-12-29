import { type Camera, type Spot, type Stage, onScreen } from "./camera";

export const FACE = 42;
export const CHOSEN = 1.3;
/** How far the second face of a mark reaches out from behind the first. */
export const SECOND = 24;

export interface MapPlace extends Spot {
  slug: string;
  mark: string;
  count: number;
}

/** What stands on the map: one home, or a few that are too near each other to be told apart. */
export interface Group<P extends MapPlace = MapPlace> extends Spot {
  key: string;
  places: P[];
  chosen: boolean;
}

const APART = 58;
const APART_FROM_CHOSEN = 46;
/** Closer than this every home stands on its own. */
const EACH = 1000;
const CHOSEN_ALONE = 300;

/** Homes too near each other stand as one, behind the largest of them. */
export function groupPlaces<P extends MapPlace>(places: readonly P[], chosen: string | null, camera: Camera): Group<P>[] {
  const groups: Group<P>[] = [];
  const first = (place: P) => Number(place.slug === chosen);
  for (const place of [...places].sort((a, b) => first(b) - first(a) || b.count - a.count)) {
    const near = camera.k >= EACH ? undefined : groups.find((group) =>
      Math.hypot(group.x - place.x, group.y - place.y) * camera.k < (group.chosen ? APART_FROM_CHOSEN : APART) && !(group.chosen && camera.k >= CHOSEN_ALONE));
    if (near) near.places.push(place);
    else groups.push({ key: place.slug, x: place.x, y: place.y, places: [place], chosen: place.slug === chosen });
  }
  return groups;
}

export const labelOf = ({ places }: Pick<Group, "places">) => (places.length > 1 ? `${places[0]!.mark}等 ${places.length} 处` : places[0]!.mark);

export interface Mark extends Spot {
  key: string;
  radius: number;
  chosen: boolean;
}

const ROUNDS = 240;
const BESIDE = 80;
const CROWD = 40;
/** Names stand under the marks, so marks need more room above each other than beside. */
const SQUASH = 0.78;

/** How far each mark stands from its own spot, so that none covers another. The chosen one stays where it is. */
export function spread(marks: readonly Mark[], camera: Camera, stage: Stage): Map<string, Spot> {
  const placed = marks.map((mark) => {
    const { x, y } = onScreen(mark, camera, stage);
    return { ...mark, anchorX: x, anchorY: y, x, y };
  });
  const seen = placed.filter(({ x, y }) => x > -BESIDE && x < stage.width + BESIDE && y > -BESIDE && y < stage.height + BESIDE);
  for (const mark of seen) {
    if (mark.chosen) continue;
    // Neighbours start out further apart the way they lie, so that north stays north.
    const near = seen.filter((other) => Math.hypot(other.anchorX - mark.anchorX, other.anchorY - mark.anchorY) < CROWD);
    mark.x += 2.4 * (mark.anchorX - near.reduce((sum, { anchorX }) => sum + anchorX, 0) / near.length);
    mark.y += 2.4 * (mark.anchorY - near.reduce((sum, { anchorY }) => sum + anchorY, 0) / near.length);
  }
  for (let round = 0; round < ROUNDS; round += 1) {
    seen.forEach((mark, index) => {
      for (const other of seen.slice(index + 1)) {
        // Two at the very same spot go to its left and right.
        const across = other.x - mark.x || 0.01;
        const down = (other.y - mark.y) * SQUASH;
        const far = Math.hypot(across, down);
        const wanted = mark.radius + other.radius + (mark.chosen || other.chosen ? 22 : 13);
        if (far >= wanted) continue;
        const push = (wanted - far) / 2 / far;
        const share = mark.chosen ? 0 : other.chosen ? 2 : 1;
        mark.x -= across * push * share;
        mark.y -= down * push * share;
        other.x += across * push * (2 - share);
        other.y += down * push * (2 - share);
      }
      if (mark.chosen) return;
      mark.x += (mark.anchorX - mark.x) * 0.02;
      mark.y += (mark.anchorY - mark.y) * 0.02;
    });
  }
  return new Map(placed.map(({ key, x, y, anchorX, anchorY }) => [key, { x: x - anchorX, y: y - anchorY }]));
}
