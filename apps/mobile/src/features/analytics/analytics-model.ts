// Product events: what may be recorded, the offline queue, and how a send's result changes it.
// The API keeps the same allow-list (services/api/src/modules/analytics/application/analytics-events.ts) and drops
// any event outside it, so a name or key added here must be added there first.

export interface AnalyticsEvents {
  app_open: Record<never, never>;
  onboarding_complete: Record<never, never>;
  panda_view: { slug: string; source: string };
  panda_follow: { slug: string };
  institution_view: { slug: string };
  checkin: { place: string };
  share: { kind: ShareKind; slug?: string };
  sign_in_success: { method: "email" | "phone" | "apple" };
  notification_open: { category: string };
  guess_answer: { correct: boolean };
}

export type AnalyticsEventName = keyof AnalyticsEvents;

export type ShareKind =
  | "panda_card"
  | "panda_link"
  | "panda_link_copy"
  | "panda_photo"
  | "institution"
  | "book"
  | "daily_panda"
  | "year_review"
  | "visit_ticket";

export type AnalyticsConsent = "granted" | "declined";
/** The stored answer; `unanswered` shows the first-launch sheet. */
export type ConsentState = AnalyticsConsent | "unanswered";

export interface QueuedEvent {
  id: string;
  name: AnalyticsEventName;
  occurredAt: string;
  properties: Record<string, string | boolean>;
}

export const QUEUE_CAP = 500;
export const BATCH_SIZE = 50;

const TOKEN = /^[a-z0-9][a-z0-9_.:-]{0,79}$/;

export function parseConsent(stored: string | null): ConsentState {
  return stored === "granted" || stored === "declined" ? stored : "unanswered";
}

/** The properties as the API accepts them, or null when one is not a lowercase token or a boolean. */
export function cleanProperties(properties: object): Record<string, string | boolean> | null {
  const clean: Record<string, string | boolean> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (value === undefined) continue;
    if (typeof value === "boolean" || (typeof value === "string" && TOKEN.test(value))) clean[key] = value;
    else return null;
  }
  return clean;
}

/** Appends one event; past the cap the oldest go first. */
export function enqueue(queue: readonly QueuedEvent[], event: QueuedEvent, cap = QUEUE_CAP): QueuedEvent[] {
  const next = [...queue, event];
  return next.length > cap ? next.slice(next.length - cap) : next;
}

export type SendOutcome = "done" | "retry";

/**
 * What a send's HTTP status means for its batch: 2xx is stored, any other 4xx would fail the same way again, so
 * both drop it. A network failure (null), 429 and 5xx keep it for the next flush.
 */
export function sendOutcome(status: number | null): SendOutcome {
  if (status === null || status === 429 || status >= 500) return "retry";
  return "done";
}

export function withoutSent(queue: readonly QueuedEvent[], sent: readonly QueuedEvent[]): QueuedEvent[] {
  const ids = new Set(sent.map((event) => event.id));
  return queue.filter((event) => !ids.has(event.id));
}

function isQueuedEvent(value: unknown): value is QueuedEvent {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<QueuedEvent>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    typeof candidate.occurredAt === "string" &&
    typeof candidate.properties === "object" &&
    candidate.properties !== null
  );
}

export function parseQueue(raw: string | null): QueuedEvent[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isQueuedEvent).slice(-QUEUE_CAP) : [];
  } catch {
    return [];
  }
}

const PANDA_PATH = /^\/pandas\/(?<slug>[^/]+)$/;
const INSTITUTION_PATH = /^\/institutions\/(?<slug>[^/]+)$/;

/** The view a route change records: a panda's or a venue's own page, not its sub-pages. */
export function viewFromPath(
  pathname: string,
  previous: string | null,
): { name: "panda_view"; slug: string; source: string } | { name: "institution_view"; slug: string } | null {
  const panda = PANDA_PATH.exec(pathname)?.groups?.slug;
  if (panda !== undefined) {
    // Back from 照片, 家族 or 分享 to the same panda is the same visit.
    if (previous?.startsWith(`/pandas/${panda}/`)) return null;
    return { name: "panda_view", slug: decodeURIComponent(panda), source: viewSource(previous) };
  }
  const institution = INSTITUTION_PATH.exec(pathname)?.groups?.slug;
  if (institution !== undefined) {
    if (previous?.startsWith(`/institutions/${institution}/`)) return null;
    return { name: "institution_view", slug: decodeURIComponent(institution) };
  }
  return null;
}

/** Where a page was opened from: the first segment of the route before it, `today` for 首页, `link` for none. */
export function viewSource(previous: string | null): string {
  if (previous === null) return "link";
  const segment = previous.split("/").find((part) => part !== "");
  if (segment === undefined) return "today";
  return TOKEN.test(segment) ? segment : "other";
}
