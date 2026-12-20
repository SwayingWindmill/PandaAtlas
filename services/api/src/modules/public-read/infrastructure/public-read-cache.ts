// Public reads are identical for every caller until a delivery change. Results live
// in isolate memory keyed by generation. Local writes and the purge cycle bump the
// PoP-local Cache API generation, while optional DB generation revalidation covers
// isolates in other PoPs (for example, scheduled() running outside remote-NRT).

const GENERATION_URL = "https://public-read.internal/generation";
const DEFAULT_MAX_ENTRIES = 512;
const DEFAULT_MAX_KEY_LENGTH = 256;
export const DEFAULT_GENERATION_TTL_MS = 15_000;

export interface PublicReadCacheOptions {
  maxEntries?: number;
  maxKeyLength?: number;
  loadGeneration?: () => Promise<string>;
  generationTtlMs?: number;
  now?: () => number;
}

function normalizeLimit(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.floor(value));
}

interface SharedCache {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

interface Cached<T> {
  value: T;
}

let localGeneration = "0";

function sharedCache(): SharedCache | undefined {
  const caches = (globalThis as { caches?: { default?: SharedCache } }).caches;
  return caches?.default;
}

function generationRequest(): Request {
  return new Request(GENERATION_URL);
}

async function readSharedGeneration(): Promise<string> {
  const cache = sharedCache();
  if (cache === undefined) return localGeneration;
  try {
    const hit = await cache.match(generationRequest());
    if (hit == null) return "0";
    return await hit.text();
  } catch {
    return localGeneration;
  }
}

async function bumpSharedGeneration(): Promise<string> {
  const next = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const cache = sharedCache();
  if (cache !== undefined) {
    try {
      await cache.put(
        generationRequest(),
        new Response(next, { headers: { "Cache-Control": "public, max-age=31536000" } }),
      );
      return next;
    } catch {
      // The Cache API is unavailable outside a Worker request. The local
      // generation still drops this process's memory on the next read.
    }
  }
  localGeneration = next;
  return next;
}

export class PublicReadCache {
  public readonly maxEntries: number;
  public readonly maxKeyLength: number;
  private readonly loadGeneration: (() => Promise<string>) | undefined;
  private readonly generationTtlMs: number;
  private readonly now: () => number;
  private generation = "0";
  private sharedGeneration = "0";
  private remoteGeneration: string | undefined;
  private remoteCheckedAt = -Infinity;
  private remoteLoad: Promise<string> | undefined;
  private invalidateEpoch = 0;
  private readonly values = new Map<string, Cached<unknown>>();
  private readonly loads = new Map<string, Promise<unknown>>();

  public constructor(options: PublicReadCacheOptions = {}) {
    this.maxEntries = normalizeLimit(options.maxEntries, DEFAULT_MAX_ENTRIES);
    this.maxKeyLength = normalizeLimit(options.maxKeyLength, DEFAULT_MAX_KEY_LENGTH);
    this.loadGeneration = options.loadGeneration;
    this.generationTtlMs = normalizeLimit(options.generationTtlMs, DEFAULT_GENERATION_TTL_MS);
    this.now = options.now ?? (() => Date.now());
  }

  public get size(): number {
    return this.values.size;
  }

  public async remember<T>(
    key: string,
    load: () => Promise<T>,
    retain: (value: T) => boolean = () => true,
  ): Promise<T> {
    if (key.length > this.maxKeyLength) return load();
    const generation = await this.currentGeneration();
    const scoped = `${generation}\n${key}`;
    const existing = this.values.get(scoped) as Cached<T> | undefined;
    if (existing !== undefined) {
      this.values.delete(scoped);
      this.values.set(scoped, existing);
      return existing.value;
    }
    const pending = this.loads.get(scoped) as Promise<T> | undefined;
    if (pending) return pending;
    const promise = load()
      .then((value) => {
        // A missing release is not retained: the next request must see a
        // release that was published after this read, before the purge runs.
        if (this.generation === generation && retain(value)) this.setCached(scoped, value);
        return value;
      })
      .finally(() => {
        if (this.loads.get(scoped) === promise) this.loads.delete(scoped);
      });
    this.loads.set(scoped, promise);
    return promise;
  }

  // Bump the shared generation before the Web edge cache is purged. A render that
  // follows the purge then reloads from Postgres instead of refilling the edge
  // with the previous release.
  public async invalidate(): Promise<void> {
    const epoch = (this.invalidateEpoch += 1);
    this.remoteGeneration = undefined;
    this.remoteCheckedAt = -Infinity;
    this.remoteLoad = undefined;
    if (this.loadGeneration !== undefined) {
      this.generation = `invalidated:${epoch}`;
    }
    this.values.clear();
    this.loads.clear();

    const nextShared = await bumpSharedGeneration();
    if (this.invalidateEpoch !== epoch) return;
    this.sharedGeneration = nextShared;
    this.generation =
      this.loadGeneration === undefined ? nextShared : `${nextShared}:invalidated:${epoch}`;
    this.values.clear();
    this.loads.clear();
  }

  private setCached(scoped: string, value: unknown): void {
    if (this.maxEntries <= 0) return;
    if (this.values.has(scoped)) {
      this.values.delete(scoped);
    } else {
      while (this.values.size >= this.maxEntries) {
        const oldest = this.values.keys().next().value;
        if (oldest === undefined) break;
        this.values.delete(oldest);
      }
    }
    this.values.set(scoped, { value });
  }

  private async currentGeneration(): Promise<string> {
    if (this.loadGeneration === undefined) {
      const shared = await readSharedGeneration();
      if (shared !== this.generation) {
        this.generation = shared;
        this.sharedGeneration = shared;
        this.values.clear();
        this.loads.clear();
      }
      return this.generation;
    }

    for (;;) {
      const shared = await readSharedGeneration();
      if (
        shared === this.sharedGeneration &&
        this.remoteGeneration !== undefined &&
        this.generationTtlMs > 0 &&
        this.now() - this.remoteCheckedAt < this.generationTtlMs
      ) {
        return this.generation;
      }

      const epochBefore = this.invalidateEpoch;
      const remote = await this.readRemoteGeneration();
      const currentShared = await readSharedGeneration();
      if (this.invalidateEpoch !== epochBefore) continue;

      const combined = `${currentShared}:${remote}`;
      this.sharedGeneration = currentShared;
      this.remoteGeneration = remote;
      if (combined !== this.generation) {
        this.generation = combined;
        this.values.clear();
        this.loads.clear();
      }
      return this.generation;
    }
  }

  private readRemoteGeneration(): Promise<string> {
    if (this.remoteLoad !== undefined) return this.remoteLoad;
    const loader = this.loadGeneration;
    if (loader === undefined) return Promise.resolve("");
    const startedEpoch = this.invalidateEpoch;
    // Stamp when the read begins so a slow DB round trip cannot stretch past settleWindowMs.
    const startedAt = this.now();
    const promise = loader()
      .then((value) => {
        if (this.invalidateEpoch === startedEpoch) {
          this.remoteCheckedAt = startedAt;
        }
        return value;
      })
      .finally(() => {
        if (this.remoteLoad === promise) this.remoteLoad = undefined;
      });
    this.remoteLoad = promise;
    return promise;
  }
}
