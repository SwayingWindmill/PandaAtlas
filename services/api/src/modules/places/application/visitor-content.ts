import { DomainError } from "../../../platform/errors/domain-error.js";

/** Text a fan reads, in one or both public languages. */
export interface LocalizedText {
  zh?: string;
  en?: string;
}

export const INSTITUTION_KINDS = ["zoo", "breeding_center", "wildlife_park"] as const;
export type InstitutionKind = (typeof INSTITUTION_KINDS)[number];

/** What a fan needs to know about the organization that keeps pandas. */
export interface InstitutionProfile {
  kind: InstitutionKind;
  summary?: LocalizedText;
  websiteUrl?: string;
  liveCamUrl?: string;
  /** The day an editor last checked the profile against its sources. */
  verifiedOn: string;
  sourceUrls: string[];
}

export const VISIT_TIP_TOPICS = ["best_time", "finding_pandas", "getting_there", "good_to_know"] as const;
export type VisitTipTopic = (typeof VISIT_TIP_TOPICS)[number];

/** A same-day local time span, "HH:MM" 24-hour, start before end. */
export interface TimeWindow {
  start: string;
  end: string;
}

/** When the pandas are usually up, as published by the facility. Times only, no prose. */
export interface ViewingTiming {
  activeWindows: TimeWindow[];
  napWindow?: TimeWindow;
}

/** A named viewing point, optionally with the hours it works best. */
export interface PhotoSpot {
  name: LocalizedText;
  window?: TimeWindow;
}

/** The hours of one part of the year. Months and days are "MM-DD", both included; a season may run over New Year. */
export interface VisitSeason {
  from: string;
  to: string;
  open: string;
  /** Nobody is let in after this. */
  lastEntry?: string;
  close: string;
  /** Morning tickets are taken before this, afternoon tickets after it. */
  afternoonFrom?: string;
}

/** Opening hours that can be drawn and counted with. A part of the year that is not published is left out. */
export interface VisitHours {
  seasons: VisitSeason[];
  /** Days nobody is let in: "MM-DD" every year, or "YYYY-MM-DD" for a day that moves. */
  closedOn?: string[];
  /** The weekday on which some of the panda yards rest while the facility is open: 1 is Monday, 7 is Sunday. */
  restWeekday?: number;
}

export const ROUTE_MODES = ["metro", "bus", "walk"] as const;
export type RouteMode = (typeof ROUTE_MODES)[number];

/** One way in by public transport: the places on it, each with how to go on from there. */
export interface VisitRoute {
  to: LocalizedText;
  stops: Array<{ name: LocalizedText; onward?: LocalizedText; by?: RouteMode }>;
}

/** What the facility says a taxi costs and takes. */
export interface TaxiEstimate {
  from: LocalizedText;
  yuan: number;
  minutes: [number, number];
}

/** How to see the pandas at one facility. Opening hours and prices change, so each guide is dated. */
export interface FacilityVisitGuide {
  address?: LocalizedText;
  openingHours?: LocalizedText;
  admission?: LocalizedText;
  pandaArea?: LocalizedText;
  tips: Array<{ topic: VisitTipTopic; text: LocalizedText }>;
  viewing?: ViewingTiming;
  photoSpots?: PhotoSpot[];
  hours?: VisitHours;
  routes?: VisitRoute[];
  taxis?: TaxiEstimate[];
  verifiedOn: string;
  sourceUrls: string[];
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TEXT = 600;

function invalid(code: string, message: string): never {
  throw new DomainError("invalid", `places.${code}`, message);
}

function assertText(value: LocalizedText | undefined, field: string): void {
  if (value === undefined) return;
  const parts = [value.zh, value.en].filter((part): part is string => part !== undefined);
  if (parts.length === 0) invalid("visitorTextEmpty", `${field} needs Chinese or English text.`);
  for (const part of parts) {
    if (part.trim().length === 0 || part.length > MAX_TEXT) {
      invalid("visitorTextLength", `${field} must be between 1 and ${MAX_TEXT} characters.`);
    }
  }
}

function assertHttpsUrl(value: string | undefined, field: string): void {
  if (value === undefined) return;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    invalid("visitorUrl", `${field} must be an absolute URL.`);
  }
  if (url.protocol !== "https:") invalid("visitorUrl", `${field} must use https.`);
}

function assertSourced(verifiedOn: string, sourceUrls: string[], field: string): void {
  if (!ISO_DAY.test(verifiedOn) || Number.isNaN(Date.parse(`${verifiedOn}T00:00:00Z`))) {
    invalid("visitorVerifiedOn", `${field}.verifiedOn must be a YYYY-MM-DD day.`);
  }
  if (sourceUrls.length === 0) invalid("visitorSources", `${field} needs at least one source URL.`);
  sourceUrls.forEach((source, index) => assertHttpsUrl(source, `${field}.sourceUrls[${index}]`));
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_WINDOWS = 6;
const MAX_SPOTS = 12;

function assertWindow(window: TimeWindow | undefined, field: string): void {
  if (window === undefined) return;
  if (!HHMM.test(window.start) || !HHMM.test(window.end)) invalid("visitorTime", `${field} times must be HH:MM.`);
  if (window.start >= window.end) invalid("visitorTime", `${field} must start before it ends.`);
}

function assertViewing(viewing: ViewingTiming | undefined): void {
  if (viewing === undefined) return;
  if (viewing.activeWindows.length === 0 || viewing.activeWindows.length > MAX_WINDOWS) {
    invalid("visitorViewing", `visitGuide.viewing needs 1 to ${MAX_WINDOWS} active windows.`);
  }
  viewing.activeWindows.forEach((window, index) => assertWindow(window, `visitGuide.viewing.activeWindows[${index}]`));
  const sorted = [...viewing.activeWindows].sort((a, b) => a.start.localeCompare(b.start));
  sorted.slice(1).forEach((window, index) => {
    if (window.start < sorted[index]!.end) invalid("visitorViewing", "visitGuide.viewing.activeWindows overlap.");
  });
  assertWindow(viewing.napWindow, "visitGuide.viewing.napWindow");
}

function assertPhotoSpots(spots: PhotoSpot[] | undefined): void {
  if (spots === undefined) return;
  if (spots.length > MAX_SPOTS) invalid("visitorPhotoSpots", `visitGuide.photoSpots holds at most ${MAX_SPOTS}.`);
  spots.forEach((spot, index) => {
    if (spot.name === undefined) invalid("visitorTextEmpty", `visitGuide.photoSpots[${index}] needs a name.`);
    assertText(spot.name, `visitGuide.photoSpots[${index}].name`);
    assertWindow(spot.window, `visitGuide.photoSpots[${index}].window`);
  });
}

const CLOSED_DAY = /^(20\d\d-)?(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MONTH_DAY = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const MAX_SEASONS = 6;
const MAX_ROUTES = 6;

function assertHours(hours: VisitHours | undefined): void {
  if (hours === undefined) return;
  if (hours.seasons.length === 0 || hours.seasons.length > MAX_SEASONS) {
    invalid("visitorHours", `visitGuide.hours needs 1 to ${MAX_SEASONS} seasons.`);
  }
  hours.seasons.forEach((season, index) => {
    const field = `visitGuide.hours.seasons[${index}]`;
    if (!MONTH_DAY.test(season.from) || !MONTH_DAY.test(season.to)) invalid("visitorHours", `${field} days must be MM-DD.`);
    const times = [season.open, season.afternoonFrom, season.lastEntry, season.close].filter((time): time is string => time !== undefined);
    if (!times.every((time) => HHMM.test(time))) invalid("visitorTime", `${field} times must be HH:MM.`);
    if (times.some((time, at) => at > 0 && time <= times[at - 1]!)) invalid("visitorTime", `${field} times must follow one another.`);
  });
  if (hours.closedOn?.some((day) => !CLOSED_DAY.test(day))) invalid("visitorHours", "visitGuide.hours.closedOn days must be MM-DD or YYYY-MM-DD.");
  const { restWeekday } = hours;
  if (restWeekday !== undefined && !(Number.isInteger(restWeekday) && restWeekday >= 1 && restWeekday <= 7)) {
    invalid("visitorHours", "visitGuide.hours.restWeekday must be 1 to 7.");
  }
}

function assertRoutes(routes: VisitRoute[] | undefined): void {
  if (routes === undefined) return;
  if (routes.length > MAX_ROUTES) invalid("visitorRoutes", `visitGuide.routes holds at most ${MAX_ROUTES}.`);
  routes.forEach((route, index) => {
    const field = `visitGuide.routes[${index}]`;
    if (route.to === undefined || route.stops.length < 2) invalid("visitorRoutes", `${field} needs a name and two stops.`);
    assertText(route.to, `${field}.to`);
    route.stops.forEach((stop, at) => {
      if (stop.name === undefined) invalid("visitorTextEmpty", `${field}.stops[${at}] needs a name.`);
      assertText(stop.name, `${field}.stops[${at}].name`);
      assertText(stop.onward, `${field}.stops[${at}].onward`);
      if (stop.by !== undefined && !ROUTE_MODES.includes(stop.by)) invalid("visitorRoutes", `${field}.stops[${at}].by is unknown.`);
    });
  });
}

function assertTaxis(taxis: TaxiEstimate[] | undefined): void {
  taxis?.forEach((taxi, index) => {
    const field = `visitGuide.taxis[${index}]`;
    if (taxi.from === undefined) invalid("visitorTextEmpty", `${field} needs a start.`);
    assertText(taxi.from, `${field}.from`);
    const [least, most] = taxi.minutes;
    if (!(taxi.yuan > 0 && least > 0 && most >= least)) invalid("visitorTaxi", `${field} needs a price and minutes.`);
  });
}

export function assertInstitutionProfile(profile: InstitutionProfile | undefined): void {
  if (profile === undefined) return;
  if (!INSTITUTION_KINDS.includes(profile.kind)) invalid("institutionKind", "The institution kind is not supported.");
  assertText(profile.summary, "profile.summary");
  assertHttpsUrl(profile.websiteUrl, "profile.websiteUrl");
  assertHttpsUrl(profile.liveCamUrl, "profile.liveCamUrl");
  assertSourced(profile.verifiedOn, profile.sourceUrls, "profile");
}

export function assertFacilityVisitGuide(guide: FacilityVisitGuide | undefined): void {
  if (guide === undefined) return;
  assertText(guide.address, "visitGuide.address");
  assertText(guide.openingHours, "visitGuide.openingHours");
  assertText(guide.admission, "visitGuide.admission");
  assertText(guide.pandaArea, "visitGuide.pandaArea");
  guide.tips.forEach((tip, index) => {
    if (!VISIT_TIP_TOPICS.includes(tip.topic)) invalid("visitTipTopic", `visitGuide.tips[${index}] has an unknown topic.`);
    if (tip.text === undefined) invalid("visitorTextEmpty", `visitGuide.tips[${index}] needs text.`);
    assertText(tip.text, `visitGuide.tips[${index}].text`);
  });
  assertViewing(guide.viewing);
  assertPhotoSpots(guide.photoSpots);
  assertHours(guide.hours);
  assertRoutes(guide.routes);
  assertTaxis(guide.taxis);
  assertSourced(guide.verifiedOn, guide.sourceUrls, "visitGuide");
}
