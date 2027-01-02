const LOOK_AGAIN_MS = 25;
const DEFAULT_GIVE_UP_MS = 2_000;

interface RunningLoad {
  startedAt: number;
  outcome?: { value: unknown } | { error: unknown };
}

// Lets requests that want the same thing at the same time use one load.
//
// In a Worker a promise belongs to the request that created it, and never settles once that request
// has ended, so no request may wait for another one's promise (the outage of 2027-01-02). Here the
// others look for the outcome, which is plain data, on their own timers. When it does not come, one
// of them starts a second load, and the first load to end answers everybody.
export class RequestSafeLoads {
  private readonly running = new Map<string, RunningLoad>();

  public constructor(private readonly giveUpMs = DEFAULT_GIVE_UP_MS) {}

  public async run<T>(key: string, load: () => Promise<T>): Promise<T> {
    for (;;) {
      const other = this.running.get(key);
      if (other === undefined || Date.now() - other.startedAt >= this.giveUpMs) break;
      await new Promise((resolve) => setTimeout(resolve, LOOK_AGAIN_MS));
      if (other.outcome === undefined) continue;
      if ("error" in other.outcome) throw other.outcome.error;
      return other.outcome.value as T;
    }
    const own: RunningLoad = { startedAt: Date.now() };
    this.running.set(key, own);
    try {
      const value = await load();
      own.outcome = { value };
      return value;
    } catch (error) {
      own.outcome = { error };
      throw error;
    } finally {
      // Another request may have taken over a load that was only slow. Those who wait now look there.
      const current = this.running.get(key);
      if (current !== undefined) {
        current.outcome ??= own.outcome;
        this.running.delete(key);
      }
    }
  }
}
