// 熊猫近况: what happened to a panda lately, told in our own words and with the source it was read in.
// The catalog holds drafts too; the public list is published entries only, the latest first.

export interface PandaNewsCount {
  /** What is counted, as in 回国第 13 天. */
  label: string;
  /** The first day of the count. */
  since: string;
  /** How many days it takes at least, where that was announced. */
  days: number | null;
}

export interface PandaNewsPhoto {
  url: string;
  /** Who is in it. */
  pandaSlug: string;
  credit: string;
}

export interface PublicPandaNewsItem {
  id: string;
  /** Who it happened to; the first one stands for all. */
  pandaSlugs: string[];
  happenedOn: string;
  title: string;
  /** What happened, in one or two sentences that stay true once it is over. */
  line: string;
  /** The same in English, for the English website. */
  en?: { title: string; line: string };
  /** It goes on for a while. */
  ongoing: boolean;
  count: PandaNewsCount | null;
  photos: PandaNewsPhoto[];
  sourceUrl: string;
  sourcePublisher: string;
  publishedOn: string;
  updatedAt: string;
}

export interface PublicPandaNews {
  version: string;
  items: PublicPandaNewsItem[];
}

export interface PandaNewsCatalogRow {
  version: string;
  document: unknown;
}

export class PandaNewsCatalogError extends Error {}

export const EMPTY_PANDA_NEWS: PublicPandaNews = { version: "", items: [] };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const ITEM_KEYS = [
  "id",
  "status",
  "pandaSlugs",
  "happenedOn",
  "title",
  "line",
  "en",
  "ongoing",
  "count",
  "photos",
  "sourceUrl",
  "sourcePublisher",
  "publishedOn",
  "updatedAt",
];
const TITLE_MAX = 12;
const LINE_MAX = 40;
const LABEL_MAX = 6;
const EN_TITLE_MAX = 48;
const EN_LINE_MAX = 160;

function fail(message: string): never {
  throw new PandaNewsCatalogError(message);
}

function record(value: unknown, at: string, keys?: readonly string[]): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) fail(`${at} must be an object`);
  const extra = keys ? Object.keys(value).filter((key) => !keys.includes(key)) : [];
  if (extra.length) fail(`${at} has unknown keys: ${extra.join(", ")}`);
  return value as Record<string, unknown>;
}

function text(value: unknown, at: string, max = Infinity): string {
  if (typeof value !== "string" || value.trim() === "") fail(`${at} must be a non-empty string`);
  if ([...value].length > max) fail(`${at} must be ${max} characters or fewer`);
  return value;
}

function slug(value: unknown, at: string): string {
  if (typeof value !== "string" || !SLUG.test(value)) fail(`${at} must be a slug`);
  return value;
}

function day(value: unknown, at: string): string {
  if (typeof value !== "string" || !DAY.test(value) || Number.isNaN(Date.parse(value))) fail(`${at} must be a day`);
  return value;
}

function httpsUrl(value: unknown, at: string): string {
  const url = text(value, at);
  if (!URL.canParse(url) || new URL(url).protocol !== "https:") fail(`${at} must be an https URL`);
  return url;
}

function countOf(value: unknown, at: string): PandaNewsCount | null {
  if (value === null) return null;
  const count = record(value, at, ["label", "since", "days"]);
  const { days } = count;
  if (days !== null && (typeof days !== "number" || !Number.isInteger(days) || days < 2 || days > 60)) {
    fail(`${at}.days must be null or 2 to 60`);
  }
  return { label: text(count.label, `${at}.label`, LABEL_MAX), since: day(count.since, `${at}.since`), days };
}

function englishOf(value: unknown, at: string): { en?: { title: string; line: string } } {
  if (value === undefined) return {};
  const english = record(value, at, ["title", "line"]);
  return { en: { title: text(english.title, `${at}.title`, EN_TITLE_MAX), line: text(english.line, `${at}.line`, EN_LINE_MAX) } };
}

export function validatePandaNewsItem(value: unknown, at: string): PublicPandaNewsItem & { status: "draft" | "published" } {
  const item = record(value, at, ITEM_KEYS);
  if (item.status !== "draft" && item.status !== "published") fail(`${at}.status must be draft or published`);
  if (typeof item.ongoing !== "boolean") fail(`${at}.ongoing must be true or false`);
  if (!Array.isArray(item.pandaSlugs) || item.pandaSlugs.length === 0) fail(`${at}.pandaSlugs must name a panda`);
  if (!Array.isArray(item.photos)) fail(`${at}.photos must be a list`);
  if (typeof item.updatedAt !== "string" || !INSTANT.test(item.updatedAt) || Number.isNaN(Date.parse(item.updatedAt))) {
    fail(`${at}.updatedAt must be an ISO date-time with an offset`);
  }
  const pandaSlugs = item.pandaSlugs.map((entry, index) => slug(entry, `${at}.pandaSlugs[${index}]`));
  return {
    id: slug(item.id, `${at}.id`),
    status: item.status,
    pandaSlugs,
    happenedOn: day(item.happenedOn, `${at}.happenedOn`),
    title: text(item.title, `${at}.title`, TITLE_MAX),
    line: text(item.line, `${at}.line`, LINE_MAX),
    ...englishOf(item.en, `${at}.en`),
    ongoing: item.ongoing,
    count: countOf(item.count, `${at}.count`),
    photos: item.photos.map((entry, index) => {
      const here = `${at}.photos[${index}]`;
      const photo = record(entry, here, ["url", "pandaSlug", "credit"]);
      const shown = slug(photo.pandaSlug, `${here}.pandaSlug`);
      if (!pandaSlugs.includes(shown)) fail(`${here}.pandaSlug must be one of the pandas of the entry`);
      return { url: httpsUrl(photo.url, `${here}.url`), pandaSlug: shown, credit: text(photo.credit, `${here}.credit`) };
    }),
    sourceUrl: httpsUrl(item.sourceUrl, `${at}.sourceUrl`),
    sourcePublisher: text(item.sourcePublisher, `${at}.sourcePublisher`),
    publishedOn: day(item.publishedOn, `${at}.publishedOn`),
    updatedAt: item.updatedAt,
  };
}

export function publishedPandaNews(row: PandaNewsCatalogRow | null): PublicPandaNews {
  if (row === null) return EMPTY_PANDA_NEWS;
  const document = record(row.document, "document");
  if (document.version !== row.version) fail("document version does not match the catalog");
  if (!Array.isArray(document.items)) fail("items must be a list");
  const seen = new Set<string>();
  const items = document.items
    .map((value, index) => validatePandaNewsItem(value, `items[${index}]`))
    .filter((item) => {
      if (seen.has(item.id)) fail(`duplicate id ${item.id}`);
      seen.add(item.id);
      return item.status === "published";
    })
    .map((item): PublicPandaNewsItem => {
      const { status, ...rest } = item;
      void status;
      return rest;
    })
    .sort((a, b) => b.happenedOn.localeCompare(a.happenedOn) || a.id.localeCompare(b.id));
  return { version: row.version, items };
}
