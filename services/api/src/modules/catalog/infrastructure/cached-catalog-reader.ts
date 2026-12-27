import { publishedComparisons, type PublicComparisons } from "../application/comparison-catalog.js";
import { publishedCatalog, type PublicLearningCatalog } from "../application/learning-catalog.js";
import { publishedOverseasStatus, type PublicOverseasStatus } from "../application/overseas-status-catalog.js";
import { publishedPandaNews, type PublicPandaNews } from "../application/panda-news-catalog.js";
import { publishedVenueNews, type PublicVenueNews } from "../application/venue-news-catalog.js";
import type { JsonCatalogRow, JsonCatalogTable } from "./postgres-json-catalog.store.js";

export const DEFAULT_CATALOG_CACHE_TTL_MS = 60_000;

export interface JsonCatalogStore {
  current(table: JsonCatalogTable): Promise<JsonCatalogRow | null>;
}

export interface CachedCatalogReaderOptions {
  ttlMs?: number;
  now?: () => number;
}

interface CacheEntry {
  value: unknown;
  expiresAt: number;
}

// Catalog documents change only via out-of-band batch jobs. Caching validated
// published projections in isolate memory for a short TTL avoids per-request
// Hyperdrive connections and synchronous full-document validation.
export class CachedCatalogReader {
  private readonly ttlMs: number;
  private readonly now: () => number;
  private readonly entries = new Map<JsonCatalogTable, CacheEntry>();
  private readonly inFlight = new Map<JsonCatalogTable, Promise<unknown>>();
  private epoch = 0;

  public constructor(
    private readonly store: JsonCatalogStore,
    options: CachedCatalogReaderOptions = {},
  ) {
    this.ttlMs = options.ttlMs ?? DEFAULT_CATALOG_CACHE_TTL_MS;
    this.now = options.now ?? (() => Date.now());
  }

  public learning(): Promise<PublicLearningCatalog> {
    return this.load("learning.catalog", publishedCatalog);
  }

  public comparisons(): Promise<PublicComparisons> {
    return this.load("place.comparison_catalog", publishedComparisons);
  }

  public overseasStatus(): Promise<PublicOverseasStatus> {
    return this.load("place.overseas_status_catalog", publishedOverseasStatus);
  }

  public venueNews(): Promise<PublicVenueNews> {
    return this.load("place.venue_news_catalog", (row) => publishedVenueNews(row));
  }

  public pandaNews(): Promise<PublicPandaNews> {
    return this.load("panda.news_catalog", publishedPandaNews);
  }

  public invalidate(): void {
    this.epoch += 1;
    this.entries.clear();
    this.inFlight.clear();
  }

  private load<T>(table: JsonCatalogTable, validate: (row: JsonCatalogRow | null) => T): Promise<T> {
    const cached = this.entries.get(table);
    if (cached !== undefined) {
      if (this.now() < cached.expiresAt) {
        return Promise.resolve(cached.value as T);
      }
      this.entries.delete(table);
    }

    const pending = this.inFlight.get(table);
    if (pending !== undefined) {
      return pending as Promise<T>;
    }

    const loadEpoch = this.epoch;
    const run = async (): Promise<T> => {
      const row = await this.store.current(table);
      const value = validate(row);
      // Do not cache missing rows so newly seeded catalogs appear immediately,
      // and ignore loads that started before an invalidate() call.
      if (row !== null && this.epoch === loadEpoch && this.ttlMs > 0) {
        this.entries.set(table, { value, expiresAt: this.now() + this.ttlMs });
      }
      return value;
    };

    const promise = run().finally(() => {
      if (this.inFlight.get(table) === promise) {
        this.inFlight.delete(table);
      }
    });
    this.inFlight.set(table, promise);
    return promise;
  }
}
