import { useQuery } from "@tanstack/react-query";
import { canBeAsked } from "@zhipanda/my-panda/questions";
import * as Application from "expo-application";
import { Directory, File } from "expo-file-system";
import * as Updates from "expo-updates";
import { widgetsDirectory } from "expo-widgets";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { AppState, Dimensions, PixelRatio, Platform, View } from "react-native";
import { captureRef } from "react-native-view-shot";

import { useFollowed } from "@/features/engagement/favorites";
import { useFaceMemory } from "@/features/faces/known";
import { useMyPanda } from "@/features/my-panda/store";
import { newsQueryOptions } from "@/features/news/load";
import { HEROES } from "@/features/portraits/heroes";
import { rosterQueryOptions } from "@/features/roster/roster";
import { reportError } from "@/lib/error-reporting";

import { type Moment, askMoments, awakeMoments, mineMoments, stillMoment, strangerMoments, watched } from "./frames";
import { homeWidgets } from "./home-widgets";
import { type Job, type Room, cut, framesOf, jobOf, jobsOf } from "./jobs";
import { Photos, Tile } from "./pictures";
import type { TileProps } from "./tile";
import { COUNT, TILES } from "./tiles";

const ANDROID = Platform.OS === "android";
/** An iPhone makes all pictures of a widget ready at once, so it is given fewer of them. */
const DAYS = ANDROID ? 7 : 3;
const MOST = ANDROID ? Infinity : 24;
const HALF_HOUR = 1_800_000;
/** A widget on Android can hold no more dots than this: beyond, half of them are thrown away. */
const DOTS = 1_000_000;
/** The first page comes before the widgets. */
const LATER = 2500;
/** How long a photo from the web may take. */
const PATIENCE = 8000;
const MADE = Updates.updateId ?? Application.nativeBuildVersion ?? "";
const EYES = jobOf({ kind: "eyes" }, { size: "small", width: 48, height: 28 }, MADE);

/** It stands in front of its own name in a photo that comes with the app. */
export const large = ({ slug }: { slug: string }) => slug in HEROES;

/** The three sizes on an iPhone go by the width of its screen, and it does not tell them to the app. */
function familyRooms(): Record<"small" | "medium" | "large", Room> {
  const { width, height } = Dimensions.get("screen");
  const narrow = Math.min(width, height);
  const [side, wide, high] = narrow >= 428 ? [170, 364, 382] : narrow >= 414 ? [169, 360, 379] : narrow >= 390 ? [158, 338, 354] : Math.max(width, height) > 700 ? [155, 329, 345] : [148, 321, 324];
  return { small: { size: "small", width: side, height: side }, medium: { size: "medium", width: wide, height: side }, large: { size: "large", width: wide, height: high } };
}

/** Some home screens on Android do not say how large they made a widget, or not at once. A picture that does not fit is cut to fill. */
const UNTOLD = { small: [170, 200], medium: [350, 200], large: [350, 310] } as const;

const KINDS = ["MyPanda", "WhoIsUp", "DailyFace"] as const;
type Kind = (typeof KINDS)[number];

interface Placed { name: string; kind: Kind; rooms: Room[]; there: boolean }

/** The widgets that are on the home screen, or could be put there from a list that shows what is in them. */
async function widgets(): Promise<Placed[]> {
  const placed = (await homeWidgets?.placed()) ?? [];
  if (!ANDROID) {
    const { small, medium, large } = familyRooms();
    return KINDS.map((kind) => ({ name: kind, kind, there: placed.some(({ name }) => name === kind), rooms: kind === "MyPanda" ? [medium, small, large] : kind === "WhoIsUp" ? [medium] : [medium, small] }));
  }
  return Object.keys(TILES).flatMap((name): Placed[] => {
    // More than one of the same are given the same: the widest counts.
    const [one] = placed.filter((widget) => widget.name === name).sort((a, b) => b.width! - a.width!);
    const kind = KINDS.find((each) => name.startsWith(each));
    if (!one || !kind) return [];
    const size = name.endsWith("Small") ? "small" : name.endsWith("Large") ? "large" : "medium";
    return [{ name, kind, there: true, rooms: [{ size, width: one.width || UNTOLD[size][0], height: one.height || UNTOLD[size][1] }] }];
  });
}

/** `bare` is one whose photo did not come in time: it is used until there is a better one. */
const fileOf = (key: string, bare = false) => new File(widgetsDirectory, `${key}${bare ? "-bare" : ""}.${key === EYES.key ? "png" : "jpg"}`);
const uriOf = (key: string) => [fileOf(key), fileOf(key, true)].find((file) => file.exists)?.uri;

/** The choices that were made on the home screen since the app was last here. */
async function picksOf(name: string, id: string | undefined): Promise<TileProps["picks"]> {
  if (!id) return {};
  try {
    const given = ANDROID ? [JSON.parse((await homeWidgets?.props?.(name)) ?? "{}") as Partial<TileProps>] : ((await TILES[name]?.getTimeline()) ?? []).map(({ props }) => props);
    const picks = given.map((props) => props.picks?.[id]).find((made) => made?.length);
    return picks ? { [id]: picks } : {};
  } catch {
    return {};
  }
}

interface Plan extends Placed { moments: Moment[] }

async function give({ name, rooms, moments }: Plan): Promise<void> {
  const tile = TILES[name];
  const frames = framesOf(moments, rooms, MADE, uriOf);
  if (!tile || frames.length === 0) return;
  const picks = await picksOf(name, moments.find(({ asks }) => asks)?.asks?.id);
  const { size, width } = rooms[0]!;
  const props = { picks, width, size, empty: "" };
  if (ANDROID) tile.updateSnapshot({ ...props, frames });
  else tile.updateTimeline(frames.map((frame) => ({ date: new Date(frame.at), props: { ...props, frames: [frame] } })));
}

/** Draws one picture out of sight, and calls back once it is a file. */
function Easel({ job, onDone }: { job: Job; onDone: (key: string) => void }) {
  const view = useRef<ComponentRef<typeof View>>(null);
  const [wanted, setWanted] = useState(0);
  const [shown, setShown] = useState(0);
  const [late, setLate] = useState(false);
  const [photos] = useState(() => ({ wanted: () => setWanted((count) => count + 1), shown: () => setShown((count) => count + 1) }));
  const whole = shown >= wanted;
  const ready = late || whole;
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), PATIENCE);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!ready) return;
    let gone = false;
    const { key, width, height } = job;
    const scale = Math.min(PixelRatio.get(), Math.sqrt(DOTS / (width * height)));
    const seeThrough = key === EYES.key;
    async function draw() {
      try {
        const uri = await captureRef(view, { format: seeThrough ? "png" : "jpg", quality: 0.9, sizeUnit: "px", width: Math.floor(width * scale), height: Math.floor(height * scale), useRenderInContext: true });
        if (!gone) await new File(uri).move(fileOf(key, !whole), { overwrite: true });
      } catch (error) {
        reportError(error, "widgets");
      }
      if (!gone) onDone(key);
    }
    // What was just laid out is drawn with the next frames.
    const timer = setTimeout(() => void draw(), 60);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [ready, whole, job, onDone]);
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" className="pointer-events-none absolute" style={{ left: -4000, top: 0 }}>
      <View ref={view} collapsable={false}>
        <Photos value={photos}>
          <Tile picture={job.picture} size={job.size} width={job.width} height={job.height} />
        </Photos>
      </View>
    </View>
  );
}

/** Throws away the pictures no widget shows any more. */
function clean(kept: ReadonlySet<string>): void {
  for (const file of new Directory(widgetsDirectory).list()) {
    if (file instanceof File && !kept.has(file.name.replace(/(-bare)?\.\w+$/, ""))) file.delete();
  }
}

const looking = new Set<() => void>();
/** Has the app see which widgets are on the home screen now. */
export const lookAtHomeScreen = () => looking.forEach((look) => look());

function useHomeScreen(): { placed: Placed[]; at: number } | null {
  const [seen, setSeen] = useState<{ placed: Placed[]; at: number } | null>(null);
  useEffect(() => {
    if (Object.keys(TILES).length === 0 || !widgetsDirectory) return;
    const look = () => void widgets().then((placed) => {
      const now = { placed, at: Math.floor(Date.now() / HALF_HOUR) * HALF_HOUR };
      setSeen((before) => (JSON.stringify(before) === JSON.stringify(now) ? before : now));
    }, (error: unknown) => reportError(error, "widgets"));
    const later = setTimeout(() => {
      look();
      looking.add(look);
    }, LATER);
    const state = AppState.addEventListener("change", (now) => {
      if (now === "active") look();
    });
    return () => {
      clearTimeout(later);
      looking.delete(look);
      state.remove();
    };
  }, []);
  return seen;
}

/** What each widget is to show, or null while that is not known yet. */
function usePlans(): Plan[] | null {
  const seen = useHomeScreen();
  const enabled = seen !== null && seen.placed.length > 0;
  const roster = useQuery({ ...rosterQueryOptions(), enabled });
  const news = useQuery({ ...newsQueryOptions(), enabled });
  const followed = useFollowed();
  const chosen = useMyPanda();
  if (!seen) return null;
  if (seen.placed.length === 0) return [];
  if (!roster.data || !chosen || (!news.data && !news.isError) || (!followed.ids && !followed.failed)) return null;
  const pandas = roster.data;
  const span = { now: seen.at, days: DAYS };
  const mine = pandas.find(({ id }) => id === chosen.panda?.id);
  const told: Record<Kind, Moment[]> = {
    // Whoever is chosen and no longer among the living is still there, with nothing said of what it does.
    MyPanda: mine ? mineMoments(mine, news.data ?? [], span) : chosen.panda ? [stillMoment(chosen.panda, seen.at)] : strangerMoments(pandas, large, span),
    WhoIsUp: awakeMoments(watched(pandas, followed.ids ?? new Set(), mine?.id, large), span),
    DailyFace: askMoments(pandas.filter(large), span),
  };
  return seen.placed.map((widget) => ({ ...widget, moments: cut(told[widget.kind], widget.there ? MOST : 2) }));
}

/** Keeps the widgets on the home screen up to date for the next days while the app is open: draws their pictures one by one, and hands them over. */
export function WidgetBridge() {
  const plans = usePlans();
  const faces = useFaceMemory();
  const { data: roster } = useQuery({ ...rosterQueryOptions(), enabled: COUNT !== null });
  const known = faces && roster ? roster.filter((panda) => canBeAsked(panda) && faces.known.includes(panda.id)).length : null;
  const [done, setDone] = useState<{ plan: string; keys: readonly string[] }>({ plan: "", keys: [] });
  const given = useRef("");

  const plan = JSON.stringify(plans);
  // A picture is tried once for each plan. One that an earlier plan had may have been thrown away since.
  const tried = done.plan === plan ? done.keys : [];
  // What is on the home screen now comes first, with the one that is always true, then the days after.
  const first = plans?.flatMap(({ moments, rooms }) => jobsOf([...moments.slice(0, 1), ...moments.slice(-1)], rooms, MADE)) ?? [];
  const jobs = plans ? [...(COUNT ? [EYES] : []), ...first, ...plans.flatMap(({ moments, rooms }) => jobsOf(moments, rooms, MADE))] : [];
  const missing = (job: Job) => !tried.includes(job.key) && !fileOf(job.key).exists;
  const next = jobs.find(missing);
  const now = plans !== null && !first.some(missing);
  const all = plans !== null && !next;

  useEffect(() => {
    if (!now) return;
    const told = `${all} ${plan}`;
    if (given.current === told) return;
    given.current = told;
    const list = JSON.parse(plan) as Plan[];
    void Promise.all(list.map(give)).then(() => {
      // Until all of them have what is new, they may still show what is old.
      const needed = list.flatMap(({ moments, rooms }) => jobsOf(moments, rooms, MADE).map(({ key }) => key));
      if (given.current === told && all && needed.every(uriOf)) clean(new Set([EYES.key, ...needed]));
    }).catch((error: unknown) => reportError(error, "widgets"));
  }, [now, all, plan]);

  useEffect(() => {
    if (COUNT && known !== null && all) COUNT.updateSnapshot({ known, eyes: uriOf(EYES.key) ?? "" });
  }, [known, all]);

  return next ? <Easel key={next.key} job={next} onDone={(key) => setDone((before) => ({ plan, keys: before.plan === plan ? [...before.keys, key] : [key] }))} /> : null;
}
