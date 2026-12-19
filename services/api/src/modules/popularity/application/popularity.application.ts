import type { EngagementFollowCountPort } from "../../engagement/application/engagement-follow-count.port.js";
import type { PublicReadPort } from "../../public-read/application/public-read.application.js";
import { POPULAR_WINDOW_DAYS, type PopularPanda, rankPopular } from "./popular-pandas.js";

export const DEFAULT_POPULAR_CACHE_TTL_MS = 60_000;

export interface PopularPandas {
  windowDays: number;
  items: PopularPanda[];
}

interface CachedPopularPandas {
  value: PopularPandas;
  expiresAt: number;
}

export class PopularityApplication {
  private cached: CachedPopularPandas | undefined;
  private inFlight: Promise<PopularPandas> | undefined;

  public constructor(
    private readonly followCounts: EngagementFollowCountPort,
    private readonly publicRead: PublicReadPort,
    private readonly now: () => Date = () => new Date(),
    private readonly ttlMs: number = DEFAULT_POPULAR_CACHE_TTL_MS,
  ) {}

  /** Empty, not an error, when no release is published: the 找熊猫 block then stays hidden. */
  public popular(): Promise<PopularPandas> {
    if (this.cached !== undefined) {
      if (this.now().getTime() < this.cached.expiresAt) {
        return Promise.resolve(this.cached.value);
      }
      this.cached = undefined;
    }

    if (this.inFlight !== undefined) {
      return this.inFlight;
    }

    const promise = this.loadPopular().finally(() => {
      if (this.inFlight === promise) {
        this.inFlight = undefined;
      }
    });
    this.inFlight = promise;
    return promise;
  }

  private async loadPopular(): Promise<PopularPandas> {
    const pandas = await this.publicRead.listPandas();
    if (pandas.kind !== "ok") return { windowDays: POPULAR_WINDOW_DAYS, items: [] };
    const since = new Date(this.now().getTime() - POPULAR_WINDOW_DAYS * 86_400_000);
    const counts = await this.followCounts.followCounts(since);
    const published = new Map(pandas.value.items.map((panda) => [panda.pandaId, panda.canonicalSlug]));
    const value: PopularPandas = { windowDays: POPULAR_WINDOW_DAYS, items: rankPopular(counts, published) };
    if (this.ttlMs > 0) {
      this.cached = { value, expiresAt: this.now().getTime() + this.ttlMs };
    }
    return value;
  }
}
