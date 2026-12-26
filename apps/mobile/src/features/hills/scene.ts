import { HILL_INK } from "@/design/hill-light";

import { type Group, type Land, type Row, SINK, type Sitter, TALL, chance, curve } from "./land";
import { type Frame, type Painter, type Texture, WHOLE } from "./paint";
import { CHENGDU, type Lab, type Light, type Rgb, type Spot, blend, lightAt, moonAt, sunAt, toHex, toLab, toRgb, turn } from "@/design/sun";
import { frontOf } from "@/design/ground";

// Everything that moves on the hills. It knows nothing of React: the view feeds it touches and frames, and it
// tells the view what to write on the sky and the front hill.

const PAPER = toLab([1, 1, 1]);
const INK: Record<keyof typeof HILL_INK, Rgb> = { light: [1, 1, 1], dark: [0.02, 0.02, 0.02] };
const HOP_MS = 420;
const SHAKE_MS = 460;

export type Ink = keyof typeof HILL_INK;

/** What the view needs to know about the picture behind it. */
export interface Outlook {
  /** The colour of the hill in front, and of what is written on it and on the sky. */
  front: string;
  onFront: Ink;
  onSky: Ink;
  /** Whose hill you stand in front of. */
  group: Group | null;
  /** The minute shown, which a sideways drag moves through the day. */
  minute: number;
}

export interface Art {
  page: (index: number) => { texture: Texture; frame: Frame } | null;
  /** The large picture, once it is loaded. Asking for it starts loading it. */
  close: (index: number) => Texture | null;
  name: (index: number) => { texture: Texture; shape: number } | null;
}

interface Body {
  row: Row | null;
  x: number;
  /** 0 behind its hill, 1 sitting on it. */
  up: number;
  goal: 0 | 1;
  wait: number;
  hopAt: number;
  hopHeight: number;
  shakeAt: number;
  breath: number;
}

interface Hit {
  index: number;
  x: number;
  top: number;
  width: number;
  height: number;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const smooth = (t: number) => t * t * (3 - 2 * t);
/** How far a spring gets in `dt` seconds. */
const reach = (dt: number, speed: number) => 1 - Math.exp(-dt * speed);

export class HillScene {
  readonly still: boolean;
  private scrolled = 0;
  private homeSpot: Spot = CHENGDU;

  private readonly pandas: readonly Sitter[];
  private art: Art | null = null;
  private readonly bodies: Body[];
  private painter: Painter | null = null;
  private width = 390;
  private height = 844;
  private unit = 1;
  private floor = 66;

  private land: Land = { order: "home", rows: [], length: 1, loops: true, crowd: null };
  private move = 0;
  /** Who has a place on the land they are on, or on their way to. */
  private seated: ReadonlySet<number> = new Set();
  private at = 0;
  private goal: number | null = 0;
  private speed = 0;
  private x = 0;
  private aside = 0;
  private group: Group | null = null;
  private near = 0;
  private nearGoal: 0 | 1 = 0;
  private hero = -1;
  private held = false;
  private hours = 0;
  private hoursGoal = 0;
  private scrubbing = false;

  private lights = new Map<Group, Light>();
  private lightMinute = -1;
  private skyLab: Lab | null = null;
  private bodiesInSky: number[] | null = null;
  private hits: Hit[] = [];
  private last = 0;

  private outlook: Outlook = { front: toHex(toLab([0.12, 0.19, 0.51])), onFront: "light", onSky: "light", group: null, minute: Math.floor(Date.now() / 60_000) };
  private readonly listeners = new Set<() => void>();

  constructor(pandas: readonly Sitter[], still: boolean) {
    this.pandas = pandas;
    this.still = still;
    this.bodies = pandas.map((_, i) => ({ row: null, x: 0, up: 0, goal: 0, wait: 0, hopAt: -1e9, hopHeight: 0, shakeAt: -1e9, breath: chance(i) * 7 }));
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  read = () => this.outlook;

  get order() {
    return this.land.order;
  }

  paintWith(painter: Painter, art: Art) {
    this.painter = painter;
    this.art = art;
    painter.size(this.width, this.height);
  }

  size(width: number, height: number, bottomInset: number) {
    this.width = width;
    this.height = height;
    this.unit = Math.min(width / 390, height / 700);
    this.floor = 66 + bottomInset;
    this.painter?.size(width, height);
  }

  /** Whose light falls on hills that are no one place. */
  liveBy(spot: Spot) {
    this.homeSpot = spot;
  }

  /** How far the page over a panda is scrolled. */
  scrollTo(y: number) {
    this.scrolled = y;
  }

  /** Everyone ducks behind their hill and comes up behind another. */
  sit(land: Land, at = 0) {
    const now = performance.now();
    const first = this.land.rows.length === 0;
    for (const body of this.bodies) {
      body.goal = 0;
      body.wait = now + chance(body.breath * 31) * 120;
    }
    const move = ++this.move;
    this.seated = new Set(land.rows.flatMap((row) => row.who));
    const arrive = () => {
      if (move !== this.move) return;
      this.land = land;
      // Someone may have been called to the front on the way here.
      this.at = this.nearGoal === 1 ? (land.rows.find((row) => row.who.includes(this.hero))?.at ?? at) : at;
      this.goal = this.at;
      this.speed = 0;
      this.group = null;
      this.x = land.rows.find((row) => row.at >= this.at - 0.01)?.middle ?? 0;
      for (const body of this.bodies) body.row = null;
      const then = performance.now();
      for (const row of land.rows) {
        for (const index of row.who) {
          const body = this.bodies[index]!;
          body.row = row;
          body.x = row.x.get(index) ?? 0;
          body.up = 0;
          body.goal = 1;
          body.wait = then + Math.min(8, Math.max(0, this.away(row.at))) * 45 + chance(index) * 160;
        }
      }
    };
    if (first || this.still) arrive();
    else setTimeout(arrive, 330);
  }

  seats(index: number): boolean {
    return this.seated.has(index);
  }

  /** Brings one panda to the front, wherever it sits. */
  come(index: number) {
    this.hero = index;
    this.nearGoal = 1;
    this.speed = 0;
    this.scrolled = 0;
    const row = this.bodies[index]?.row;
    if (row) this.goal = row.at;
    this.art?.close(index);
    this.art?.name(index);
  }

  goBack() {
    this.nearGoal = 0;
    this.scrolled = 0;
  }

  hop(index: number, height = 26, wait = 0) {
    const body = this.bodies[index];
    if (!body || this.still) return;
    body.hopAt = performance.now() + wait + 90;
    body.hopHeight = height;
  }

  /** A hop that runs over the hills. */
  wave() {
    for (const row of this.land.rows) {
      for (const index of row.who) this.hop(index, 30, Math.abs(this.away(row.at)) * 70 + Math.abs(this.bodies[index]!.x) * 0.4);
    }
  }

  /** Shakes its head, then ducks. */
  notMe(index: number): { x: number; top: number } | null {
    const body = this.bodies[index];
    const hit = this.hits.find((item) => item.index === index);
    if (!body || !hit) return null;
    body.shakeAt = performance.now();
    body.goal = 0;
    body.wait = performance.now() + 900;
    return { x: hit.x, top: hit.top };
  }

  pick(x: number, y: number): number {
    for (let n = this.hits.length - 1; n >= 0; n--) {
      const hit = this.hits[n]!;
      if (Math.abs(x - hit.x) < Math.max(22, hit.width * 0.42) && y > hit.top && y < hit.top + hit.height * 0.92) return hit.index;
    }
    return -1;
  }

  hold() {
    this.held = true;
    this.speed = 0;
    if (this.nearGoal === 0) this.goal = null;
  }

  walk(dx: number, dy: number) {
    if (this.nearGoal === 1 || this.land.crowd) return;
    this.goal = null;
    this.at += dy / (0.115 * this.height);
    const step = dx / this.unit;
    this.x = clamp(this.x - step, -700, 700);
    this.aside -= step;
  }

  /** `speed` is the finger's, in points a second. */
  letGo(speed: number) {
    this.held = false;
    if (this.nearGoal === 0 && !this.land.crowd) this.speed = clamp(speed / (0.115 * this.height), -26, 26);
  }

  roll(delta: number) {
    if (this.nearGoal === 1 || this.land.crowd) return;
    this.goal = null;
    this.speed += delta * 0.02;
  }

  /** Runs the day forward or back under the finger. Null lets it return to now. */
  turnDay(part: number | null) {
    this.scrubbing = part !== null;
    this.hoursGoal = part === null ? 0 : part * 22;
    if (part !== null) this.hours = this.hoursGoal;
  }

  private away(at: number): number {
    const d = at - this.at;
    if (!this.land.loops) return d;
    const round = ((d % this.land.length) + this.land.length) % this.land.length;
    return round > this.land.length - 1.6 ? round - this.land.length : round;
  }

  private lightOf(group: Group, ms: number): Light {
    const known = this.lights.get(group);
    if (known) return known;
    const light = lightAt(ms, group.spot ?? this.homeSpot);
    this.lights.set(group, light);
    return light;
  }

  private heroHeight(panda: Sitter): number {
    return Math.min(0.62 * this.height, (this.width * 1.02) / panda.shape) * (0.5 + panda.size * 0.5);
  }

  private hopOf(body: Body, now: number): number {
    const t = (now - body.hopAt) / HOP_MS;
    return t > 0 && t < 1 ? 4 * t * (1 - t) * body.hopHeight : 0;
  }

  /** Crouches before a hop and gives a little on landing. */
  private stretchOf(body: Body, now: number): number {
    const t = (now - body.hopAt) / HOP_MS;
    if (t > -0.25 && t < 0) return -0.07 * (1 + t * 4);
    return t > 1 && t < 1.7 ? -0.06 * Math.sin((t - 1) * 9) * Math.exp(-(t - 1) * 6) : 0;
  }

  private tiltOf(body: Body, now: number): number {
    const t = (now - body.shakeAt) / SHAKE_MS;
    return t > 0 && t < 1 ? Math.sin(t * 19) * 0.07 * (1 - t) : 0;
  }

  private rise(body: Body, dt: number, now: number) {
    if (now > body.wait) body.up += (body.goal - body.up) * reach(dt, body.goal ? 9 : 16);
  }

  private step(dt: number) {
    const k = reach(dt, this.still ? 60 : 7);
    this.near += (this.nearGoal - this.near) * k;
    if (Math.abs(this.nearGoal - this.near) < 1e-3) this.near = this.nearGoal;
    if (this.near === 0 && this.nearGoal === 0) this.hero = -1;
    if (!this.scrubbing) {
      this.hours += (this.hoursGoal - this.hours) * reach(dt, 6);
      if (Math.abs(this.hours) < 0.01) this.hours = 0;
    }
    if (this.goal !== null) {
      let d = this.goal - this.at;
      if (this.land.loops) d -= Math.round(d / this.land.length) * this.land.length;
      this.at += d * k;
      if (Math.abs(d) < 1e-3) this.goal = null;
    } else if (!this.held) {
      this.at += this.speed * dt;
      this.speed *= Math.exp(-dt * 2.1);
    }
    if (!this.land.loops && !this.held) {
      const over = this.at - clamp(this.at, 0, Math.max(0, this.land.length - 1.4));
      if (over !== 0) {
        this.at -= over * reach(dt, 12);
        this.speed *= 0.8;
      }
    }
    if (this.held || this.land.crowd) {
      if (this.land.crowd) this.x += (0 - this.x) * reach(dt, 9);
      return;
    }
    // The path bends towards whoever sits in front, unless the finger went elsewhere on that hill.
    let nearest: Row | null = null;
    let distance = 99;
    for (const row of this.land.rows) {
      const d = this.away(row.at);
      if (d > -0.75 && d < distance) [nearest, distance] = [row, d];
    }
    if (this.near < 0.5 && nearest) {
      if (nearest.group !== this.group) this.aside = 0;
      this.group = nearest.group;
      let reachable = 0;
      for (const x of nearest.x.values()) reachable = Math.max(reachable, Math.abs(x - nearest.middle) - 90);
      this.aside = clamp(this.aside, -reachable, reachable);
      this.x += (nearest.middle + this.aside - this.x) * reach(dt, 3.2);
    }
  }

  private paintSky(painter: Painter, sky: Lab, horizon: number, spot: Spot, ms: number, dt: number) {
    const sun = sunAt(ms, spot);
    const moon = moonAt(ms, spot);
    const goal = [sun.height, sun.hour, moon.height, moon.hour];
    const from = this.bodiesInSky;
    const jumped = !from || goal.some((value, i) => Math.abs(value - from[i]!) > 60);
    const k = reach(dt, this.scrubbing ? 40 : 4);
    const at = jumped ? goal : goal.map((value, i) => mix(from[i]!, value, k));
    this.bodiesInSky = at;
    const place = (height: number, hour: number) => {
      const edge = 34 * this.unit;
      // On the hills the words stand at the top left, so the sun and the moon keep to the right of them.
      const left = mix(this.width * 0.5, edge, smooth(this.near));
      const x = mix(left, this.width - edge, clamp(0.5 + hour / 160, 0, 1));
      return [x, horizon + 12 - Math.sin(Math.max(-0.4, (height * Math.PI) / 180)) * Math.max(40, horizon - 178)] as const;
    };
    painter.sky({
      top: toRgb([sky[0] * 0.93, sky[1] * 1.04, sky[2] * 1.04]),
      low: toRgb([Math.min(1, sky[0] * 1.05), sky[1], sky[2]]),
      glow: toRgb([Math.min(0.99, sky[0] + 0.13), sky[1] * 0.75, sky[2] * 0.95]),
      horizon,
      sun: [...place(at[0]!, at[1]!), at[0]! > -8 ? 46 * this.unit : 0.001],
      moon: [...place(at[2]!, at[3]!), at[2]! > -8 && sun.height < 2 ? 25 * this.unit : 0.001],
      phase: moon.phase,
      southern: spot.lat < 0,
    });
  }

  /** Draws one frame. True while something is on its way, so a quiet scene can be drawn less often. */
  frame(now: number): boolean {
    const { painter, art } = this;
    if (!painter || !art) return false;
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.step(dt);
    const ms = Date.now() + this.hours * 3_600_000;
    const minute = Math.floor(ms / 60_000);
    if (minute !== this.lightMinute) {
      this.lights.clear();
      this.lightMinute = minute;
    }

    const { width, height, unit, land } = this;
    const close = smooth(this.near);
    const panda = this.pandas[this.hero] ?? null;
    const body = this.bodies[this.hero] ?? null;
    const spotOfHero = panda?.home ?? CHENGDU;
    const heroLight = panda ? lightAt(ms, spotOfHero) : null;
    const camera = this.x * (1 - close) + (body?.x ?? 0) * 0.75 * close;
    const horizon = mix(0.2, 0.5, close) * height;
    const drop = mix(0.69, 0.3, close) * height;
    const depth = (d: number) =>
      mix(Math.max(0.16, 1 + (d < 0 ? 0.5 : 0.145) * d), d < -0.3 ? 0.16 : 1.9 + 0.22 * Math.max(0, d), close);

    // Far to near.
    const rows = land.rows
      .map((row) => ({ row, d: this.away(row.at) }))
      .filter(({ d }) => d > -1.7 && d < 30)
      .sort((a, b) => b.d - a.d);
    const homeLight = lightAt(ms, this.homeSpot);
    const far = rows[0]?.row.group ?? null;
    const farSky = far ? this.lightOf(far, ms).sky : homeLight.sky;
    const wanted = heroLight ? turn(farSky, heroLight.sky, close) : farSky;
    const sky = this.skyLab ? turn(this.skyLab, wanted, reach(dt, this.scrubbing ? 40 : 5)) : wanted;
    this.skyLab = sky;
    const onSky: Ink = sky[0] < 0.62 ? "light" : "dark";
    this.paintSky(painter, sky, horizon, heroLight && close > 0.5 ? spotOfHero : (far?.spot ?? this.homeSpot), ms, dt);

    const heroFull = panda ? this.heroHeight(panda) : 0;
    const name = panda && close > 0.02 ? art.name(this.hero) : null;
    if (name) {
      const w = Math.min(width - 40, 0.25 * height * name.shape);
      const h = w / name.shape;
      const headTop = height - this.floor - heroFull * (1 - SINK);
      const y = Math.max(72, Math.min(headTop - h * 0.8, 0.24 * height)) - (1 - close) * 30 - this.scrolled * 0.35;
      painter.word(name.texture, (width - w) / 2, y, w, h, INK[onSky], close);
    }

    const hits: Hit[] = [];
    const count = land.rows.length;
    const crowdPlace = (row: Row) => {
      const step = count - 1 - row.index;
      return {
        scale: (land.crowd?.scale ?? 1) * unit * (0.86 + (0.2 * step) / Math.max(1, count - 1)),
        base: height * (0.36 + (0.52 * step) / Math.max(1, count - 1)),
      };
    };
    rows.forEach(({ row, d }, n) => {
      const z = depth(d);
      let scale = unit / z;
      let base = horizon + drop / z - this.scrolled * 0.5 * close;
      if (land.crowd) {
        const place = crowdPlace(row);
        scale = mix(place.scale, scale, close);
        base = mix(place.base, base, close);
      }
      if (base - 200 * scale > height) return;
      const light = this.lightOf(row.group, ms);
      const step = row.index % 2 ? 0.965 : 1.03;
      const fog = clamp((z - 1) / 7.5, 0, 0.62);
      let hill: Lab = [light.hill[0] * step * (1 - 0.02 * (row.index % 3)), light.hill[1], light.hill[2]];
      if (heroLight) hill = turn(hill, [heroLight.hill[0] * step, heroLight.hill[1], heroLight.hill[2]], close);
      hill = blend(hill, sky, fog);
      const colour = toRgb(hill);
      const coat = {
        black: toRgb([0.1, hill[1] * 0.25, hill[2] * 0.25]),
        white: toRgb(blend(PAPER, hill, light.dark ? 0.2 : 0.07)),
        haze: colour,
        fog: fog * 0.75,
        foot: 0.3,
      };
      for (const index of row.who) {
        const one = this.bodies[index]!;
        this.rise(one, dt, now);
        if ((index === this.hero && this.near > 0.004) || one.up < 0.01) continue;
        const sitter = this.pandas[index]!;
        const page = art.page(index);
        // Neighbours make room for the one that comes forward.
        const x = one.x + (Math.abs(d) < 0.5 ? close * (one.x >= (body?.x ?? 0) ? 70 : -70) : 0);
        const screenX = width / 2 + (x - camera) * scale;
        const tall = TALL * sitter.size * scale;
        const wide = tall * sitter.shape;
        if (!page || screenX + wide / 2 < -20 || screenX - wide / 2 > width + 20) continue;
        const stretch = this.stretchOf(one, now);
        const h = tall * (1 + stretch) * (1 + this.breathOf(one, now));
        const w = wide * (1 - stretch * 0.6);
        const y = base + curve(x, row.seed) * scale + tall * SINK + (1 - one.up) * tall * 1.12 - this.hopOf(one, now) * scale;
        painter.panda(page.texture, page.frame, screenX - w / 2, y - h, w, h, { ...coat, tilt: this.tiltOf(one, now) });
        if (one.up > 0.6 && scale > 0.2) hits.push({ index, x: screenX, top: y - h, width: wide, height: tall });
      }
      const nearer = rows[n + 1];
      const nearerZ = nearer ? depth(nearer.d) : 1;
      painter.hill(colour, base, scale, row.seed, camera, land.crowd || !nearer ? height : horizon + (drop + 60 * unit) / nearerZ + 40);
    });

    // The one in front.
    if (panda && body && heroLight && this.near > 0.004) {
      if (!body.row) this.rise(body, dt, now);
      const d = body.row ? this.away(body.row.at) : 0;
      const z = Math.max(0.16, 1 + (d < 0 ? 0.5 : 0.145) * d);
      const from = land.crowd && body.row ? crowdPlace(body.row) : { scale: unit / z, base: (0.2 + 0.69 / z) * height };
      const startHeight = TALL * panda.size * from.scale;
      const startY = from.base + curve(body.x, body.row?.seed ?? 0) * from.scale + startHeight * SINK;
      const tall = Math.exp(mix(Math.log(startHeight), Math.log(heroFull), close));
      const x = mix(width / 2 + (body.x - this.x) * from.scale, width / 2, close);
      const y = mix(startY, height - this.floor + heroFull * SINK, close) - this.scrolled * 0.55 - this.hopOf(body, now) * 1.4;
      const stretch = this.stretchOf(body, now);
      const h = tall * (1 + stretch) * (1 + this.breathOf(body, now) * 0.6);
      const w = tall * panda.shape * (1 - stretch * 0.6);
      const large = art.close(this.hero);
      const page = art.page(this.hero);
      const picture = large ?? page?.texture;
      if (picture) {
        painter.panda(picture, large ? WHOLE : page!.frame, x - w / 2, y - h, w, h, {
          black: toRgb([0.1, heroLight.hill[1] * 0.2, heroLight.hill[2] * 0.2]),
          white: toRgb(blend(PAPER, heroLight.hill, heroLight.dark ? 0.16 : 0.05)),
          haze: toRgb(heroLight.hill),
          fog: 0,
          foot: 0.22,
          tilt: this.tiltOf(body, now),
        });
        hits.push({ index: this.hero, x, top: y - h, width: tall * panda.shape, height: tall });
      }
    }
    painter.show();
    this.hits = hits;

    const nearRow = rows[rows.length - 1]?.row ?? null;
    const nearHill = nearRow ? this.lightOf(nearRow.group, ms).hill : homeLight.hill;
    const ground = heroLight ? turn(nearHill, heroLight.hill, close) : nearHill;
    const { page, onFront } = frontOf(ground);
    let group: Group | null = null;
    for (const { row, d } of rows) if (d > -0.75) group = row.group;
    this.tell({ front: page, onFront, onSky, group: land.crowd ? null : group, minute });

    return (
      this.held || this.scrubbing || this.hours !== 0 || this.goal !== null || this.near !== this.nearGoal || Math.abs(this.speed) > 0.01 ||
      this.bodies.some((one) => one.row !== null && (Math.abs(one.goal - one.up) > 0.002 || now - one.hopAt < HOP_MS * 2 || now - one.shakeAt < SHAKE_MS))
    );
  }

  private breathOf(body: Body, now: number): number {
    return this.still ? 0 : Math.sin(now / 1900 + body.breath) * 0.006;
  }

  private tell(next: Outlook) {
    const old = this.outlook;
    if (old.front === next.front && old.onFront === next.onFront && old.onSky === next.onSky && old.group === next.group && old.minute === next.minute) return;
    this.outlook = next;
    for (const listener of this.listeners) listener();
  }
}
