export type PandaActivity = "eating" | "resting" | "playing";

const DAY_MS = 86_400_000;

// Every country in the atlas that hosts pandas sits in one time zone, except the United States.
const ZONE_BY_COUNTRY: Readonly<Record<string, string>> = {
  AT: "Europe/Vienna",
  AU: "Australia/Adelaide",
  BE: "Europe/Brussels",
  CN: "Asia/Shanghai",
  DE: "Europe/Berlin",
  DK: "Europe/Copenhagen",
  ES: "Europe/Madrid",
  FI: "Europe/Helsinki",
  FR: "Europe/Paris",
  GB: "Europe/London",
  HK: "Asia/Hong_Kong",
  ID: "Asia/Jakarta",
  JP: "Asia/Tokyo",
  KR: "Asia/Seoul",
  MO: "Asia/Macau",
  MX: "America/Mexico_City",
  MY: "Asia/Kuala_Lumpur",
  NL: "Europe/Amsterdam",
  QA: "Asia/Qatar",
  RU: "Europe/Moscow",
  SG: "Asia/Singapore",
  TH: "Asia/Bangkok",
  TW: "Asia/Taipei",
};

export function placeTimeZone(countryCode: string | null | undefined, longitude: number | null | undefined): string | null {
  if (!countryCode) return null;
  if (countryCode !== "US") return ZONE_BY_COUNTRY[countryCode] ?? null;
  if (typeof longitude !== "number") return null;
  if (longitude < -114) return "America/Los_Angeles";
  return longitude < -87 ? "America/Chicago" : "America/New_York";
}

const clocks = new Map<string, Intl.DateTimeFormat>();

/** Making one takes a phone longer than reading it, and the map reads forty at once. */
function clockOf(timeZone: string): Intl.DateTimeFormat {
  const known = clocks.get(timeZone);
  if (known) return known;
  const clock = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  clocks.set(timeZone, clock);
  return clock;
}

function localParts(now: Date, timeZone: string) {
  const parts = clockOf(timeZone).formatToParts(now);
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "00";
  return { year: Number(read("year")), month: Number(read("month")), day: Number(read("day")), hour: read("hour"), minute: read("minute") };
}

export function localTime(now: Date, timeZone: string): string {
  const { hour, minute } = localParts(now, timeZone);
  return `${hour}:${minute}`;
}

/** Minutes ahead of UTC in the given zone at that moment. */
export function zoneOffset(now: Date, timeZone: string): number {
  const { year, month, day, hour, minute } = localParts(now, timeZone);
  return Math.round((Date.UTC(year, month - 1, day, Number(hour), Number(minute)) - Math.floor(now.getTime() / 60_000) * 60_000) / 60_000);
}

const RAD = Math.PI / 180;

/** The place where the sun stands overhead. Low-precision solar position of the Astronomical Almanac, good to a minute or two. */
export function sunAt(now: Date): { latitude: number; longitude: number } {
  const days = now.getTime() / DAY_MS - 10957.5;
  const anomaly = (357.529 + 0.98560028 * days) * RAD;
  const sun = (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = 23.439 * RAD;
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(sun), Math.cos(sun));
  return { latitude: Math.asin(Math.sin(tilt) * Math.sin(sun)) / RAD, longitude: ascension / RAD - (280.46062 + 360.98564737 * days) };
}

/** Degrees of the sun above the horizon of a place, with the sun overhead at `sun`. */
export function sunHeight(sun: { latitude: number; longitude: number }, { latitude, longitude }: { latitude: number; longitude: number }): number {
  return Math.asin(Math.sin(latitude * RAD) * Math.sin(sun.latitude * RAD)
    + Math.cos(latitude * RAD) * Math.cos(sun.latitude * RAD) * Math.cos((longitude - sun.longitude) * RAD)) / RAD;
}

/** Whether the sun is down there. */
export function isDark(now: Date, place: { latitude: number; longitude: number }): boolean {
  // The upper edge of the sun, with the bending of its light, sets at 0.833 degrees below the horizon.
  return sunHeight(sunAt(now), place) < -0.833;
}

/** Today's date in the given zone, as UTC midnight, so two such days subtract to whole days. */
export function localDay(now: Date, timeZone: string): number {
  const { year, month, day } = localParts(now, timeZone);
  return Date.UTC(year, month - 1, day);
}

/** Today's date where the visitor is. */
export function visitorDay(now: Date): number {
  return localDay(now, Intl.DateTimeFormat().resolvedOptions().timeZone);
}

/**
 * What a giant panda is most likely doing at this local hour. The daily rhythm is WWF China's account of
 * wild pandas (2008): two long feeding bouts, 02:00-07:00 and 14:30-21:00, with rest in between.
 */
export function likelyActivity(time: string): PandaActivity {
  const hour = Number(time.slice(0, 2)) + Number(time.slice(3)) / 60;
  if (hour >= 10.5 && hour < 11) return "playing";
  const feeding = (hour >= 2 && hour < 7) || (hour >= 11 && hour < 12) || (hour >= 14.5 && hour < 21);
  return feeding ? "eating" : "resting";
}

/** A birth date is only counted from when the day itself is known. */
export function fullDate(value: string | null | undefined): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

/** The day of birth is day 1. */
export function dayOfLife(birthDate: string, today: number): number {
  return Math.round((today - Date.parse(`${birthDate}T00:00:00Z`)) / DAY_MS) + 1;
}

/** A panda born on 29 February has its day on the 28th in other years. */
function birthdayIn(birthDate: string, year: number): number {
  const month = Number(birthDate.slice(5, 7)) - 1;
  return Date.UTC(year, month, Math.min(Number(birthDate.slice(8, 10)), new Date(Date.UTC(year, month + 1, 0)).getUTCDate()));
}

export function daysUntilBirthday(birthDate: string, today: number): number {
  const year = new Date(today).getUTCFullYear();
  const next = birthdayIn(birthDate, year) >= today ? birthdayIn(birthDate, year) : birthdayIn(birthDate, year + 1);
  return Math.round((next - today) / DAY_MS);
}

/** Full years lived by that day. */
export function yearsOld(birthDate: string, day: number): number {
  const year = new Date(day).getUTCFullYear();
  return year - Number(birthDate.slice(0, 4)) - (birthdayIn(birthDate, year) > day ? 1 : 0);
}
