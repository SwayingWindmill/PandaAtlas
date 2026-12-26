// What the 科普 screens show. Draft entries are part of the working file and of the
// database document; a production build asks for published entries only.

export type LearningStatus = "draft" | "published";

export interface LearningText {
  zh: string;
  en?: string;
}

export interface LearningSource {
  title: LearningText;
  url: string | null;
  citedOn: string | null;
}

export interface LearningTerm {
  slug: string;
  status: LearningStatus;
  term: LearningText;
  definition: LearningText;
  relatedSlugs: string[];
  sources: LearningSource[];
}

export type FaceTipKey = "shape" | "leftRight" | "eyePatches" | "ears";

export interface LearningFaceTip {
  key: FaceTipKey;
  label: LearningText;
  body: LearningText;
}

export interface LearningFaceGuide {
  slug: string;
  status: LearningStatus;
  pandaSlug: string;
  title: LearningText;
  tips: LearningFaceTip[];
  sources: LearningSource[];
}

export interface LearningChallenge {
  slug: string;
  status: LearningStatus;
  answerPandaSlug: string;
  decoyPandaSlugs: string[];
  prompt: LearningText;
  tip: LearningText;
  sources: LearningSource[];
}

export interface LearningParagraph {
  text: LearningText;
  refs: string[];
}

export interface LearningArticleSection {
  heading: LearningText;
  paragraphs: LearningParagraph[];
}

export interface LearningFact {
  text: LearningText;
  refs: string[];
}

export interface LearningArticleImage {
  role: "hero" | "inline" | "compare";
  type: "existing" | "wanted";
  pandaSlug: string | null;
  asset?: string;
  sourcePage?: string;
  credit?: string;
  rights?: string;
  shot?: LearningText;
  caption: LearningText;
  captionRefs: string[];
}

export interface LearningArticleReference {
  id: string;
  title: string;
  publisher: string;
  url: string | null;
  citedOn: string | null;
}

export interface LearningArticle {
  slug: string;
  status: LearningStatus;
  category: string;
  title: LearningText;
  dek: LearningText;
  pullQuote: LearningText & { drawnFromBody?: boolean };
  body: { sections: LearningArticleSection[] };
  keyFacts: LearningFact[];
  images: LearningArticleImage[];
  references: LearningArticleReference[];
  relatedArticles: string[];
  stats: { bodyChars: number; bodyCjkChars: number; sectionCount: number; referenceCount: number };
  glossaryTerms: { slug: string; label: string; inLearningJson: boolean }[];
}

export function articleHero(article: { images: LearningArticleImage[] }): LearningArticleImage | undefined {
  return article.images.find((image) => image.role === "hero" && image.type === "existing" && image.asset);
}

export interface LearningDocument {
  version: string;
  articles: LearningArticle[];
  terms: LearningTerm[];
  faceGuides: LearningFaceGuide[];
  challenges: LearningChallenge[];
}

export type CatalogArticle = Omit<LearningArticle, "status">;
export type CatalogTerm = Omit<LearningTerm, "status">;
export type CatalogFaceGuide = Omit<LearningFaceGuide, "status">;
export type CatalogChallenge = Omit<LearningChallenge, "status">;

export interface LearningCatalog {
  version: string;
  articles: CatalogArticle[];
  terms: CatalogTerm[];
  faceGuides: CatalogFaceGuide[];
  challenges: CatalogChallenge[];
}

export class CatalogUnavailable extends Error {}

/**
 * Text for the requested language, then the other language.
 * The app has no locale switch and asks for Chinese. A blank or missing English string is the
 * same as no translation, so a Chinese-only item stays visible instead of an empty line.
 */
export function learningText(value: LearningText | undefined, locale: "zh" | "en" = "zh"): string {
  const zh = value?.zh?.trim() ?? "";
  const en = value?.en?.trim() ?? "";
  if (locale === "en") return en || zh;
  return zh || en;
}

export function entryBySlug<T extends { slug: string }>(entries: readonly T[], slug: string): T | undefined {
  return entries.find((entry) => entry.slug === slug);
}

function withoutStatus<T extends { status: LearningStatus }>(entry: T): Omit<T, "status"> {
  const { status: _status, ...rest } = entry;
  return rest;
}

function visible<T extends { slug: string; status: LearningStatus }>(entries: readonly T[], includeDrafts: boolean): Omit<T, "status">[] {
  return entries.filter((entry) => includeDrafts || entry.status === "published").map(withoutStatus);
}

function mergeBySlug<T extends { slug: string }>(bundled: readonly T[], remote: readonly T[]): T[] {
  const remoteBySlug = new Map(remote.map((entry) => [entry.slug, entry]));
  const seen = new Set<string>();
  const merged = bundled.map((entry) => {
    seen.add(entry.slug);
    return remoteBySlug.get(entry.slug) ?? entry;
  });
  for (const entry of remote) {
    if (!seen.has(entry.slug)) merged.push(entry);
  }
  return merged;
}

/**
 * Production passes includeDrafts false and ignores the working file.
 * A development build shows the file's drafts, and a published API entry replaces the same slug.
 */
export function assembleCatalog(
  remote: LearningCatalog | null,
  bundled: LearningDocument | null,
  includeDrafts: boolean,
): LearningCatalog {
  if (!includeDrafts) {
    if (remote === null) throw new CatalogUnavailable("Learning catalog is unavailable");
    return remote;
  }
  const draftArticles = bundled ? visible(bundled.articles, true) : [];
  const draftTerms = bundled ? visible(bundled.terms, true) : [];
  const draftGuides = bundled ? visible(bundled.faceGuides, true) : [];
  const draftChallenges = bundled ? visible(bundled.challenges, true) : [];
  return {
    version: remote?.version || bundled?.version || "",
    articles: mergeBySlug(draftArticles, remote?.articles ?? []),
    terms: mergeBySlug(draftTerms, remote?.terms ?? []),
    faceGuides: mergeBySlug(draftGuides, remote?.faceGuides ?? []),
    challenges: mergeBySlug(draftChallenges, remote?.challenges ?? []),
  };
}
