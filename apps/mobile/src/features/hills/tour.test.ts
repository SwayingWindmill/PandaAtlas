import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Sitter } from "./land";
import { Tour, type TourHooks } from "./tour";

const home = { slug: "chengdu", name: "成都", lat: 30.7, lng: 104, timeZone: "Asia/Shanghai", venue: null, stream: null };
const sitters: Sitter[] = Array.from({ length: 20 }, (_, n) => ({ id: `id${n}`, slug: `s${n}`, name: `熊${n}`, birthDate: "2018-07-01", home, shape: 0.9, size: 1 }));

let hooks: { [K in keyof TourHooks]: ReturnType<typeof vi.fn<TourHooks[K]>> };
const start = (mine: number, asked = -1) => {
  const tour = new Tour(sitters, mine, false, hooks);
  tour.begin(asked);
  vi.runAllTimers();
  return tour;
};

beforeEach(() => {
  vi.useFakeTimers();
  hooks = { met: vi.fn(), chose: vi.fn(), learned: vi.fn(), feel: vi.fn() };
});
afterEach(() => void vi.useRealTimers());

describe("a walk over the hills", () => {
  it("asks a new fan to pick, and lets them look again before choosing", () => {
    const tour = start(-1);
    expect(tour.read().stage.kind).toBe("pick");
    tour.tap(3);
    expect(tour.read().stage).toEqual({ kind: "one", panda: 3, from: "pick" });
    tour.back();
    expect(tour.read().stage.kind).toBe("pick");
    tour.tap(4);
    tour.choose(4);
    expect(hooks.chose).toHaveBeenCalledWith(sitters[4]);
    expect(tour.read().stage).toEqual({ kind: "mine", panda: 4 });
  });

  it("opens the panda a link leads to, and goes back to everyone", () => {
    const tour = start(2, 7);
    expect(tour.read()).toMatchObject({ stage: { kind: "one", panda: 7, from: "all" }, reading: 7 });
    tour.back();
    expect(tour.read()).toMatchObject({ stage: { kind: "all" }, reading: -1 });
    tour.goMine();
    expect(tour.read().stage).toEqual({ kind: "mine", panda: 2 });
  });

  it("offers the story only once the panda is in front", () => {
    const tour = start(2);
    tour.goAll();
    tour.open(5);
    expect(tour.read().reading).toBe(-1);
    vi.runAllTimers();
    expect(tour.read().reading).toBe(5);
  });

  it("opens a panda that the present order leaves out", () => {
    const tour = start(2);
    tour.goAll("known");
    expect(tour.scene.seats(9)).toBe(false);
    tour.open(9);
    expect(tour.scene.seats(9)).toBe(true);
  });
});

describe("finding a face", () => {
  it("counts a face as known only when the right one is tapped", () => {
    const tour = start(2);
    tour.look(0);
    const { stage } = tour.read();
    if (stage.kind !== "look") throw new Error("not looking");
    tour.hide();
    vi.runAllTimers();
    const wrong = sitters.findIndex((_, index) => index !== stage.panda && tour.scene.seats(index));
    tour.tap(wrong);
    expect(tour.read().stage.kind).toBe("seek");
    expect(hooks.learned).not.toHaveBeenCalled();
    tour.tap(stage.panda);
    tour.tap(stage.panda);
    vi.runAllTimers();
    expect(hooks.learned).toHaveBeenCalledOnce();
    expect(tour.read().stage).toEqual({ kind: "found", panda: stage.panda, round: 0 });
  });

  it("drops a late step when the fan has already gone elsewhere", () => {
    const tour = start(2);
    tour.look(0);
    const { stage } = tour.read();
    if (stage.kind !== "look") throw new Error("not looking");
    tour.hide();
    tour.tap(stage.panda);
    tour.goMine();
    vi.runAllTimers();
    expect(tour.read().stage.kind).toBe("mine");
  });
});
