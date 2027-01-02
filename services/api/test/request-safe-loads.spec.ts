import { describe, expect, it } from "vitest";

import { RequestSafeLoads } from "../src/modules/public-read/infrastructure/request-safe-loads.js";

const never = () => new Promise<string>(() => undefined);
const after = (ms: number, value: string) => new Promise<string>((resolve) => setTimeout(() => resolve(value), ms));

describe("RequestSafeLoads", () => {
  it("gives every waiting request the value or the error of the one load", async () => {
    const loads = new RequestSafeLoads();
    let calls = 0;
    const ask = (load: () => Promise<string>) => loads.run("k", () => {
      calls += 1;
      return load();
    });

    await expect(Promise.all([1, 2, 3].map(() => ask(() => after(40, "covers"))))).resolves.toEqual(["covers", "covers", "covers"]);
    expect(calls).toBe(1);

    const failed = await Promise.allSettled([1, 2, 3].map(() => ask(async () => {
      await after(40, "");
      throw new Error("no slot");
    })));
    expect(failed.map((result) => result.status === "rejected" && (result.reason as Error).message)).toEqual(["no slot", "no slot", "no slot"]);
    expect(calls).toBe(2);

    await expect(ask(() => Promise.resolve("again"))).resolves.toBe("again");
  });

  it("lets one waiting request at a time take over a load that never ends", async () => {
    const loads = new RequestSafeLoads(80);
    void loads.run("k", never);
    let calls = 0;

    const answers = await Promise.all([1, 2, 3, 4].map(() => loads.run("k", () => {
      calls += 1;
      return after(40, "covers");
    })));
    expect(answers).toEqual(["covers", "covers", "covers", "covers"]);
    expect(calls).toBe(1);
  });

  it("answers everybody when a load ends that was only slow", async () => {
    const waited = async (load: () => Promise<string>) => {
      const loads = new RequestSafeLoads(60);
      let calls = 0;
      const startedAt = Date.now();
      const results = await Promise.allSettled(Array.from({ length: 22 }, () => loads.run("k", () => {
        calls += 1;
        return load();
      })));
      return { results, calls, ms: Date.now() - startedAt };
    };

    const failed = await waited(async () => {
      await after(150, "");
      throw new Error("no slot");
    });
    expect(failed.results.every((result) => result.status === "rejected")).toBe(true);
    expect(failed.calls).toBeLessThanOrEqual(3);
    expect(failed.ms).toBeLessThan(600);

    const slow = await waited(() => after(150, "covers"));
    expect(slow.results.every((result) => result.status === "fulfilled" && result.value === "covers")).toBe(true);
    expect(slow.calls).toBeLessThanOrEqual(3);
    expect(slow.ms).toBeLessThan(600);
  });

  it("does not hold up other keys", async () => {
    const loads = new RequestSafeLoads();
    void loads.run("a", never);
    await expect(loads.run("b", () => Promise.resolve("b"))).resolves.toBe("b");
  });
});
