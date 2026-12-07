import AsyncStorage from "@react-native-async-storage/async-storage";
import { onlineManager } from "@tanstack/react-query";
import * as Application from "expo-application";
import Constants from "expo-constants";
import { randomUUID } from "expo-crypto";
import { usePathname } from "expo-router";
import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";

import { authedApi } from "@/lib/api";
import { createStoredPref } from "@/lib/stored-pref";
import { supabase } from "@/lib/supabase";

import {
  type AnalyticsConsent,
  type AnalyticsEventName,
  type AnalyticsEvents,
  BATCH_SIZE,
  type ConsentState,
  type QueuedEvent,
  cleanProperties,
  enqueue,
  parseConsent,
  parseQueue,
  sendOutcome,
  viewFromPath,
  withoutSent,
} from "./analytics-model";

// Usage events go to our own API only, and only after the fan agrees on the first-launch sheet or in 设置.
// Nothing here may throw into a screen: a failed send waits in the queue, a broken store sends nothing.

const QUEUE_KEY = "analytics.queue:v1";
const INSTALL_ID_KEY = "analytics.install-id";
const FLUSH_DELAY_MS = 2_000;

export const analyticsConsent = createStoredPref<ConsentState>({
  key: "analytics.consent",
  parse: parseConsent,
  serialize: (value) => value,
});

let queue: QueuedEvent[] | null = null;
let chain: Promise<unknown> = Promise.resolve();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing: Promise<void> | null = null;

/** Runs store changes one at a time, so a track during a send cannot lose either. */
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(fn, fn);
  chain = next.catch(() => undefined);
  return next;
}

async function loadQueue(): Promise<QueuedEvent[]> {
  queue ??= parseQueue(await AsyncStorage.getItem(QUEUE_KEY).catch(() => null));
  return queue;
}

async function saveQueue(next: QueuedEvent[]): Promise<void> {
  queue = next;
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(next)).catch(() => undefined);
}

async function installId(): Promise<string> {
  const stored = await AsyncStorage.getItem(INSTALL_ID_KEY);
  if (stored) return stored;
  const created = randomUUID();
  await AsyncStorage.setItem(INSTALL_ID_KEY, created);
  return created;
}

const platform = Platform.OS === "ios" || Platform.OS === "android" || Platform.OS === "web" ? Platform.OS : null;
const appVersion = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? "0.0.0";

type TrackArgs<N extends AnalyticsEventName> = keyof AnalyticsEvents[N] extends never
  ? [name: N]
  : [name: N, properties: AnalyticsEvents[N]];

/** Records one event for the next send. Does nothing until the fan has agreed. */
export function track<N extends AnalyticsEventName>(...[name, properties]: TrackArgs<N>): void {
  const occurredAt = new Date().toISOString();
  void serial(async () => {
    if ((await analyticsConsent.read()) !== "granted") return;
    const clean = cleanProperties(properties ?? {});
    if (clean === null) return;
    await saveQueue(enqueue(await loadQueue(), { id: randomUUID(), name, occurredAt, properties: clean }));
    scheduleFlush();
  }).catch(() => undefined);
}

function scheduleFlush(): void {
  if (flushTimer !== null) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushAnalytics();
  }, FLUSH_DELAY_MS);
}

async function send(batch: QueuedEvent[]): Promise<number | null> {
  if (platform === null) return 400;
  try {
    const body = {
      installId: await installId(),
      platform,
      appVersion,
      events: batch.map(({ id, name, occurredAt, properties }) => ({ id, name, occurredAt, properties })),
    };
    const { data } = await supabase.auth.getSession();
    // Read again just before the request: a switch turned off meanwhile has emptied the queue, so drop this batch too.
    if ((await analyticsConsent.read()) !== "granted") return 400;
    // A signed-in send also ties this install's earlier guest events to the account.
    const { response } = data.session
      ? await authedApi.POST("/api/v2/me/events", { body })
      : await authedApi.POST("/api/v2/events", { body });
    return response.status;
  } catch {
    return null;
  }
}

async function flushOnce(): Promise<void> {
  while (onlineManager.isOnline()) {
    const batch = (await serial(loadQueue)).slice(0, BATCH_SIZE);
    if (batch.length === 0) return;
    if ((await analyticsConsent.read()) !== "granted") return;
    if (sendOutcome(await send(batch)) === "retry") return;
    await serial(async () => saveQueue(withoutSent(await loadQueue(), batch)));
  }
}

/** Sends what is queued, one batch at a time, single-flight. Stops at the first batch that must wait. */
export function flushAnalytics(): Promise<void> {
  flushing ??= flushOnce()
    .catch(() => undefined)
    .finally(() => {
      flushing = null;
    });
  return flushing;
}

/** The fan's answer on the first-launch sheet or the 设置 switch. Saying no drops what has not been sent. */
export function setAnalyticsConsent(consent: AnalyticsConsent): void {
  analyticsConsent.set(consent);
  if (consent === "declined") void serial(() => saveQueue([])).catch(() => undefined);
}

/** In the root layout: app_open, page views from route changes, and sends on background, foreground and reconnect. */
export function useAnalytics(): void {
  const pathname = usePathname();
  const previous = useRef<string | null>(null);

  useEffect(() => {
    if (previous.current === pathname) return;
    const view = viewFromPath(pathname, previous.current);
    previous.current = pathname;
    if (view?.name === "panda_view") track("panda_view", { slug: view.slug, source: view.source });
    else if (view?.name === "institution_view") track("institution_view", { slug: view.slug });
  }, [pathname]);

  useEffect(() => {
    track("app_open");
    void flushAnalytics();
    let state = AppState.currentState;
    const appSub = AppState.addEventListener("change", (next) => {
      if (next === "active" && state !== "active") track("app_open");
      if (next !== state) void flushAnalytics();
      state = next;
    });
    const unsubscribeOnline = onlineManager.subscribe((online) => {
      if (online) void flushAnalytics();
    });
    return () => {
      appSub.remove();
      unsubscribeOnline();
    };
  }, []);
}
