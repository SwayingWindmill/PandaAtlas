import type { PublicLocale } from "@/lib/locales";

/** What the address of the panda index asks for. Without any of it the index opens on where pandas live. */
export interface PandaIndexQuery {
  view: "places" | "years" | "list";
  q: string;
  /** A place slug. */
  place: string | null;
  /** A year of birth, "2016". */
  born: string | null;
  status: "alive" | "deceased" | null;
  sex: "male" | "female" | null;
  page: number;
}

export type RawQuery = Record<string, string | string[] | undefined>;

export const EVERY_PANDA: PandaIndexQuery = { view: "list", q: "", place: null, born: null, status: null, sex: null, page: 1 };

export function parsePandaIndexQuery(raw: RawQuery): PandaIndexQuery {
  const read = (key: string) => {
    const value = raw[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
  };
  const oneOf = <T extends string>(value: string, allowed: readonly T[]) => allowed.find((item) => item === value) ?? null;
  const q = read("q").replace(/\s+/gu, " ").slice(0, 120);
  const place = /^[a-z0-9-]{1,120}$/u.test(read("place")) ? read("place") : null;
  const born = /^(?:19|20)\d\d$/u.test(read("born")) ? read("born") : null;
  const status = oneOf(read("status"), ["alive", "deceased"]);
  const sex = oneOf(read("sex"), ["male", "female"]);
  const page = /^[1-9]\d{0,3}$/u.test(read("page")) ? Number(read("page")) : 1;
  const narrowed = Boolean(q || place || born || status || sex || page > 1);
  const by = read("by");
  return { view: narrowed || by === "name" ? "list" : by === "year" ? "years" : "places", q, place, born, status, sex, page };
}

export function pandaIndexHref(locale: PublicLocale, query: Partial<PandaIndexQuery> = {}): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.place) params.set("place", query.place);
  if (query.born) params.set("born", query.born);
  if (query.status) params.set("status", query.status);
  if (query.sex) params.set("sex", query.sex);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  if (query.view === "years") params.set("by", "year");
  if (query.view === "list" && !params.size) params.set("by", "name");
  return `/${locale}/pandas${params.size ? `?${params}` : ""}`;
}
