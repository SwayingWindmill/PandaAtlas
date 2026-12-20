import { describe, expect, it } from "vitest";

import { PublicCacheConsumerService } from "../src/modules/public-read/infrastructure/public-cache-consumer.service.js";

const EVENT_ID = "00000000-0000-4000-8000-000000000001";

describe("PublicCacheConsumerService", () => {
  it("does not invalidate or purge when the queue is empty", async () => {
    const order: string[] = [];
    const consumer = new PublicCacheConsumerService(
      { db: {} } as never,
      { read: () => { order.push("read"); return Promise.resolve([]); } } as never,
      { invalidate: () => { order.push("invalidate"); return Promise.resolve(); } } as never,
    );

    await expect(consumer.processBatch({ purge: () => { order.push("purge"); return Promise.resolve(); } })).resolves.toEqual({
      received: 0,
      purged: false,
      duplicates: 0,
    });
    expect(order).toEqual(["read"]);
  });

  it("invalidates cached public reads before the edge purge and archives only after it succeeds", async () => {
    const order: string[] = [];
    const consumer = new PublicCacheConsumerService(
      {
        db: {},
        transaction: (work: (transaction: unknown) => Promise<void>) => {
          order.push("archive");
          return work({});
        },
      } as never,
      {
        read: () => {
          order.push("read");
          return Promise.resolve([{ msgId: "9", readCount: 1, message: { eventId: EVENT_ID } }]);
        },
        claimReceipt: () => {
          order.push("claim");
          return Promise.resolve(true);
        },
        archive: () => {
          order.push("archive-message");
          return Promise.resolve();
        },
      } as never,
      { invalidate: () => { order.push("invalidate"); return Promise.resolve(); } } as never,
    );
    consumer.registerInvalidator(() => {
      order.push("invalidate-catalog");
    });

    await consumer.processBatch({
      purge: () => {
        order.push("purge");
        return Promise.resolve();
      },
    });

    expect(order).toEqual(["read", "invalidate", "invalidate-catalog", "purge", "archive", "claim", "archive-message"]);
  });

  it("leaves the queue message in place when the purge fails", async () => {
    const order: string[] = [];
    const consumer = new PublicCacheConsumerService(
      { db: {}, transaction: () => { order.push("archive"); return Promise.resolve(); } } as never,
      {
        read: () => Promise.resolve([{ msgId: "9", readCount: 1, message: { eventId: EVENT_ID } }]),
      } as never,
      { invalidate: () => { order.push("invalidate"); return Promise.resolve(); } } as never,
    );

    await expect(consumer.processBatch({
      purge: () => {
        order.push("purge");
        return Promise.reject(new Error("edge unavailable"));
      },
    })).rejects.toThrow("edge unavailable");
    expect(order).toEqual(["invalidate", "purge"]);
  });

  it("waits out the remaining settle window before purging when a change is recent", async () => {
    const events: string[] = [];
    const consumer = new PublicCacheConsumerService(
      {
        db: {},
        transaction: (work: (transaction: unknown) => Promise<void>) => work({}),
      } as never,
      {
        read: () => Promise.resolve([{ msgId: "1", readCount: 1, message: { eventId: EVENT_ID } }]),
        claimReceipt: () => Promise.resolve(true),
        archive: () => Promise.resolve(),
      } as never,
      { invalidate: () => { events.push("invalidate"); return Promise.resolve(); } } as never,
      {
        loadChangedAtMs: () => Promise.resolve(10_000),
        settleWindowMs: 16_000,
        now: () => 15_000,
        sleep: (ms) => {
          events.push(`sleep:${ms}`);
          return Promise.resolve();
        },
      },
    );

    await consumer.processBatch({
      purge: () => {
        events.push("purge");
        return Promise.resolve();
      },
    });
    expect(events).toEqual(["invalidate", "sleep:11000", "purge"]);
  });

  it("skips waiting when older than the settle window and clamps future timestamps", async () => {
    const sleeps: number[] = [];
    const makeConsumer = (changedAtMs: number, nowMs: number) =>
      new PublicCacheConsumerService(
        {
          db: {},
          transaction: (work: (transaction: unknown) => Promise<void>) => work({}),
        } as never,
        {
          read: () => Promise.resolve([{ msgId: "1", readCount: 1, message: { eventId: EVENT_ID } }]),
          claimReceipt: () => Promise.resolve(true),
          archive: () => Promise.resolve(),
        } as never,
        { invalidate: () => Promise.resolve() } as never,
        {
          loadChangedAtMs: () => Promise.resolve(changedAtMs),
          settleWindowMs: 16_000,
          now: () => nowMs,
          sleep: (ms) => {
            sleeps.push(ms);
            return Promise.resolve();
          },
        },
      );

    await makeConsumer(10_000, 26_000).processBatch({ purge: () => Promise.resolve() });
    await makeConsumer(30_000, 20_000).processBatch({ purge: () => Promise.resolve() });
    expect(sleeps).toEqual([16_000]);
  });

  it("skips waiting when changedAtMs is undefined or settleWindowMs is NaN, and aborts before purge on load error", async () => {
    const events: string[] = [];
    const makeConsumer = (loadChangedAtMs: () => Promise<number | undefined>, settleWindowMs: number) =>
      new PublicCacheConsumerService(
        {
          db: {},
          transaction: () => {
            events.push("archive");
            return Promise.resolve();
          },
        } as never,
        {
          read: () => Promise.resolve([{ msgId: "1", readCount: 1, message: { eventId: EVENT_ID } }]),
          claimReceipt: () => Promise.resolve(true),
          archive: () => Promise.resolve(),
        } as never,
        { invalidate: () => Promise.resolve() } as never,
        {
          loadChangedAtMs,
          settleWindowMs,
          now: () => 15_000,
          sleep: (ms) => {
            events.push(`sleep:${ms}`);
            return Promise.resolve();
          },
        },
      );

    await makeConsumer(() => Promise.resolve(undefined), 16_000).processBatch({
      purge: () => {
        events.push("purge-undefined");
        return Promise.resolve();
      },
    });
    await makeConsumer(() => Promise.resolve(15_000), Number.NaN).processBatch({
      purge: () => {
        events.push("purge-nan");
        return Promise.resolve();
      },
    });
    await expect(
      makeConsumer(() => Promise.reject(new Error("state read failed")), 16_000).processBatch({
        purge: () => {
          events.push("purge-error");
          return Promise.resolve();
        },
      }),
    ).rejects.toThrow("state read failed");
    expect(events).toEqual(["purge-undefined", "archive", "purge-nan", "archive"]);
  });
});
