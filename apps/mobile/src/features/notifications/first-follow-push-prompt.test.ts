import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  FIRST_FOLLOW_PUSH_PROMPT_KEY,
  handleFirstFollowPushDecision,
  hasShownFirstFollowPushPrompt,
  markFirstFollowPushPrompted,
  shouldPromptAfterFirstFollow,
  shouldShowFirstFollowPushPrompt,
} from "./first-follow-push-prompt";
import type { PushPermissionState, PushRegistrationOutcome } from "./push";

const mockStorage = vi.hoisted(() => ({
  map: new Map<string, string>(),
  getItem: vi.fn<(key: string) => Promise<string | null>>(),
  setItem: vi.fn<(key: string, value: string) => Promise<void>>(),
}));

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: (key: string) => mockStorage.getItem(key),
    setItem: (key: string, value: string) => mockStorage.setItem(key, value),
  },
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

beforeEach(() => {
  mockStorage.map.clear();
  mockStorage.getItem.mockImplementation(async (key) => mockStorage.map.get(key) ?? null);
  mockStorage.setItem.mockImplementation(async (key, value) => {
    mockStorage.map.set(key, value);
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("shouldShowFirstFollowPushPrompt", () => {
  it("shows only for signed-in users who were not prompted and whose OS permission is promptable", () => {
    expect(
      shouldShowFirstFollowPushPrompt({ signedIn: true, alreadyPrompted: false, permission: "promptable" }),
    ).toBe(true);
    expect(
      shouldShowFirstFollowPushPrompt({ signedIn: false, alreadyPrompted: false, permission: "promptable" }),
    ).toBe(false);
    expect(
      shouldShowFirstFollowPushPrompt({ signedIn: true, alreadyPrompted: true, permission: "promptable" }),
    ).toBe(false);
    const nonPromptable: PushPermissionState[] = ["granted", "denied", "unsupported"];
    for (const permission of nonPromptable) {
      expect(shouldShowFirstFollowPushPrompt({ signedIn: true, alreadyPrompted: false, permission })).toBe(false);
    }
  });
});

describe("first-follow push prompt storage", () => {
  it("reads and persists the prompted flag under the versioned key", async () => {
    expect(FIRST_FOLLOW_PUSH_PROMPT_KEY).toBe("zhipanda.push.firstFollowPrompted.v1");
    expect(await hasShownFirstFollowPushPrompt()).toBe(false);

    await markFirstFollowPushPrompted();
    expect(mockStorage.setItem).toHaveBeenCalledWith("zhipanda.push.firstFollowPrompted.v1", "1");
    expect(await hasShownFirstFollowPushPrompt()).toBe(true);
  });

  it("fails closed on read errors and swallows write errors without throwing", async () => {
    mockStorage.getItem.mockRejectedValueOnce(new Error("read failed"));
    expect(await hasShownFirstFollowPushPrompt()).toBe(true);

    mockStorage.setItem.mockRejectedValueOnce(new Error("write failed"));
    await expect(markFirstFollowPushPrompted()).resolves.toBeUndefined();
  });
});

describe("shouldPromptAfterFirstFollow", () => {
  it("never reads storage or checks OS permission for signed-out follows", async () => {
    const checkPermission = vi.fn<() => Promise<PushPermissionState>>().mockResolvedValue("promptable");
    const result = await shouldPromptAfterFirstFollow({
      signedIn: false,
      followPromise: Promise.resolve(true),
      checkPermission,
    });
    expect(result).toBe(false);
    expect(mockStorage.getItem).not.toHaveBeenCalled();
    expect(checkPermission).not.toHaveBeenCalled();
  });

  it("does not block follow resolution on permission checks and opens only after a successful follow", async () => {
    const events: string[] = [];
    const permissionDeferred = deferred<PushPermissionState>();
    const checkPermission = vi.fn(() => {
      events.push("checkPermission:start");
      return permissionDeferred.promise;
    });

    const followPromise = Promise.resolve().then(() => {
      events.push("follow:done");
      return true;
    });

    const promptCheck = shouldPromptAfterFirstFollow({
      signedIn: true,
      followPromise,
      checkPermission,
    });

    await followPromise;
    expect(events[0]).toBe("follow:done");

    permissionDeferred.resolve("promptable");
    expect(await promptCheck).toBe(true);
    expect(events).toEqual(["follow:done", "checkPermission:start"]);
  });

  it("skips OS permission check when follow fails or was already prompted", async () => {
    const checkPermission = vi.fn<() => Promise<PushPermissionState>>().mockResolvedValue("promptable");

    expect(
      await shouldPromptAfterFirstFollow({
        signedIn: true,
        followPromise: Promise.resolve(false),
        checkPermission,
      }),
    ).toBe(false);
    expect(
      await shouldPromptAfterFirstFollow({
        signedIn: true,
        followPromise: Promise.reject(new Error("network error")),
        checkPermission,
      }),
    ).toBe(false);
    expect(checkPermission).not.toHaveBeenCalled();

    await markFirstFollowPushPrompted();
    expect(
      await shouldPromptAfterFirstFollow({
        signedIn: true,
        followPromise: Promise.resolve(true),
        checkPermission,
      }),
    ).toBe(false);
    expect(checkPermission).not.toHaveBeenCalled();
  });
});

describe("handleFirstFollowPushDecision", () => {
  it("dismiss marks prompted and closes immediately without registering push, suppressing future follows", async () => {
    const events: string[] = [];
    const markDone = deferred<void>();
    const enablePush = vi.fn<(accountId: string, options: { promptPermission: boolean }) => Promise<PushRegistrationOutcome>>(
      async () => "registered",
    );
    const close = vi.fn(() => events.push("close"));
    const markPrompted = vi.fn(() => {
      events.push("markPrompted");
      mockStorage.map.set(FIRST_FOLLOW_PUSH_PROMPT_KEY, "1");
      return markDone.promise;
    });

    handleFirstFollowPushDecision({
      action: "dismiss",
      accountId: "acc-1",
      close,
      markPrompted,
      enablePush,
    });

    expect(events).toEqual(["markPrompted", "close"]);
    expect(enablePush).not.toHaveBeenCalled();

    markDone.resolve();
    const checkPermission = vi.fn<() => Promise<PushPermissionState>>().mockResolvedValue("promptable");
    expect(
      await shouldPromptAfterFirstFollow({
        signedIn: true,
        followPromise: Promise.resolve(true),
        checkPermission,
      }),
    ).toBe(false);
    expect(checkPermission).not.toHaveBeenCalled();
  });

  it("enable marks prompted, closes immediately, and invokes register helper with promptPermission: true", () => {
    const events: string[] = [];
    const enableDeferred = deferred<PushRegistrationOutcome>();
    const enablePush = vi.fn<(accountId: string, options: { promptPermission: boolean }) => Promise<PushRegistrationOutcome>>(
      () => {
        events.push("enablePush");
        return enableDeferred.promise;
      },
    );
    const close = vi.fn(() => events.push("close"));
    const markPrompted = vi.fn(() => {
      events.push("markPrompted");
      return Promise.resolve();
    });

    handleFirstFollowPushDecision({
      action: "enable",
      accountId: "acc-42",
      close,
      markPrompted,
      enablePush,
    });

    expect(events).toEqual(["markPrompted", "close", "enablePush"]);
    expect(enablePush).toHaveBeenCalledWith("acc-42", { promptPermission: true });
    enableDeferred.resolve("registered");
  });
});
