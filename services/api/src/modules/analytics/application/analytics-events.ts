export type AnalyticsProperty = string | boolean;

type PropertyKind = "token" | "boolean";

// Each event's allowed property keys. Values are ids, slugs or enum words: a token cannot hold
// spaces or CJK text, so no free text or location can reach the table.
export const ANALYTICS_EVENTS = {
  app_open: {},
  onboarding_complete: {},
  panda_view: { slug: "token", source: "token" },
  panda_follow: { slug: "token" },
  institution_view: { slug: "token" },
  checkin: { place: "token" },
  share: { kind: "token", slug: "token" },
  sign_in_success: { method: "token" },
  notification_open: { category: "token" },
  guess_answer: { correct: "boolean" },
} as const satisfies Record<string, Record<string, PropertyKind>>;

export type AnalyticsEventName = keyof typeof ANALYTICS_EVENTS;

const TOKEN = /^[a-z0-9][a-z0-9_.:-]{0,79}$/;
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_SKEW_MS = 24 * 60 * 60 * 1000;

export interface IncomingAnalyticsEvent {
  id: string;
  name: string;
  occurredAt: string;
  properties?: Record<string, unknown>;
}

export interface AcceptedAnalyticsEvent {
  id: string;
  name: AnalyticsEventName;
  occurredAt: Date;
  properties: Record<string, AnalyticsProperty>;
}

function isEventName(name: string): name is AnalyticsEventName {
  return Object.hasOwn(ANALYTICS_EVENTS, name);
}

/** The event as it may be stored, or null when its name, time or any property is not allowed. */
export function acceptAnalyticsEvent(event: IncomingAnalyticsEvent, now: Date): AcceptedAnalyticsEvent | null {
  if (!isEventName(event.name)) return null;
  const occurredAt = new Date(event.occurredAt);
  const age = now.getTime() - occurredAt.getTime();
  if (Number.isNaN(age) || age > MAX_AGE_MS || age < -MAX_SKEW_MS) return null;

  const allowed: Record<string, PropertyKind> = ANALYTICS_EVENTS[event.name];
  const properties: Record<string, AnalyticsProperty> = {};
  for (const [key, value] of Object.entries(event.properties ?? {})) {
    const kind = allowed[key];
    if (kind === "token" && typeof value === "string" && TOKEN.test(value)) properties[key] = value;
    else if (kind === "boolean" && typeof value === "boolean") properties[key] = value;
    else return null;
  }
  return { id: event.id, name: event.name, occurredAt, properties };
}
