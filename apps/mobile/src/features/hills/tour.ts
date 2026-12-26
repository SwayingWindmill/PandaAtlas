import { type Group, type Order, type Sitter, byHome, byYear, seat, seatCrowd } from "./land";
import { crowdFor, nextFace } from "./round";
import { CHENGDU } from "@/design/sun";
import { HillScene } from "./scene";

export type Stage =
  /** Nobody chosen yet. */
  | { kind: "pick" }
  | { kind: "mine"; panda: number }
  | { kind: "all"; tool: "find" | "order" | null }
  | { kind: "one"; panda: number; from: "pick" | "all" }
  /** Looking at a face, looking for it in a crowd, and having found it. */
  | { kind: "look" | "seek" | "found"; panda: number; round: number };

export interface Tag {
  text: string;
  x: number;
  top: number;
}

export interface TourState {
  stage: Stage;
  /** The pictures are in and everyone has sat down. */
  ready: boolean;
  /** The panda whose story can be scrolled up, −1 for none. It waits until that panda has come forward. */
  reading: number;
  order: Exclude<Order, "found" | "round">;
  query: string;
  /** Those a search found, null when nothing is looked for. */
  who: readonly number[] | null;
  tag: Tag | null;
}

/** What a tour changes outside itself. */
export interface TourHooks {
  /** The fan went to a panda, rather than a link leading there. */
  met: (panda: Sitter) => void;
  chose: (panda: Sitter) => void;
  learned: (panda: Sitter) => void;
  feel: (what: "open" | "right" | "wrong") => void;
}

/** The panda that stands in front, or −1. */
export function pandaOf(stage: Stage): number {
  return "panda" in stage && stage.kind !== "seek" ? stage.panda : -1;
}

/** Where the fan is on the hills, and everything they can do there. */
export class Tour {
  readonly scene: HillScene;
  readonly sitters: readonly Sitter[];
  private readonly hooks: TourHooks;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();
  private readonly listeners = new Set<() => void>();
  private known: ReadonlySet<string> = new Set();
  private mine: number;
  private answered = false;
  private state: TourState;

  constructor(sitters: readonly Sitter[], mine: number, still: boolean, hooks: TourHooks) {
    this.sitters = sitters;
    this.mine = mine;
    this.hooks = hooks;
    this.scene = new HillScene(sitters, still);
    this.state = { stage: mine >= 0 ? { kind: "mine", panda: mine } : { kind: "pick" }, ready: false, reading: -1, order: "home", query: "", who: null, tag: null };
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  read = () => this.state;

  private set(next: Partial<TourState>) {
    this.state = { ...this.state, ...next };
    for (const listener of this.listeners) listener();
  }

  private after(ms: number, run: () => void) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      run();
    }, this.scene.still ? Math.min(ms, 60) : ms);
    this.timers.add(timer);
  }

  private hush() {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
  }

  leave = () => this.hush();

  setKnown(ids: readonly string[]) {
    this.known = new Set(ids);
  }

  private homes(): Group[] {
    return byHome(this.sitters, this.sitters.map((_, index) => index));
  }

  private landIn(order: TourState["order"]) {
    if (order === "year") return seat(this.sitters, byYear(this.sitters), order, false);
    if (order === "home") return seat(this.sitters, this.homes(), order, true);
    const known = this.sitters.flatMap((panda, index) => (this.known.has(panda.id) ? [index] : []));
    return seat(this.sitters, byHome(this.sitters, known), order, false);
  }

  private sit(order: TourState["order"], panda: number) {
    const land = this.landIn(order);
    this.scene.sit(land, land.rows.find((row) => row.who.includes(panda))?.at ?? 0);
  }

  private show(stage: Stage) {
    this.hush();
    this.set({ stage, reading: -1, query: "", who: null, tag: null });
    const panda = pandaOf(stage);
    if (panda < 0) return this.scene.goBack();
    this.scene.come(panda);
    if (stage.kind !== "look") this.after(400, () => this.set({ reading: panda }));
  }

  /** Seats everyone once the pictures are in. `asked` is the panda a link leads to, −1 for none. */
  begin(asked: number) {
    const stage: Stage = asked >= 0 ? { kind: "one", panda: asked, from: this.mine >= 0 ? "all" : "pick" } : this.state.stage;
    const panda = pandaOf(stage);
    this.scene.liveBy(this.sitters[this.mine]?.home ?? CHENGDU);
    this.sit("home", panda);
    this.set({ ready: true });
    if (panda >= 0) this.after(500, () => this.show(stage));
  }

  goMine = () => {
    if (this.mine < 0) return this.show({ kind: "pick" });
    if (this.scene.order !== "home") this.sit("home", this.mine);
    this.show({ kind: "mine", panda: this.mine });
  };

  goAll = (order: TourState["order"] = this.state.order) => {
    if (order !== this.scene.order || order === "known") this.sit(order, pandaOf(this.state.stage));
    this.set({ order });
    this.show({ kind: "all", tool: null });
  };

  toggleTool = (tool: "find" | "order") => {
    const { stage } = this.state;
    if (stage.kind !== "all") return;
    if (stage.tool === tool) return this.goAll();
    if (stage.tool === "find") this.goAll();
    this.set({ stage: { kind: "all", tool } });
  };

  open = (panda: number) => {
    const { stage } = this.state;
    if (pandaOf(stage) === panda) return;
    if (!this.scene.seats(panda)) this.sit("home", panda);
    this.hooks.feel("open");
    const picking = stage.kind === "pick" || (stage.kind === "one" && stage.from === "pick");
    this.show({ kind: "one", panda, from: picking ? "pick" : "all" });
  };

  /** The fan goes to a panda. */
  visit = (panda: number) => {
    if (panda !== pandaOf(this.state.stage)) this.hooks.met(this.sitters[panda]!);
    this.open(panda);
  };

  back = () => {
    const { stage } = this.state;
    if (stage.kind === "one") return this.show(stage.from === "pick" ? { kind: "pick" } : { kind: "all", tool: null });
    this.goAll("home");
  };

  choose = (panda: number) => {
    const sitter = this.sitters[panda];
    if (!sitter) return;
    this.mine = panda;
    this.hooks.chose(sitter);
    this.scene.liveBy(sitter.home ?? CHENGDU);
    this.scene.hop(panda, 60);
    this.scene.wave();
    this.set({ stage: { kind: "mine", panda } });
  };

  /** Shows a face to remember. */
  look = (round: number) => {
    const { stage } = this.state;
    const last = "round" in stage ? (this.sitters[stage.panda]?.id ?? null) : null;
    this.show({ kind: "look", panda: nextFace(this.sitters.map((sitter) => sitter.id), this.known, last), round });
  };

  /** Hides that face in a crowd. */
  hide = () => {
    const { stage } = this.state;
    if (stage.kind !== "look") return;
    const home = this.sitters[stage.panda]?.home ?? null;
    this.answered = false;
    this.show({ ...stage, kind: "seek" });
    this.scene.sit(seatCrowd(crowdFor(this.sitters.length, stage.panda, stage.round), stage.round, home ?? CHENGDU, home?.timeZone ?? null));
  };

  private guess(picked: number, target: number, round: number) {
    if (this.answered) return;
    if (picked === target) {
      this.answered = true;
      this.hooks.feel("right");
      this.hooks.learned(this.sitters[target]!);
      this.scene.hop(target, 70);
      this.after(620, () => this.show({ kind: "found", panda: target, round }));
      return;
    }
    const at = this.scene.notMe(picked);
    if (!at) return;
    this.hooks.feel("wrong");
    const tag = { text: `我是${this.sitters[picked]!.name}`, ...at };
    this.set({ tag });
    this.after(1300, () => {
      if (this.state.tag === tag) this.set({ tag: null });
    });
  }

  /** A tap on the hills, at the panda under it or −1. */
  tap = (panda: number) => {
    const { stage } = this.state;
    if (panda < 0) return;
    if (stage.kind === "seek") return this.guess(panda, stage.panda, stage.round);
    if (panda === pandaOf(stage)) return this.scene.hop(panda, 34);
    if (stage.kind !== "look") this.visit(panda);
  };

  /** Leaves only the pandas a search found, or everyone for an empty one. */
  find = (query: string, found: ReadonlySet<string>) => {
    const who = this.sitters.flatMap((panda, index) => (found.has(panda.slug) ? [index] : []));
    this.set({ query, who: query.trim() ? who : null });
    this.scene.sit(query.trim() ? seat(this.sitters, byHome(this.sitters, who), "found", false) : this.landIn(this.state.order));
  };
}
