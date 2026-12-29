import { inflateSync } from "node:zlib";

import { describe, expect, it, vi } from "vitest";

import type { Panda } from "@/features/roster/roster";

import { type Stage, CHINA, WORLD, along, around, closeTo, flight, middleOf, onScreen, pictureBox, placeOf, spotOf, stay, within } from "./camera";
import { byDistance, doingLine, eatingLine, farFrom, mapHomes } from "./homes";
import { FACE, groupPlaces, labelOf, spread } from "./marks";
import { COLUMNS, nightOver, nightPicture, shadePng } from "./shade";

vi.mock("@zhipanda/my-panda/photos", () => ({ FACES: { seen: { photo: "", at: [0.5, 0.5, 0.2], clear: true } } }));
vi.mock("@/features/portraits/heroes", () => ({ HEROES: {} }));
vi.mock("@/lib/api", () => ({ api: {} }));
vi.mock("@/lib/query-client", () => ({ queryClient: {} }));

const stage: Stage = { width: 390, height: 844, top: 180, bottom: 500 };

const place = (slug: string, latitude: number, longitude: number, count = 1) => ({ slug, mark: slug, count, ...spotOf({ latitude, longitude }) });
const chengdu = place("chengdu", 30.74, 104.14, 30);
const valley = place("valley", 30.96, 103.63, 1);
const beijing = place("beijing", 39.94, 116.34, 6);
const berlin = place("berlin", 52.51, 13.34, 4);

describe("the camera", () => {
  it("shows the spot it looks at in the middle between the words and the cards", () => {
    expect(onScreen(CHINA, CHINA, stage)).toEqual({ x: 195, y: middleOf(stage) });
    const back = placeOf(spotOf({ latitude: 31, longitude: 109 }));
    expect(back.latitude).toBeCloseTo(31);
    expect(back.longitude).toBeCloseTo(109);
  });

  it("never shows what lies beyond the picture, on a phone or a tablet", () => {
    const earth = pictureBox("world");
    for (const width of [320, 390, 1366]) {
      const wide = { ...stage, width };
      for (const x of [-9, 9]) {
        const camera = within({ x, y: 0, k: 1 }, wide);
        expect(camera.x - width / 2 / camera.k).toBeGreaterThanOrEqual(earth.x - 1e-9);
        expect(camera.x + width / 2 / camera.k).toBeLessThanOrEqual(earth.x + earth.width + 1e-9);
      }
    }
  });

  it("comes close enough to a home to tell it from the next one", () => {
    const homes = [chengdu, valley, beijing, berlin];
    const { k } = closeTo({ ...chengdu, abroad: false }, homes);
    expect(Math.hypot(chengdu.x - valley.x, chengdu.y - valley.y) * k).toBeGreaterThan(14);
    expect(closeTo({ ...berlin, abroad: true }, homes).k).toBe(240);
    expect(closeTo({ ...berlin, abroad: true }, [berlin]).k).toBe(240);
  });

  it("fits a move between the words and the cards", () => {
    const camera = around([chengdu, berlin], stage, 620);
    for (const end of [chengdu, berlin]) {
      const { x, y } = onScreen(end, camera, stage);
      expect(x).toBeGreaterThan(40);
      expect(x).toBeLessThan(350);
      expect(y).toBeGreaterThan(stage.top);
      expect(y).toBeLessThan(stage.bottom);
    }
  });

  it("starts and ends a flight where it should, and rises on a long one", () => {
    const { flight: way } = flight(CHINA, WORLD, 390);
    expect(along(way, 0)).toEqual(CHINA);
    expect(along(way, 1).k).toBeCloseTo(WORLD.k);
    const { flight: far } = flight({ ...chengdu, k: 400 }, { ...berlin, k: 400 }, 390);
    expect(along(far, 0.5).k).toBeLessThan(400);
    expect(along(stay(CHINA), 0.3)).toEqual(CHINA);
  });
});

describe("the marks", () => {
  it("puts homes together from afar and apart from close by", () => {
    const far = groupPlaces([valley, chengdu, beijing, berlin], null, CHINA);
    expect(far.map(labelOf)).toEqual(["chengdu等 2 处", "beijing", "berlin"]);
    expect(groupPlaces([valley, chengdu], null, { ...CHINA, k: 1200 })).toHaveLength(2);
  });

  it("keeps the chosen home on its own while China fills the view", () => {
    const groups = groupPlaces([valley, chengdu], "valley", CHINA);
    expect(groups.map(({ key, chosen }) => [key, chosen])).toEqual([["valley", true], ["chengdu", false]]);
    expect(groupPlaces([valley, chengdu], "valley", WORLD)).toHaveLength(1);
  });

  it("moves faces apart, and never the chosen one", () => {
    const marks = [chengdu, valley, beijing].map((home) => ({ key: home.slug, x: home.x, y: home.y, radius: FACE / 2, chosen: home === chengdu }));
    const offsets = spread(marks, CHINA, stage);
    expect(offsets.get("chengdu")).toEqual({ x: 0, y: 0 });
    const [one, other] = marks.map((mark) => {
      const { x, y } = onScreen(mark, CHINA, stage);
      return { x: x + offsets.get(mark.key)!.x, y: y + offsets.get(mark.key)!.y };
    });
    expect(Math.hypot(one!.x - other!.x, one!.y - other!.y)).toBeGreaterThan(FACE);
  });

  it("parts two who moved to the very same place", () => {
    const marks = ["one", "other"].map((key) => ({ key, x: chengdu.x, y: chengdu.y, radius: FACE / 2, chosen: false }));
    const offsets = spread(marks, CHINA, stage);
    expect(offsets.get("other")!.x - offsets.get("one")!.x).toBeGreaterThan(FACE);
  });
});

describe("the night", () => {
  const shadeAt = (dark: Uint8Array, latitude: number, longitude: number) => {
    const [earth, spot] = [pictureBox("world"), spotOf({ latitude, longitude })];
    const rows = dark.length / COLUMNS;
    return dark[Math.floor(((spot.y - earth.y) / earth.height) * rows) * COLUMNS + Math.floor(((spot.x - earth.x) / earth.width) * COLUMNS)]!;
  };

  it("lies where the sun is down", () => {
    const noonInChina = nightOver(new Date("2026-06-21T04:30:00Z"));
    expect(shadeAt(noonInChina, 31, 104)).toBe(0);
    expect(shadeAt(noonInChina, 38, -77)).toBeGreaterThan(200);
  });

  it("is a picture that can be opened", () => {
    const values = nightOver(new Date("2026-06-21T04:30:00Z"));
    const png = shadePng(values, [10, 12, 13]);
    const at = Buffer.from(png).indexOf("IDAT");
    const length = Buffer.from(png).readUInt32BE(at - 4);
    const lines = inflateSync(png.subarray(at + 4, at + 4 + length));
    expect(lines).toHaveLength(values.length + values.length / COLUMNS);
    expect(lines[0]).toBe(0);
    expect([...lines.subarray(1, COLUMNS + 1)]).toEqual([...values.subarray(0, COLUMNS)]);
    expect(nightPicture(new Date(), "#0a0c0d")).toMatch(/^data:image\/png;base64,iVBORw0KGgo/u);
  });
});

describe("the homes on it", () => {
  const panda = (slug: string, home: Partial<NonNullable<Panda["home"]>> & { slug: string }, more: Partial<Panda> = {}): Panda => ({
    id: slug, slug, name: slug, birthDate: null, hasFullBleedCover: false,
    home: { name: home.slug, mark: home.slug, lat: 30.74, lng: 104.14, venue: null, stream: null, abroad: false, timeZone: "Asia/Shanghai", ...home },
    ...more,
  });
  const berliner = { slug: "berlin", lat: 52.51, lng: 13.34, abroad: true, timeZone: "Europe/Berlin" };
  const roster = [panda("plain", { slug: "chengdu" }), panda("mine", { slug: "chengdu" }), panda("large", { slug: "chengdu" }, { hasFullBleedCover: true }), panda("pit", berliner)];

  it("shows the large photo first, then the fan's own panda", () => {
    expect(mapHomes(roster, "mine")[0]!.pandas.map(({ slug }) => slug)).toEqual(["large", "mine", "plain"]);
  });

  it("counts from the home of the fan's own panda, or from the fan", () => {
    const homes = mapHomes(roster, "pit");
    expect(byDistance(homes, null, "pit").map(({ slug }) => slug)).toEqual(["berlin", "chengdu"]);
    expect(byDistance(homes, { latitude: 31.23, longitude: 121.47 }, "pit").map(({ slug }) => slug)).toEqual(["chengdu", "berlin"]);
    expect(byDistance([], null, "pit")).toEqual([]);
    expect(farFrom({ latitude: 31.23, longitude: 121.47 }, homes.find(({ slug }) => slug === "berlin")!)).toBe("8,400 公里");
  });

  it("says who is likely eating, in the time of each home", () => {
    const homes = mapHomes(roster, undefined);
    const evening = new Date("2026-12-28T10:00:00Z");
    expect(eatingLine(homes, evening, false)).toBe("4 只里，4 只大概在吃竹子。");
    expect(eatingLine(homes, new Date("2026-12-28T14:00:00Z"), true)).toBe("4 只里，1 只那时大概在吃竹子。");
    expect(homes.map((home) => doingLine(home, evening))).toEqual(["大概在吃竹子", "当地 11:00，大概在吃竹子"]);
  });
});
